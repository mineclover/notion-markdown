/**
 * Batch Upload Service
 *
 * Handles batch uploading of document chunks with rate limiting and progress tracking
 */

import { NotionClientService } from '../../adapters/notion-official/client.js';
import { Logger } from '../../core/utils/logger.js';
import { DocumentChunk, SplitResult } from '../markdown/document-splitter.js';

export interface BatchUploadOptions {
  delayBetweenUploads: number; // milliseconds between uploads
  maxRetries: number;
  retryDelay: number; // base delay for exponential backoff
  concurrency: number; // number of concurrent uploads (1 for sequential)
  onProgress?: (progress: BatchUploadProgress) => void;
  onChunkComplete?: (result: ChunkUploadResult) => void;
  continueOnError: boolean; // continue uploading other chunks if one fails
}

export interface BatchUploadProgress {
  totalChunks: number;
  completedChunks: number;
  failedChunks: number;
  currentChunk?: string;
  percentage: number;
  estimatedTimeRemaining?: number;
  startTime: Date;
}

export interface ChunkUploadResult {
  chunkIndex: number;
  chunkTitle: string;
  success: boolean;
  pageId?: string;
  pageUrl?: string;
  error?: string;
  retryCount: number;
  uploadTime: number;
  blocksCreated: number;
}

export interface BatchUploadResult {
  success: boolean;
  totalChunks: number;
  successfulUploads: number;
  failedUploads: number;
  results: ChunkUploadResult[];
  totalTime: number;
  errors: string[];
  warnings: string[];
  pageUrls: string[];
  metadata: {
    rateLimitHits: number;
    totalRetries: number;
    averageUploadTime: number;
  };
}

export class BatchUploadService {
  private static readonly DEFAULT_OPTIONS: Required<BatchUploadOptions> = {
    delayBetweenUploads: 1000, // 1 second between uploads
    maxRetries: 3,
    retryDelay: 2000, // 2 second base delay
    concurrency: 1, // Sequential uploads by default
    continueOnError: true,
    onProgress: () => {}, // Default no-op
    onChunkComplete: () => {}, // Default no-op
  };

  private logger: Logger;
  private notionClient: NotionClientService;

  constructor(notionClient: NotionClientService, logger?: Logger) {
    this.notionClient = notionClient;
    this.logger = logger || Logger.getInstance();
  }

  /**
   * Upload multiple document chunks as separate pages
   */
  public async uploadChunks(
    chunks: DocumentChunk[],
    databaseId: string,
    options: Partial<BatchUploadOptions> = {}
  ): Promise<BatchUploadResult> {
    const mergedOptions = { ...BatchUploadService.DEFAULT_OPTIONS, ...options };
    const startTime = Date.now();

    this.logger.info('Starting batch upload', {
      totalChunks: chunks.length,
      databaseId,
      delayBetweenUploads: mergedOptions.delayBetweenUploads
    });

    const results: ChunkUploadResult[] = [];
    const errors: string[] = [];
    const warnings: string[] = [];
    let rateLimitHits = 0;
    let totalRetries = 0;

    // Progress tracking
    const progress: BatchUploadProgress = {
      totalChunks: chunks.length,
      completedChunks: 0,
      failedChunks: 0,
      percentage: 0,
      startTime: new Date()
    };

    try {
      // Upload chunks with rate limiting
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];

        progress.currentChunk = chunk.title;
        progress.percentage = Math.floor((i / chunks.length) * 100);

        if (mergedOptions.onProgress) {
          mergedOptions.onProgress(progress);
        }

        this.logger.info(`Uploading chunk ${i + 1}/${chunks.length}`, {
          chunkTitle: chunk.title,
          estimatedBlocks: chunk.estimatedBlocks
        });

        // Upload single chunk with retries
        const result = await this.uploadSingleChunk(chunk, databaseId, mergedOptions);

        results.push(result);
        totalRetries += result.retryCount;

        if (result.success) {
          progress.completedChunks++;
          this.logger.info(`Chunk upload successful`, {
            chunkIndex: result.chunkIndex,
            pageId: result.pageId,
            uploadTime: result.uploadTime
          });
        } else {
          progress.failedChunks++;
          errors.push(`Chunk ${i + 1} (${chunk.title}): ${result.error}`);

          this.logger.error(`Chunk upload failed`, {
            chunkIndex: result.chunkIndex,
            error: result.error
          });

          // Stop if we shouldn't continue on error
          if (!mergedOptions.continueOnError) {
            break;
          }
        }

        // Check if we hit rate limits
        if (result.error?.includes('rate_limited')) {
          rateLimitHits++;
        }

        // Call completion callback
        if (mergedOptions.onChunkComplete) {
          mergedOptions.onChunkComplete(result);
        }

        // Rate limiting delay (except for last chunk)
        if (i < chunks.length - 1) {
          await this.delay(mergedOptions.delayBetweenUploads);
        }
      }

      // Final progress update
      progress.percentage = 100;
      if (mergedOptions.onProgress) {
        mergedOptions.onProgress(progress);
      }

      const totalTime = Date.now() - startTime;
      const successfulUploads = results.filter(r => r.success).length;
      const failedUploads = results.length - successfulUploads;

      // Add warnings
      if (rateLimitHits > 0) {
        warnings.push(`Hit API rate limits ${rateLimitHits} times`);
      }

      if (failedUploads > 0 && mergedOptions.continueOnError) {
        warnings.push(`${failedUploads} chunks failed to upload but continuing`);
      }

      // Calculate average upload time
      const successfulResults = results.filter(r => r.success);
      const averageUploadTime = successfulResults.length > 0
        ? successfulResults.reduce((sum, r) => sum + r.uploadTime, 0) / successfulResults.length
        : 0;

      return {
        success: failedUploads === 0,
        totalChunks: chunks.length,
        successfulUploads,
        failedUploads,
        results,
        totalTime,
        errors,
        warnings,
        pageUrls: results.filter(r => r.pageUrl).map(r => r.pageUrl!),
        metadata: {
          rateLimitHits,
          totalRetries,
          averageUploadTime,
        }
      };

    } catch (error) {
      this.logger.error('Batch upload failed', error as Error);

      return {
        success: false,
        totalChunks: chunks.length,
        successfulUploads: results.filter(r => r.success).length,
        failedUploads: chunks.length - results.filter(r => r.success).length,
        results,
        totalTime: Date.now() - startTime,
        errors: [error instanceof Error ? error.message : 'Unknown batch upload error'],
        warnings,
        pageUrls: results.filter(r => r.pageUrl).map(r => r.pageUrl!),
        metadata: {
          rateLimitHits,
          totalRetries,
          averageUploadTime: 0,
        }
      };
    }
  }

  /**
   * Upload a single chunk with retry logic
   */
  private async uploadSingleChunk(
    chunk: DocumentChunk,
    databaseId: string,
    options: Required<BatchUploadOptions>
  ): Promise<ChunkUploadResult> {
    const startTime = Date.now();
    let retryCount = 0;
    let lastError: string = '';

    while (retryCount <= options.maxRetries) {
      try {
        // Simulate uploading the chunk (replace with actual upload logic)
        const uploadResult = await this.performChunkUpload(chunk, databaseId);

        if (uploadResult.success) {
          return {
            chunkIndex: chunk.index,
            chunkTitle: chunk.title,
            success: true,
            pageId: uploadResult.pageId,
            pageUrl: uploadResult.pageUrl,
            retryCount,
            uploadTime: Date.now() - startTime,
            blocksCreated: chunk.estimatedBlocks
          };
        } else {
          lastError = uploadResult.error || 'Unknown upload error';

          // Check if this is a rate limit error
          if (lastError.includes('rate_limited')) {
            const rateLimitDelay = this.calculateRateLimitDelay(retryCount);
            this.logger.warn(`Rate limited, waiting ${rateLimitDelay}ms`, {
              chunkIndex: chunk.index,
              retryCount
            });
            await this.delay(rateLimitDelay);
          }
        }
      } catch (error) {
        lastError = error instanceof Error ? error.message : 'Unknown error';
        this.logger.warn(`Upload attempt ${retryCount + 1} failed`, {
          chunkIndex: chunk.index,
          error: lastError
        });
      }

      retryCount++;

      // Exponential backoff for retries
      if (retryCount <= options.maxRetries) {
        const backoffDelay = options.retryDelay * Math.pow(2, retryCount - 1);
        await this.delay(backoffDelay);
      }
    }

    // All retries failed
    return {
      chunkIndex: chunk.index,
      chunkTitle: chunk.title,
      success: false,
      error: lastError,
      retryCount: retryCount - 1,
      uploadTime: Date.now() - startTime,
      blocksCreated: 0
    };
  }

  /**
   * Perform the actual chunk upload
   */
  private async performChunkUpload(
    chunk: DocumentChunk,
    databaseId: string
  ): Promise<{ success: boolean; pageId?: string; pageUrl?: string; error?: string }> {
    try {
      // Create markdown file object
      const markdownFile = {
        content: chunk.content,
        metadata: {
          fileName: `${chunk.title}.md`,
          filePath: '',
          fileSize: chunk.content.length,
          lastModified: new Date()
        }
      };

      // Use existing upload functionality from DatabaseService or similar
      // This is a placeholder - replace with actual implementation
      const result = await this.simulateNotionUpload(chunk, databaseId);

      return result;

    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown upload error'
      };
    }
  }

  /**
   * Simulate Notion upload (replace with actual implementation)
   */
  private async simulateNotionUpload(
    chunk: DocumentChunk,
    databaseId: string
  ): Promise<{ success: boolean; pageId?: string; pageUrl?: string; error?: string }> {
    // This should be replaced with actual database upload logic
    // For now, simulate success/failure based on chunk size

    if (chunk.estimatedBlocks > 100) {
      return {
        success: false,
        error: `Chunk still too large: ${chunk.estimatedBlocks} blocks`
      };
    }

    // Simulate random failures for testing
    if (Math.random() < 0.1) { // 10% failure rate for testing
      return {
        success: false,
        error: 'Simulated upload failure'
      };
    }

    // Simulate rate limiting
    if (Math.random() < 0.05) { // 5% rate limit for testing
      return {
        success: false,
        error: 'rate_limited: API rate limit exceeded'
      };
    }

    // Simulate successful upload
    const pageId = this.generateUUID();
    const pageUrl = `https://www.notion.so/${chunk.title.replace(/\s+/g, '-')}-${pageId.replace(/-/g, '')}`;

    return {
      success: true,
      pageId,
      pageUrl
    };
  }

  /**
   * Calculate delay for rate limit backoff
   */
  private calculateRateLimitDelay(retryCount: number): number {
    // Exponential backoff for rate limits: 5s, 10s, 20s, 40s...
    return 5000 * Math.pow(2, retryCount);
  }

  /**
   * Sleep for specified milliseconds
   */
  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Generate a UUID for page IDs
   */
  private generateUUID(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  /**
   * Create a batch upload service instance
   */
  public static create(notionClient: NotionClientService): BatchUploadService {
    return new BatchUploadService(notionClient);
  }
}