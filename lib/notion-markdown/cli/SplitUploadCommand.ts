/**
 * Split Upload Command
 *
 * Handles large markdown documents by splitting them into chunks and uploading with rate limiting
 */

import { readFile } from 'fs/promises';
import { Logger } from '../core/utils/logger.js';
import { APIConfig } from '../core/models/api-config.js';
import { MarkdownFile } from '../core/models/markdown-file.js';
import { NotionClientService } from '../adapters/notion-official/client.js';
import { DocumentSplitterService, SplitOptions } from '../services/markdown/document-splitter.js';
import { BatchUploadService, BatchUploadOptions, BatchUploadProgress, ChunkUploadResult } from '../services/database/batch-upload-service.js';

export interface SplitUploadOptions {
  file: string;
  databaseId: string;
  apiKey: string;
  maxBlocksPerChunk?: number;
  delayBetweenUploads?: number;
  maxRetries?: number;
  preserveHeadings?: boolean;
  includeNavigation?: boolean;
  chunkNaming?: 'sequential' | 'heading-based' | 'custom';
  continueOnError?: boolean;
  dryRun?: boolean;
  format?: string;
  verbose?: boolean;
  debug?: boolean;
}

export interface SplitUploadResult {
  success: boolean;
  message: string;
  totalChunks: number;
  successfulUploads: number;
  failedUploads: number;
  pageUrls: string[];
  totalTime: number;
  errors?: string[];
  warnings?: string[];
  metadata: {
    originalBlocks: number;
    splitStrategy: string;
    rateLimitHits: number;
    averageUploadTime: number;
  };
}

export class SplitUploadCommand {
  private logger: Logger;
  private splitter: DocumentSplitterService;
  private notionClient: NotionClientService;

  constructor(apiKey: string, options: { debug?: boolean; verbose?: boolean } = {}) {
    this.logger = Logger.configure({
      level: options.debug ? 'debug' : options.verbose ? 'info' : 'warn',
      format: options.debug ? 'structured' : 'simple',
      enableColors: true,
    });

    this.splitter = new DocumentSplitterService(this.logger);
    this.notionClient = new NotionClientService({
      apiKey,
      timeout: 30000,
      retryAttempts: 3
    });
  }

  /**
   * Execute split upload command
   */
  public async execute(options: SplitUploadOptions): Promise<SplitUploadResult> {
    const startTime = Date.now();

    try {
      this.logger.info('Starting split upload', {
        file: options.file,
        databaseId: options.databaseId,
        maxBlocksPerChunk: options.maxBlocksPerChunk || 90,
        dryRun: options.dryRun
      });

      // Step 1: Read markdown file
      console.log(`📖 Reading markdown file: ${options.file}`);
      const content = await this.readMarkdownFile(options.file);

      const markdownFile = new MarkdownFile(content, options.file, {
        fileName: options.file.split('/').pop() || 'document.md',
        fileSize: content.length,
        lastModified: new Date()
      });

      // Step 2: Split document
      console.log('🔪 Analyzing document for splitting...');
      const splitOptions: Partial<SplitOptions> = {
        maxBlocksPerChunk: options.maxBlocksPerChunk || 90,
        preserveHeadings: options.preserveHeadings !== false,
        preserveCodeBlocks: true,
        preserveListItems: true,
        includeNavigation: options.includeNavigation !== false,
        chunkNaming: options.chunkNaming || 'heading-based'
      };

      const splitResult = this.splitter.splitDocument(markdownFile, splitOptions);

      if (!splitResult.success) {
        return {
          success: false,
          message: 'Document splitting failed',
          totalChunks: 0,
          successfulUploads: 0,
          failedUploads: 0,
          pageUrls: [],
          totalTime: Date.now() - startTime,
          errors: splitResult.errors,
          warnings: splitResult.warnings,
          metadata: {
            originalBlocks: splitResult.originalBlocks,
            splitStrategy: splitResult.metadata.splitStrategy,
            rateLimitHits: 0,
            averageUploadTime: 0
          }
        };
      }

      console.log(`📊 Document analysis complete:`);
      console.log(`   Original blocks: ${splitResult.originalBlocks}`);
      console.log(`   Split into: ${splitResult.totalChunks} chunk(s)`);
      console.log(`   Strategy: ${splitResult.metadata.splitStrategy}`);

      // For single chunk, no splitting needed
      if (splitResult.totalChunks === 1) {
        console.log('ℹ️  Document fits in single chunk - no splitting needed');
        if (options.dryRun) {
          return {
            success: true,
            message: 'Document does not need splitting',
            totalChunks: 1,
            successfulUploads: 0,
            failedUploads: 0,
            pageUrls: [],
            totalTime: Date.now() - startTime,
            warnings: ['Document is small enough for regular upload'],
            metadata: {
              originalBlocks: splitResult.originalBlocks,
              splitStrategy: 'none',
              rateLimitHits: 0,
              averageUploadTime: 0
            }
          };
        }
      }

      if (options.dryRun) {
        console.log('🔍 DRY RUN - Would upload the following chunks:');
        splitResult.chunks.forEach((chunk, index) => {
          console.log(`   ${index + 1}. ${chunk.title} (${chunk.estimatedBlocks} blocks)`);
        });
        return {
          success: true,
          message: 'Dry run completed - chunks ready for upload',
          totalChunks: splitResult.totalChunks,
          successfulUploads: 0,
          failedUploads: 0,
          pageUrls: [],
          totalTime: Date.now() - startTime,
          metadata: {
            originalBlocks: splitResult.originalBlocks,
            splitStrategy: splitResult.metadata.splitStrategy,
            rateLimitHits: 0,
            averageUploadTime: 0
          }
        };
      }

      // Step 3: Setup batch upload
      const batchService = new BatchUploadService(this.notionClient, this.logger);

      const uploadOptions: Partial<BatchUploadOptions> = {
        delayBetweenUploads: options.delayBetweenUploads || 2000, // 2 seconds between uploads
        maxRetries: options.maxRetries || 3,
        retryDelay: 2000,
        concurrency: 1, // Sequential uploads
        continueOnError: options.continueOnError !== false,
        onProgress: this.createProgressHandler(options.verbose || options.debug),
        onChunkComplete: this.createChunkCompleteHandler(options.verbose || options.debug)
      };

      // Step 4: Upload chunks
      console.log(`🚀 Starting batch upload of ${splitResult.totalChunks} chunks...`);
      const uploadResult = await batchService.uploadChunks(
        splitResult.chunks,
        options.databaseId,
        uploadOptions
      );

      // Step 5: Format result
      const result: SplitUploadResult = {
        success: uploadResult.success,
        message: uploadResult.success
          ? `Successfully uploaded ${uploadResult.successfulUploads}/${uploadResult.totalChunks} chunks`
          : `Upload failed: ${uploadResult.failedUploads}/${uploadResult.totalChunks} chunks failed`,
        totalChunks: uploadResult.totalChunks,
        successfulUploads: uploadResult.successfulUploads,
        failedUploads: uploadResult.failedUploads,
        pageUrls: uploadResult.pageUrls,
        totalTime: uploadResult.totalTime,
        errors: uploadResult.errors.length > 0 ? uploadResult.errors : undefined,
        warnings: [...splitResult.warnings, ...uploadResult.warnings],
        metadata: {
          originalBlocks: splitResult.originalBlocks,
          splitStrategy: splitResult.metadata.splitStrategy,
          rateLimitHits: uploadResult.metadata.rateLimitHits,
          averageUploadTime: uploadResult.metadata.averageUploadTime
        }
      };

      this.logger.info('Split upload completed', {
        success: result.success,
        totalChunks: result.totalChunks,
        successful: result.successfulUploads,
        failed: result.failedUploads,
        totalTime: result.totalTime
      });

      return result;

    } catch (error) {
      this.logger.error('Split upload failed', error as Error);

      return {
        success: false,
        message: `Split upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        totalChunks: 0,
        successfulUploads: 0,
        failedUploads: 0,
        pageUrls: [],
        totalTime: Date.now() - startTime,
        errors: [error instanceof Error ? error.message : 'Unknown error'],
        metadata: {
          originalBlocks: 0,
          splitStrategy: 'failed',
          rateLimitHits: 0,
          averageUploadTime: 0
        }
      };
    }
  }

  /**
   * Create progress handler
   */
  private createProgressHandler(verbose: boolean) {
    return (progress: BatchUploadProgress) => {
      if (!verbose) return;

      const elapsed = Date.now() - progress.startTime.getTime();
      const elapsedSeconds = Math.floor(elapsed / 1000);
      const eta = progress.completedChunks > 0
        ? Math.floor((elapsed / progress.completedChunks) * (progress.totalChunks - progress.completedChunks) / 1000)
        : 0;

      console.log(`📈 Progress: ${progress.completedChunks}/${progress.totalChunks} (${progress.percentage}%) - ETA: ${eta}s`);

      if (progress.currentChunk) {
        console.log(`   Currently uploading: ${progress.currentChunk}`);
      }
    };
  }

  /**
   * Create chunk complete handler
   */
  private createChunkCompleteHandler(verbose: boolean) {
    return (result: ChunkUploadResult) => {
      if (!verbose) return;

      const statusIcon = result.success ? '✅' : '❌';
      const retryInfo = result.retryCount > 0 ? ` (${result.retryCount} retries)` : '';
      const timeInfo = `${result.uploadTime}ms`;

      console.log(`${statusIcon} ${result.chunkTitle} - ${timeInfo}${retryInfo}`);

      if (result.success && result.pageUrl) {
        console.log(`   📄 ${result.pageUrl}`);
      } else if (!result.success) {
        console.log(`   ❌ Error: ${result.error}`);
      }
    };
  }

  /**
   * Read markdown file
   */
  private async readMarkdownFile(filePath: string): Promise<string> {
    try {
      const content = await readFile(filePath, 'utf-8');
      if (content.trim().length === 0) {
        throw new Error('File is empty');
      }
      return content;
    } catch (error) {
      if ((error as any)?.code === 'ENOENT') {
        throw new Error(`File not found: ${filePath}`);
      }
      if ((error as any)?.code === 'EACCES') {
        throw new Error(`Permission denied: ${filePath}`);
      }
      throw error;
    }
  }

  /**
   * Display formatted result
   */
  public displayResult(result: SplitUploadResult, options: SplitUploadOptions): void {
    const format = options.format || 'simple';

    switch (format) {
      case 'json':
        console.log(JSON.stringify(result, null, 2));
        break;

      case 'structured':
        this.displayStructuredResult(result);
        break;

      case 'compact':
        this.displayCompactResult(result);
        break;

      default:
        this.displaySimpleResult(result);
        break;
    }
  }

  /**
   * Display simple result
   */
  private displaySimpleResult(result: SplitUploadResult): void {
    const statusIcon = result.success ? '✅' : '❌';
    console.log(`\\n${statusIcon} ${result.message}`);

    if (result.totalChunks > 0) {
      console.log(`📊 Results: ${result.successfulUploads} successful, ${result.failedUploads} failed`);
      console.log(`⏱️  Total time: ${Math.floor(result.totalTime / 1000)}s`);
    }

    if (result.metadata.originalBlocks > 0) {
      console.log(`📝 Original document: ${result.metadata.originalBlocks} blocks`);
      console.log(`🔧 Split strategy: ${result.metadata.splitStrategy}`);
    }

    if (result.metadata.rateLimitHits > 0) {
      console.log(`⚠️  Rate limit hits: ${result.metadata.rateLimitHits}`);
    }

    // Show successful uploads
    if (result.pageUrls.length > 0) {
      console.log('\\n📄 Created pages:');
      result.pageUrls.forEach((url, index) => {
        console.log(`   ${index + 1}. ${url}`);
      });
    }

    // Show warnings
    if (result.warnings && result.warnings.length > 0) {
      console.log('\\n⚠️  Warnings:');
      result.warnings.forEach(warning => {
        console.log(`  ${warning}`);
      });
    }

    // Show errors
    if (result.errors && result.errors.length > 0) {
      console.log('\\n❌ Errors:');
      result.errors.forEach(error => {
        console.log(`  ${error}`);
      });
    }
  }

  /**
   * Display structured result
   */
  private displayStructuredResult(result: SplitUploadResult): void {
    console.log('\\n📋 Split Upload Summary');
    console.log('========================');

    console.log(`Status: ${result.success ? '✅ Success' : '❌ Failed'}`);
    console.log(`Message: ${result.message}`);

    console.log('\\n📊 Upload Statistics:');
    console.log(`  Total Chunks: ${result.totalChunks}`);
    console.log(`  Successful: ${result.successfulUploads}`);
    console.log(`  Failed: ${result.failedUploads}`);
    console.log(`  Total Time: ${Math.floor(result.totalTime / 1000)}s`);

    console.log('\\n📝 Document Information:');
    console.log(`  Original Blocks: ${result.metadata.originalBlocks}`);
    console.log(`  Split Strategy: ${result.metadata.splitStrategy}`);

    if (result.metadata.rateLimitHits > 0) {
      console.log(`\\n⚠️  API Rate Limiting:`);
      console.log(`  Rate Limit Hits: ${result.metadata.rateLimitHits}`);
      console.log(`  Average Upload Time: ${Math.floor(result.metadata.averageUploadTime)}ms`);
    }

    if (result.pageUrls.length > 0) {
      console.log('\\n📄 Created Pages:');
      result.pageUrls.forEach((url, index) => {
        console.log(`  ${index + 1}. ${url}`);
      });
    }

    if (result.warnings && result.warnings.length > 0) {
      console.log('\\n⚠️  Warnings:');
      result.warnings.forEach((warning, index) => {
        console.log(`  ${index + 1}. ${warning}`);
      });
    }

    if (result.errors && result.errors.length > 0) {
      console.log('\\n❌ Errors:');
      result.errors.forEach((error, index) => {
        console.log(`  ${index + 1}. ${error}`);
      });
    }
  }

  /**
   * Display compact result
   */
  private displayCompactResult(result: SplitUploadResult): void {
    const statusIcon = result.success ? '✅' : '❌';
    const stats = `${result.successfulUploads}/${result.totalChunks}`;
    const time = `${Math.floor(result.totalTime / 1000)}s`;
    const rateLimits = result.metadata.rateLimitHits > 0 ? ` | ⚠️ ${result.metadata.rateLimitHits} limits` : '';

    console.log(`${statusIcon} ${stats} chunks | ⏱️ ${time}${rateLimits}`);

    if (result.errors && result.errors.length > 0) {
      result.errors.forEach(error => {
        console.log(`  ❌ ${error}`);
      });
    }
  }

  /**
   * Create command with API key
   */
  public static create(apiKey: string, options: { debug?: boolean; verbose?: boolean } = {}): SplitUploadCommand {
    return new SplitUploadCommand(apiKey, options);
  }
}