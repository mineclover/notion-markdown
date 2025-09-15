import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { FileReaderService, FileReadOptions, FileReadResult, DirectoryReadResult } from '../../../lib/notion-markdown/services/markdown/file-reader.js';
import { MarkdownFile } from '../../../lib/notion-markdown/core/models/markdown-file.js';

/**
 * Unit Tests for FileReaderService
 * 
 * Tests the file reading functionality in isolation with comprehensive coverage
 */

// Mock fs module
vi.mock('fs', () => ({
  promises: {
    readFile: vi.fn(),
    stat: vi.fn(),
    access: vi.fn(),
    readdir: vi.fn(),
  },
  constants: {
    F_OK: 0,
    R_OK: 4,
  },
  watch: vi.fn(),
}));

vi.mock('../../../lib/notion-markdown/core/models/markdown-file.js', () => ({
  MarkdownFile: vi.fn().mockImplementation((content: string, filePath: string, metadata: any) => ({
    content,
    metadata: {
      fileName: metadata?.fileName || 'test.md',
      filePath,
      fileSize: metadata?.fileSize || content.length,
      lastModified: metadata?.lastModified || new Date(),
      encoding: metadata?.encoding || 'utf8',
      lineCount: content.split('\n').length,
      wordCount: content.split(/\s+/).length,
      characterCount: content.length,
    },
  })),
}));

describe('FileReaderService', () => {
  let fileReader: FileReaderService;
  const mockFs = fs as any;

  beforeEach(() => {
    vi.clearAllMocks();
    fileReader = new FileReaderService();
    
    // Setup default mock responses
    mockFs.promises.stat.mockResolvedValue({
      isFile: () => true,
      isDirectory: () => false,
      size: 1024,
      mtime: new Date(),
      birthtime: new Date(),
    });
    
    mockFs.promises.access.mockResolvedValue(undefined);
    mockFs.promises.readFile.mockResolvedValue('# Test Content\n\nThis is a test markdown file.');
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('Constructor and Initialization', () => {
    it('should create instance with default options', () => {
      const reader = new FileReaderService();
      expect(reader).toBeInstanceOf(FileReaderService);
    });

    it('should create instance with custom options', () => {
      const options: Partial<FileReadOptions> = {
        encoding: 'utf16le',
        maxFileSize: 5 * 1024 * 1024,
        validateExistence: false,
      };
      const reader = new FileReaderService(options);
      expect(reader).toBeInstanceOf(FileReaderService);
    });
  });

  describe('readFile', () => {
    it('should successfully read a valid markdown file', async () => {
      const content = '# Hello World\n\nThis is a test.';
      mockFs.promises.readFile.mockResolvedValue(content);
      
      const result = await fileReader.readFile('test.md');
      
      expect(result.success).toBe(true);
      expect(result.markdownFile).toBeDefined();
      expect(result.error).toBeUndefined();
      expect(result.metadata.fileSize).toBe(1024);
      expect(result.metadata.encoding).toBe('utf8');
    });

    it('should handle file not found error', async () => {
      mockFs.promises.access.mockRejectedValue(new Error('ENOENT: no such file'));
      
      const result = await fileReader.readFile('nonexistent.md');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('File does not exist');
      expect(result.markdownFile).toBeUndefined();
    });

    it('should handle directory instead of file error', async () => {
      mockFs.promises.stat.mockResolvedValue({
        isFile: () => false,
        isDirectory: () => true,
        size: 0,
      });
      
      const result = await fileReader.readFile('directory');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Path is not a file');
    });

    it('should handle file too large error', async () => {
      mockFs.promises.stat.mockResolvedValue({
        isFile: () => true,
        isDirectory: () => false,
        size: 20 * 1024 * 1024, // 20MB > 10MB default limit
      });
      
      const result = await fileReader.readFile('large.md');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('File too large');
    });

    it('should handle file not readable error', async () => {
      mockFs.promises.access.mockImplementation((path: any, mode: any) => {
        if (mode === fs.constants.R_OK) {
          throw new Error('EACCES: permission denied');
        }
        return Promise.resolve();
      });
      
      const result = await fileReader.readFile('readonly.md');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('File is not readable');
    });

    it('should handle read operation failure', async () => {
      mockFs.promises.readFile.mockRejectedValue(new Error('IO Error'));
      
      const result = await fileReader.readFile('error.md');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Failed to read file');
    });

    it('should respect custom options', async () => {
      const customOptions: Partial<FileReadOptions> = {
        encoding: 'utf16le',
        maxFileSize: 50 * 1024 * 1024,
      };
      
      await fileReader.readFile('test.md', customOptions);
      
      expect(mockFs.promises.readFile).toHaveBeenCalledWith(
        expect.any(String),
        'utf16le'
      );
    });

    it('should resolve relative paths correctly', async () => {
      const reader = new FileReaderService({
        baseDirectory: '/custom/base',
        resolveRelativePaths: true,
      });
      
      await reader.readFile('relative/path.md');
      
      expect(mockFs.promises.stat).toHaveBeenCalledWith(
        expect.stringContaining('/custom/base')
      );
    });
  });

  describe('readDirectory', () => {
    beforeEach(() => {
      mockFs.promises.stat.mockResolvedValue({
        isFile: () => false,
        isDirectory: () => true,
        size: 0,
      });
      
      mockFs.promises.readdir.mockResolvedValue([
        { name: 'file1.md', isFile: () => true, isDirectory: () => false },
        { name: 'file2.md', isFile: () => true, isDirectory: () => false },
        { name: 'readme.txt', isFile: () => true, isDirectory: () => false },
        { name: 'subdir', isFile: () => false, isDirectory: () => true },
      ]);
    });

    it('should read all markdown files from directory', async () => {
      const result = await fileReader.readDirectory('/test/dir');
      
      expect(result.success).toBe(true);
      expect(result.metadata.totalFiles).toBe(2); // Only .md files
      expect(result.metadata.successfulReads).toBe(2);
      expect(result.files).toHaveLength(2);
    });

    it('should handle recursive directory reading', async () => {
      const result = await fileReader.readDirectory('/test/dir', { recursive: true });
      
      expect(result.success).toBe(true);
      expect(mockFs.promises.readdir).toHaveBeenCalledTimes(2); // Main dir + subdir
    });

    it('should handle custom file pattern', async () => {
      const result = await fileReader.readDirectory('/test/dir', {
        filePattern: /\.txt$/i,
      });
      
      expect(result.success).toBe(true);
      expect(result.metadata.totalFiles).toBe(1); // Only .txt files
    });

    it('should handle directory not found error', async () => {
      mockFs.promises.stat.mockRejectedValue(new Error('ENOENT: no such directory'));
      
      const result = await fileReader.readDirectory('/nonexistent');
      
      expect(result.success).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].error).toContain('Failed to read directory');
    });

    it('should handle path is not directory error', async () => {
      mockFs.promises.stat.mockResolvedValue({
        isFile: () => true,
        isDirectory: () => false,
        size: 1024,
      });
      
      const result = await fileReader.readDirectory('/test/file.md');
      
      expect(result.success).toBe(false);
      expect(result.errors[0].error).toContain('Path is not a directory');
    });

    it('should handle partial success with some file errors', async () => {
      mockFs.promises.readFile.mockImplementation((path: string) => {
        if (path.includes('file1.md')) {
          throw new Error('Read error');
        }
        return Promise.resolve('# Content');
      });
      
      const result = await fileReader.readDirectory('/test/dir');
      
      expect(result.success).toBe(true); // Partial success
      expect(result.metadata.successfulReads).toBe(1);
      expect(result.metadata.failedReads).toBe(1);
      expect(result.errors).toHaveLength(1);
    });
  });

  describe('readFromString', () => {
    it('should create MarkdownFile from string content', () => {
      const content = '# Title\n\nContent here';
      const result = fileReader.readFromString(content, 'test.md');
      
      expect(result.success).toBe(true);
      expect(result.markdownFile).toBeDefined();
      expect(result.metadata.fileSize).toBe(content.length);
    });

    it('should handle empty content', () => {
      const result = fileReader.readFromString('', 'empty.md');
      
      expect(result.success).toBe(true);
      expect(result.metadata.fileSize).toBe(0);
    });

    it('should use default filename when not provided', () => {
      const result = fileReader.readFromString('# Test');
      
      expect(result.success).toBe(true);
      expect(result.metadata.resolvedPath).toBe('content.md');
    });
  });

  describe('validateFile', () => {
    it('should validate existing readable file', async () => {
      const result = await fileReader.validateFile('test.md');
      
      expect(result.exists).toBe(true);
      expect(result.isFile).toBe(true);
      expect(result.isReadable).toBe(true);
      expect(result.size).toBe(1024);
      expect(result.extension).toBe('.md');
    });

    it('should handle non-existent file', async () => {
      mockFs.promises.access.mockRejectedValue(new Error('ENOENT'));
      
      const result = await fileReader.validateFile('nonexistent.md');
      
      expect(result.exists).toBe(false);
      expect(result.isFile).toBe(false);
      expect(result.isReadable).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should detect file extension correctly', async () => {
      const result = await fileReader.validateFile('test.markdown');
      
      expect(result.extension).toBe('.markdown');
    });
  });

  describe('isMarkdownFile', () => {
    it('should identify markdown files correctly', () => {
      expect(fileReader.isMarkdownFile('test.md')).toBe(true);
      expect(fileReader.isMarkdownFile('test.markdown')).toBe(true);
      expect(fileReader.isMarkdownFile('test.mdown')).toBe(true);
      expect(fileReader.isMarkdownFile('test.mkd')).toBe(true);
    });

    it('should reject non-markdown files', () => {
      expect(fileReader.isMarkdownFile('test.txt')).toBe(false);
      expect(fileReader.isMarkdownFile('test.html')).toBe(false);
      expect(fileReader.isMarkdownFile('test.pdf')).toBe(false);
    });

    it('should be case insensitive', () => {
      expect(fileReader.isMarkdownFile('test.MD')).toBe(true);
      expect(fileReader.isMarkdownFile('test.Markdown')).toBe(true);
    });
  });

  describe('getFileStats', () => {
    it('should return file statistics', async () => {
      const stats = await fileReader.getFileStats('test.md');
      
      expect(stats).toBeDefined();
      expect(stats?.size).toBe(1024);
      expect(stats?.isMarkdown).toBe(true);
      expect(stats?.modified).toBeInstanceOf(Date);
      expect(stats?.created).toBeInstanceOf(Date);
    });

    it('should return null for non-existent file', async () => {
      mockFs.promises.stat.mockRejectedValue(new Error('ENOENT'));
      
      const stats = await fileReader.getFileStats('nonexistent.md');
      
      expect(stats).toBeNull();
    });
  });

  describe('watchFile', () => {
    it('should create file watcher', () => {
      const mockWatcher = { close: vi.fn() };
      mockFs.watch.mockReturnValue(mockWatcher);
      const callback = vi.fn();
      
      const watcher = fileReader.watchFile('test.md', callback);
      
      expect(watcher).toBe(mockWatcher);
      expect(mockFs.watch).toHaveBeenCalledWith(
        expect.any(String),
        callback
      );
    });

    it('should return null on watch error', () => {
      mockFs.watch.mockImplementation(() => {
        throw new Error('Watch error');
      });
      
      const watcher = fileReader.watchFile('test.md', vi.fn());
      
      expect(watcher).toBeNull();
    });
  });

  describe('Static factory methods', () => {
    it('should create default instance', () => {
      const reader = FileReaderService.createWithDefaults();
      expect(reader).toBeInstanceOf(FileReaderService);
    });

    it('should create large files instance', () => {
      const reader = FileReaderService.createForLargeFiles();
      expect(reader).toBeInstanceOf(FileReaderService);
    });

    it('should create strict instance', () => {
      const reader = FileReaderService.createStrict();
      expect(reader).toBeInstanceOf(FileReaderService);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle very large file paths', async () => {
      const longPath = 'a/'.repeat(1000) + 'test.md';
      
      const result = await fileReader.readFile(longPath);
      
      expect(result.metadata.resolvedPath).toBeDefined();
    });

    it('should handle special characters in file paths', async () => {
      const specialPath = 'test with spaces & symbols!@#.md';
      
      const result = await fileReader.readFile(specialPath);
      
      expect(result.metadata.resolvedPath).toContain(specialPath);
    });

    it('should handle concurrent file operations', async () => {
      const promises = Array.from({ length: 10 }, (_, i) => 
        fileReader.readFile(`test${i}.md`)
      );
      
      const results = await Promise.all(promises);
      
      expect(results).toHaveLength(10);
      results.forEach(result => {
        expect(result.success).toBe(true);
      });
    });

    it('should measure read time accurately', async () => {
      // Simulate slow read
      mockFs.promises.readFile.mockImplementation(() => 
        new Promise(resolve => setTimeout(() => resolve('content'), 10))
      );
      
      const result = await fileReader.readFile('slow.md');
      
      expect(result.metadata.readTime).toBeGreaterThan(0);
    });
  });
});