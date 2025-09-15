/**
 * File Reader Service
 * 
 * Handles reading and validation of markdown files from various sources
 */

import * as fs from 'fs';
import * as path from 'path';
import { MarkdownFile } from '../../core/models/markdown-file.js';

export interface FileReadOptions {
  encoding?: BufferEncoding;
  maxFileSize?: number;
  validateExistence?: boolean;
  resolveRelativePaths?: boolean;
  baseDirectory?: string;
}

export interface FileReadResult {
  success: boolean;
  markdownFile?: MarkdownFile;
  error?: string;
  metadata: {
    readTime: number;
    fileSize: number;
    encoding: string;
    resolvedPath: string;
  };
}

export interface DirectoryReadResult {
  success: boolean;
  files: MarkdownFile[];
  errors: Array<{
    filePath: string;
    error: string;
  }>;
  metadata: {
    totalFiles: number;
    successfulReads: number;
    failedReads: number;
    totalSize: number;
    readTime: number;
  };
}

export interface FileValidationResult {
  exists: boolean;
  isFile: boolean;
  isReadable: boolean;
  size: number;
  extension: string;
  absolutePath: string;
  error?: string;
}

export class FileReaderService {
  private static readonly DEFAULT_OPTIONS: Required<FileReadOptions> = {
    encoding: 'utf8',
    maxFileSize: 10 * 1024 * 1024, // 10MB
    validateExistence: true,
    resolveRelativePaths: true,
    baseDirectory: process.cwd(),
  };

  private options: Required<FileReadOptions>;

  constructor(options: Partial<FileReadOptions> = {}) {
    this.options = { ...FileReaderService.DEFAULT_OPTIONS, ...options };
  }

  /**
   * Read a single markdown file
   */
  public async readFile(filePath: string, options?: Partial<FileReadOptions>): Promise<FileReadResult> {
    const startTime = Date.now();
    const mergedOptions = { ...this.options, ...options };
    
    try {
      // Resolve and validate file path
      const resolvedPath = this.resolvePath(filePath, mergedOptions);
      const validation = await this.validateFile(resolvedPath, mergedOptions);
      
      if (!validation.exists) {
        return {
          success: false,
          error: `File does not exist: ${resolvedPath}`,
          metadata: {
            readTime: Date.now() - startTime,
            fileSize: 0,
            encoding: mergedOptions.encoding,
            resolvedPath,
          },
        };
      }

      if (!validation.isFile) {
        return {
          success: false,
          error: `Path is not a file: ${resolvedPath}`,
          metadata: {
            readTime: Date.now() - startTime,
            fileSize: 0,
            encoding: mergedOptions.encoding,
            resolvedPath,
          },
        };
      }

      if (!validation.isReadable) {
        return {
          success: false,
          error: `File is not readable: ${resolvedPath}`,
          metadata: {
            readTime: Date.now() - startTime,
            fileSize: validation.size,
            encoding: mergedOptions.encoding,
            resolvedPath,
          },
        };
      }

      // Check file size
      if (validation.size > mergedOptions.maxFileSize) {
        return {
          success: false,
          error: `File too large: ${validation.size} bytes (max: ${mergedOptions.maxFileSize})`,
          metadata: {
            readTime: Date.now() - startTime,
            fileSize: validation.size,
            encoding: mergedOptions.encoding,
            resolvedPath,
          },
        };
      }

      // Read file content
      const content = await fs.promises.readFile(resolvedPath, mergedOptions.encoding);
      
      // Get file stats for metadata
      const stats = await fs.promises.stat(resolvedPath);
      
      // Create MarkdownFile instance
      const markdownFile = new MarkdownFile(content, resolvedPath, {
        fileName: path.basename(resolvedPath),
        fileSize: stats.size,
        lastModified: stats.mtime,
        encoding: mergedOptions.encoding,
      });

      return {
        success: true,
        markdownFile,
        metadata: {
          readTime: Date.now() - startTime,
          fileSize: stats.size,
          encoding: mergedOptions.encoding,
          resolvedPath,
        },
      };

    } catch (error) {
      return {
        success: false,
        error: `Failed to read file: ${error instanceof Error ? error.message : 'Unknown error'}`,
        metadata: {
          readTime: Date.now() - startTime,
          fileSize: 0,
          encoding: mergedOptions.encoding,
          resolvedPath: filePath,
        },
      };
    }
  }

  /**
   * Read multiple markdown files from a directory
   */
  public async readDirectory(
    directoryPath: string,
    options?: Partial<FileReadOptions & {
      recursive?: boolean;
      filePattern?: RegExp;
      includeSubdirectories?: boolean;
    }>
  ): Promise<DirectoryReadResult> {
    const startTime = Date.now();
    const mergedOptions = { ...this.options, ...options };
    const filePattern = (options as any)?.filePattern || /\.md$/i;
    const recursive = (options as any)?.recursive || false;
    
    const result: DirectoryReadResult = {
      success: true,
      files: [],
      errors: [],
      metadata: {
        totalFiles: 0,
        successfulReads: 0,
        failedReads: 0,
        totalSize: 0,
        readTime: 0,
      },
    };

    try {
      const resolvedDir = this.resolvePath(directoryPath, mergedOptions);
      
      // Validate directory
      const stats = await fs.promises.stat(resolvedDir);
      if (!stats.isDirectory()) {
        throw new Error(`Path is not a directory: ${resolvedDir}`);
      }

      // Get all markdown files
      const filePaths = await this.getMarkdownFiles(resolvedDir, filePattern, recursive);
      result.metadata.totalFiles = filePaths.length;

      // Read each file
      for (const filePath of filePaths) {
        const fileResult = await this.readFile(filePath, mergedOptions);
        
        if (fileResult.success && fileResult.markdownFile) {
          result.files.push(fileResult.markdownFile);
          result.metadata.successfulReads++;
          result.metadata.totalSize += fileResult.metadata.fileSize;
        } else {
          result.errors.push({
            filePath,
            error: fileResult.error || 'Unknown error',
          });
          result.metadata.failedReads++;
        }
      }

      result.metadata.readTime = Date.now() - startTime;
      
      // Mark as failed if all files failed
      if (result.metadata.successfulReads === 0 && result.metadata.totalFiles > 0) {
        result.success = false;
      }

      return result;

    } catch (error) {
      result.success = false;
      result.errors.push({
        filePath: directoryPath,
        error: `Failed to read directory: ${error instanceof Error ? error.message : 'Unknown error'}`,
      });
      result.metadata.readTime = Date.now() - startTime;
      
      return result;
    }
  }

  /**
   * Read markdown content from string
   */
  public readFromString(content: string, fileName: string = 'content.md'): FileReadResult {
    const startTime = Date.now();
    
    try {
      const markdownFile = new MarkdownFile(content, fileName, {
        fileName,
        fileSize: Buffer.byteLength(content, 'utf8'),
        lastModified: new Date(),
        encoding: 'utf8',
      });

      return {
        success: true,
        markdownFile,
        metadata: {
          readTime: Date.now() - startTime,
          fileSize: markdownFile.metadata.fileSize,
          encoding: 'utf8',
          resolvedPath: fileName,
        },
      };

    } catch (error) {
      return {
        success: false,
        error: `Failed to process content: ${error instanceof Error ? error.message : 'Unknown error'}`,
        metadata: {
          readTime: Date.now() - startTime,
          fileSize: 0,
          encoding: 'utf8',
          resolvedPath: fileName,
        },
      };
    }
  }

  /**
   * Validate file without reading content
   */
  public async validateFile(filePath: string, options?: Partial<FileReadOptions>): Promise<FileValidationResult> {
    const mergedOptions = { ...this.options, ...options };
    const resolvedPath = this.resolvePath(filePath, mergedOptions);
    
    const result: FileValidationResult = {
      exists: false,
      isFile: false,
      isReadable: false,
      size: 0,
      extension: path.extname(resolvedPath),
      absolutePath: resolvedPath,
    };

    try {
      // Check if file exists
      await fs.promises.access(resolvedPath, fs.constants.F_OK);
      result.exists = true;

      // Get file stats
      const stats = await fs.promises.stat(resolvedPath);
      result.isFile = stats.isFile();
      result.size = stats.size;

      // Check if readable
      if (result.isFile) {
        await fs.promises.access(resolvedPath, fs.constants.R_OK);
        result.isReadable = true;
      }

    } catch (error) {
      result.error = error instanceof Error ? error.message : 'Unknown error';
    }

    return result;
  }

  /**
   * Check if a path is a markdown file
   */
  public isMarkdownFile(filePath: string): boolean {
    const ext = path.extname(filePath).toLowerCase();
    return ['.md', '.markdown', '.mdown', '.mkd'].includes(ext);
  }

  /**
   * Get file statistics without reading content
   */
  public async getFileStats(filePath: string): Promise<{
    size: number;
    modified: Date;
    created: Date;
    isMarkdown: boolean;
    encoding?: string;
  } | null> {
    try {
      const resolvedPath = this.resolvePath(filePath, this.options);
      const stats = await fs.promises.stat(resolvedPath);
      
      return {
        size: stats.size,
        modified: stats.mtime,
        created: stats.birthtime,
        isMarkdown: this.isMarkdownFile(filePath),
      };
    } catch (error) {
      return null;
    }
  }

  /**
   * Watch a file for changes
   */
  public watchFile(
    filePath: string,
    callback: (event: 'change' | 'rename', filename?: string | null) => void
  ): fs.FSWatcher | null {
    try {
      const resolvedPath = this.resolvePath(filePath, this.options);
      return fs.watch(resolvedPath, callback);
    } catch (error) {
      return null;
    }
  }

  private resolvePath(filePath: string, options: Required<FileReadOptions>): string {
    if (path.isAbsolute(filePath) || !options.resolveRelativePaths) {
      return filePath;
    }
    
    return path.resolve(options.baseDirectory, filePath);
  }

  private async getMarkdownFiles(
    directoryPath: string,
    pattern: RegExp,
    recursive: boolean
  ): Promise<string[]> {
    const files: string[] = [];
    
    const processDirectory = async (dir: string): Promise<void> => {
      const entries = await fs.promises.readdir(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        
        if (entry.isFile() && pattern.test(entry.name)) {
          files.push(fullPath);
        } else if (entry.isDirectory() && recursive) {
          await processDirectory(fullPath);
        }
      }
    };

    await processDirectory(directoryPath);
    return files;
  }

  /**
   * Create a FileReaderService with common configurations
   */
  public static createWithDefaults(): FileReaderService {
    return new FileReaderService();
  }

  /**
   * Create a FileReaderService for large files
   */
  public static createForLargeFiles(): FileReaderService {
    return new FileReaderService({
      maxFileSize: 100 * 1024 * 1024, // 100MB
    });
  }

  /**
   * Create a FileReaderService for strict validation
   */
  public static createStrict(): FileReaderService {
    return new FileReaderService({
      validateExistence: true,
      maxFileSize: 1 * 1024 * 1024, // 1MB
    });
  }
}

export default FileReaderService;