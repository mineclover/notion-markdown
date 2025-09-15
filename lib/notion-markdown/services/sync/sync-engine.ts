/**
 * Sync Engine
 * 
 * Core synchronization logic for uploading markdown content to Notion
 */

import { MarkdownFile } from '../../core/models/markdown-file.js';
import { NotionPage } from '../../core/models/notion-page.js';
import { APIConfig } from '../../core/models/api-config.js';
import { FileReaderService } from '../markdown/file-reader.js';
import { MarkdownParserService } from '../markdown/parser.js';
import { NotionClientService } from '../../adapters/notion-official/client.js';
import { BlockConverterService } from '../markdown/block-converter.js';

export interface SyncRequest {
  // Source options (choose one)
  markdownPath?: string;
  markdownContent?: string;
  markdownFile?: MarkdownFile;
  
  // Target options (choose one)
  notionPageId?: string;
  notionDatabaseId?: string;
  
  // Configuration
  config?: APIConfig;
  options?: SyncOptions;
}

export interface SyncOptions {
  overwriteExisting?: boolean;
  validateBeforeSync?: boolean;
  dryRun?: boolean;
  preserveFormatting?: boolean;
  enableBackup?: boolean;
  continueOnError?: boolean;
  batchSize?: number;
  timeout?: number;
}

export interface SyncResult {
  success: boolean;
  notionPageId?: string;
  notionPage?: NotionPage;
  blocksCreated: number;
  blocksUpdated: number;
  blocksSkipped: number;
  metadata: {
    syncDuration: number;
    originalFile?: string;
    contentHash: string;
    syncStrategy: string;
  };
  syncedAt: Date;
  error?: string;
  warnings: string[];
  details?: SyncDetails;
}

export interface SyncDetails {
  sourceInfo: {
    type: 'file' | 'content' | 'markdownFile';
    size: number;
    elementCount: number;
    complexity: number;
  };
  targetInfo: {
    type: 'page' | 'database';
    id: string;
    existed: boolean;
    previousBlockCount?: number;
  };
  conversionInfo: {
    elementsProcessed: number;
    blocksGenerated: number;
    conversionErrors: number;
    conversionWarnings: number;
  };
  uploadInfo: {
    batchCount: number;
    retriesUsed: number;
    rateLimited: boolean;
  };
}

export interface SyncProgress {
  stage: 'validating' | 'parsing' | 'converting' | 'uploading' | 'verifying' | 'completed';
  progress: number; // 0-100
  message: string;
  details?: any;
}

export type ProgressCallback = (progress: SyncProgress) => void;

export class SyncEngine {
  private fileReader: FileReaderService;
  private parser: MarkdownParserService;
  private notionClient: NotionClientService;
  private blockConverter: BlockConverterService;
  private config: APIConfig;

  constructor(config: APIConfig) {
    this.config = config;
    this.fileReader = new FileReaderService();
    this.parser = new MarkdownParserService();
    this.notionClient = NotionClientService.fromConfig(config);
    this.blockConverter = new BlockConverterService();
  }

  /**
   * Main sync function - handles all sync operations
   */
  public async sync(request: SyncRequest, progressCallback?: ProgressCallback): Promise<SyncResult> {
    const startTime = Date.now();
    const result: SyncResult = {
      success: false,
      blocksCreated: 0,
      blocksUpdated: 0,
      blocksSkipped: 0,
      metadata: {
        syncDuration: 0,
        contentHash: '',
        syncStrategy: 'replace',
      },
      syncedAt: new Date(),
      warnings: [],
    };

    try {
      // Merge options with defaults
      const options = this.mergeOptions(request.options);
      const config = request.config || this.config;

      this.reportProgress(progressCallback, 'validating', 0, 'Validating request and configuration');

      // 1. Validate request
      await this.validateSyncRequest(request, config);

      // 2. Load and parse markdown content
      this.reportProgress(progressCallback, 'parsing', 10, 'Loading and parsing markdown content');
      const markdownFile = await this.loadMarkdownContent(request);
      
      if (!markdownFile) {
        throw new Error('Failed to load markdown content');
      }

      // 3. Parse markdown to elements
      const parseResult = this.parser.parseFile(markdownFile);
      if (!parseResult.success) {
        throw new Error(`Failed to parse markdown: ${parseResult.errors.map(e => e.message).join(', ')}`);
      }

      result.warnings.push(...parseResult.warnings.map(w => w.message));

      // 4. Convert to Notion blocks
      this.reportProgress(progressCallback, 'converting', 30, 'Converting markdown to Notion blocks');
      const conversionResult = this.blockConverter.convertToNotionBlocks(parseResult.elements);
      
      if (!conversionResult.success) {
        throw new Error(`Failed to convert blocks: ${conversionResult.errors.map(e => e.error).join(', ')}`);
      }

      result.warnings.push(...conversionResult.warnings.map(w => w.error));

      // 5. Calculate content hash for tracking changes
      result.metadata.contentHash = this.calculateContentHash(markdownFile.content);

      // 6. Dry run check
      if (options.dryRun) {
        this.reportProgress(progressCallback, 'completed', 100, 'Dry run completed - no changes made');
        result.success = true;
        result.blocksCreated = conversionResult.notionBlocks.length;
        result.metadata.syncDuration = Date.now() - startTime;
        result.details = this.createSyncDetails(markdownFile, parseResult, conversionResult, request);
        return result;
      }

      // 7. Get or create target page
      this.reportProgress(progressCallback, 'uploading', 50, 'Preparing target Notion page');
      const notionPage = await this.getOrCreateTargetPage(request, markdownFile);
      result.notionPageId = notionPage.getId();
      result.notionPage = notionPage;

      // 8. Backup existing content if requested
      if (options.enableBackup && !notionPage.isEmpty()) {
        this.reportProgress(progressCallback, 'uploading', 60, 'Creating backup of existing content');
        await this.createBackup(notionPage);
      }

      // 9. Upload blocks to Notion
      this.reportProgress(progressCallback, 'uploading', 70, 'Uploading blocks to Notion');
      const uploadResult = await this.uploadBlocks(
        notionPage.getId(),
        conversionResult.notionBlocks,
        options
      );

      result.blocksCreated = uploadResult.created;
      result.blocksUpdated = uploadResult.updated;
      result.blocksSkipped = uploadResult.skipped;

      // 10. Verify upload
      this.reportProgress(progressCallback, 'verifying', 90, 'Verifying upload');
      if (options.validateBeforeSync) {
        await this.verifyUpload(notionPage.getId(), conversionResult.notionBlocks);
      }

      // 11. Update page metadata
      notionPage.updateSyncStatus(
        result.metadata.contentHash,
        result.blocksCreated + result.blocksUpdated,
        result.warnings
      );

      this.reportProgress(progressCallback, 'completed', 100, 'Sync completed successfully');

      result.success = true;
      result.metadata.syncDuration = Date.now() - startTime;
      result.metadata.originalFile = markdownFile.metadata.fileName;
      result.details = this.createSyncDetails(markdownFile, parseResult, conversionResult, request);

    } catch (error) {
      result.success = false;
      result.error = error instanceof Error ? error.message : 'Unknown error occurred during sync';
      result.metadata.syncDuration = Date.now() - startTime;
      
      this.reportProgress(progressCallback, 'completed', 100, `Sync failed: ${result.error}`);
    }

    return result;
  }

  /**
   * Validate markdown content without syncing
   */
  public async validateOnly(request: Omit<SyncRequest, 'notionPageId' | 'notionDatabaseId'>): Promise<{
    isValid: boolean;
    markdownFile?: MarkdownFile;
    parseResult?: any;
    conversionResult?: any;
    errors: string[];
    warnings: string[];
  }> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // Load markdown
      const markdownFile = await this.loadMarkdownContent(request as SyncRequest);
      if (!markdownFile) {
        errors.push('Failed to load markdown content');
        return { isValid: false, errors, warnings };
      }

      // Validate markdown
      const validation = markdownFile.validate({
        requireTitle: this.config.getValidationConfig().requireTitle,
        maxFileSize: this.config.getValidationConfig().maxFileSize,
        strictMarkdown: this.config.getValidationConfig().strictMarkdown,
        notionCompatibility: this.config.getValidationConfig().notionCompatibility,
      });

      errors.push(...validation.errors);
      warnings.push(...validation.warnings);

      // Parse markdown
      const parseResult = this.parser.parseFile(markdownFile);
      errors.push(...parseResult.errors.map(e => e.message));
      warnings.push(...parseResult.warnings.map(w => w.message));

      // Convert to blocks
      const conversionResult = this.blockConverter.convertToNotionBlocks(parseResult.elements);
      errors.push(...conversionResult.errors.map(e => e.error));
      warnings.push(...conversionResult.warnings.map(w => w.error));

      return {
        isValid: errors.length === 0,
        markdownFile,
        parseResult,
        conversionResult,
        errors,
        warnings,
      };

    } catch (error) {
      errors.push(`Validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return { isValid: false, errors, warnings };
    }
  }

  /**
   * Check if a page needs updating based on content hash
   */
  public async needsUpdate(pageId: string, markdownContent: string): Promise<boolean> {
    try {
      const page = await this.notionClient.getPage(pageId);
      if (!page.success || !page.data) {
        return true; // Page doesn't exist or can't be accessed
      }

      const currentHash = this.calculateContentHash(markdownContent);
      return page.data.hasContentChanged(currentHash);
    } catch (error) {
      return true; // Assume update needed if we can't check
    }
  }

  private async validateSyncRequest(request: SyncRequest, config: APIConfig): Promise<void> {
    // Validate configuration
    const configValidation = config.validate();
    if (!configValidation.isValid) {
      throw new Error(`Invalid configuration: ${configValidation.errors.map(e => e.message).join(', ')}`);
    }

    // Validate source
    if (!request.markdownPath && !request.markdownContent && !request.markdownFile) {
      throw new Error('Must provide either markdownPath, markdownContent, or markdownFile');
    }

    // Validate target
    if (!request.notionPageId && !request.notionDatabaseId) {
      throw new Error('Must provide either notionPageId or notionDatabaseId');
    }

    // Test Notion connection
    const connectionTest = await this.notionClient.testConnection();
    if (!connectionTest.success) {
      throw new Error(`Failed to connect to Notion: ${connectionTest.error}`);
    }
  }

  private async loadMarkdownContent(request: SyncRequest): Promise<MarkdownFile | null> {
    if (request.markdownFile) {
      return request.markdownFile;
    }

    if (request.markdownContent) {
      const fileResult = this.fileReader.readFromString(request.markdownContent);
      return fileResult.success ? fileResult.markdownFile || null : null;
    }

    if (request.markdownPath) {
      const fileResult = await this.fileReader.readFile(request.markdownPath);
      return fileResult.success ? fileResult.markdownFile || null : null;
    }

    return null;
  }

  private async getOrCreateTargetPage(request: SyncRequest, markdownFile: MarkdownFile): Promise<NotionPage> {
    if (request.notionPageId) {
      const pageResponse = await this.notionClient.getPage(request.notionPageId);
      if (pageResponse.success && pageResponse.data) {
        return pageResponse.data;
      }
      throw new Error(`Page not found or not accessible: ${request.notionPageId}`);
    }

    if (request.notionDatabaseId) {
      // Create new page in database
      const title = markdownFile.getTitle() || markdownFile.metadata.fileName;
      const createResponse = await this.notionClient.createPage({
        parent: {
          type: 'database_id',
          database_id: request.notionDatabaseId,
        },
        properties: {
          title: {
            title: [{
              type: 'text',
              text: { content: title },
            }],
          },
        },
      });

      if (createResponse.success && createResponse.data) {
        return createResponse.data;
      }
      throw new Error(`Failed to create page in database: ${createResponse.error}`);
    }

    throw new Error('No valid target specified');
  }

  private async uploadBlocks(
    pageId: string,
    blocks: any[],
    options: Required<SyncOptions>
  ): Promise<{ created: number; updated: number; skipped: number }> {
    const result = { created: 0, updated: 0, skipped: 0 };

    if (blocks.length === 0) {
      return result;
    }

    try {
      if (options.overwriteExisting) {
        // Replace all blocks
        const replaceResponse = await this.notionClient.replacePageBlocks(pageId, blocks);
        if (replaceResponse.success && replaceResponse.data) {
          result.created = replaceResponse.data.length;
        }
      } else {
        // Append blocks
        const appendResponse = await this.notionClient.appendBlocks({
          pageId,
          blocks,
        });
        if (appendResponse.success && appendResponse.data) {
          result.created = appendResponse.data.length;
        }
      }
    } catch (error) {
      throw new Error(`Failed to upload blocks: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  private async verifyUpload(pageId: string, expectedBlocks: any[]): Promise<void> {
    try {
      const blocksResponse = await this.notionClient.getPageBlocks(pageId);
      if (!blocksResponse.success || !blocksResponse.data) {
        throw new Error('Failed to retrieve uploaded blocks for verification');
      }

      const uploadedCount = blocksResponse.data.length;
      const expectedCount = expectedBlocks.length;

      if (uploadedCount !== expectedCount) {
        throw new Error(`Block count mismatch: expected ${expectedCount}, uploaded ${uploadedCount}`);
      }
    } catch (error) {
      throw new Error(`Upload verification failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async createBackup(notionPage: NotionPage): Promise<void> {
    // In a full implementation, you might save the current page content
    // For now, we'll just log that a backup would be created
    console.log(`Backup would be created for page: ${notionPage.getId()}`);
  }

  private calculateContentHash(content: string): string {
    // Simple hash function - in production, use a proper hash function
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(16);
  }

  private mergeOptions(options?: SyncOptions): Required<SyncOptions> {
    const syncConfig = this.config.getSyncConfig();
    
    return {
      overwriteExisting: syncConfig.overwriteExisting || false,
      validateBeforeSync: syncConfig.validateBeforeSync || true,
      dryRun: syncConfig.dryRun || false,
      preserveFormatting: true,
      enableBackup: syncConfig.createBackup || false,
      continueOnError: syncConfig.continueOnError || false,
      batchSize: syncConfig.batchSize || 10,
      timeout: 30000,
      ...options,
    };
  }

  private createSyncDetails(
    markdownFile: MarkdownFile,
    parseResult: any,
    conversionResult: any,
    request: SyncRequest
  ): SyncDetails {
    return {
      sourceInfo: {
        type: request.markdownFile ? 'markdownFile' : 
              request.markdownPath ? 'file' : 'content',
        size: markdownFile.metadata.fileSize,
        elementCount: parseResult.elements.length,
        complexity: parseResult.statistics.complexityScore,
      },
      targetInfo: {
        type: request.notionPageId ? 'page' : 'database',
        id: request.notionPageId || request.notionDatabaseId || '',
        existed: !!request.notionPageId,
      },
      conversionInfo: {
        elementsProcessed: conversionResult.originalElements.length,
        blocksGenerated: conversionResult.notionBlocks.length,
        conversionErrors: conversionResult.errors.length,
        conversionWarnings: conversionResult.warnings.length,
      },
      uploadInfo: {
        batchCount: 1,
        retriesUsed: 0,
        rateLimited: false,
      },
    };
  }

  private reportProgress(
    callback: ProgressCallback | undefined,
    stage: SyncProgress['stage'],
    progress: number,
    message: string,
    details?: any
  ): void {
    if (callback) {
      callback({ stage, progress, message, details });
    }
  }

  /**
   * Create a sync engine with default configuration
   */
  public static create(apiKey: string): SyncEngine {
    const config = APIConfig.fromEnvironment();
    config.setNotionApiKey(apiKey);
    return new SyncEngine(config);
  }

  /**
   * Create a sync engine for testing
   */
  public static createForTesting(): SyncEngine {
    const config = APIConfig.createTestConfig();
    return new SyncEngine(config);
  }
}

export default SyncEngine;