/**
 * Notion Client Service
 * 
 * Handles all interactions with the Notion API
 */

import { Client } from '@notionhq/client';
import { NotionPage, NotionPageMetadata } from '../../core/models/notion-page.js';
import { NotionBlock } from '../../core/models/notion-block.js';
import { APIConfig } from '../../core/models/api-config.js';

export interface NotionClientOptions {
  apiKey: string;
  apiVersion?: string;
  timeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
  enableLogging?: boolean;
}

export interface PageCreateRequest {
  parent: {
    database_id?: string;
    page_id?: string;
    type: 'database_id' | 'page_id';
  };
  properties?: any;
  children?: any[];
  icon?: any;
  cover?: any;
}

export interface PageUpdateRequest {
  pageId: string;
  properties?: any;
  archived?: boolean;
}

export interface BlockCreateRequest {
  pageId: string;
  blocks: any[];
  after?: string; // Block ID to insert after
}

export interface BlockUpdateRequest {
  blockId: string;
  content: any;
  archived?: boolean;
}

export interface NotionResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  retryCount?: number;
  rateLimited?: boolean;
}

export interface PageSearchRequest {
  query?: string;
  filter?: {
    property: string;
    value: any;
  };
  sort?: Array<{
    property: string;
    direction: 'ascending' | 'descending';
  }>;
  startCursor?: string;
  pageSize?: number;
}

import { IEnvironmentAdapter } from '../../core/interfaces/notion-adapter.js';

export class NotionClientService {
  protected client: Client;
  private options: Required<NotionClientOptions>;
  private rateLimitCache: Map<string, number> = new Map();

  constructor(options: NotionClientOptions) {
    if (!options.apiKey || options.apiKey.trim() === '') {
      throw new Error('Notion API key is required');
    }

    this.options = {
      apiVersion: '2022-06-28',
      timeout: 30000,
      retryAttempts: 3,
      retryDelay: 1000,
      enableLogging: false,
      ...options,
    };

    this.client = new Client({
      auth: this.options.apiKey,
      notionVersion: this.options.apiVersion,
      timeoutMs: this.options.timeout,
    });
  }

  /**
   * Test the connection to Notion API
   */
  public async testConnection(): Promise<NotionResponse<{ user: any; workspace: any }>> {
    try {
      const [userResponse, workspaceResponse] = await Promise.all([
        this.client.users.me({}),
        this.client.search({
          filter: { property: 'object', value: 'page' },
          page_size: 1,
        }),
      ]);

      return {
        success: true,
        data: {
          user: userResponse,
          workspace: workspaceResponse,
        },
      };
    } catch (error) {
      return this.handleError('test_connection', error);
    }
  }

  /**
   * Get a page by ID
   */
  public async getPage(pageId: string): Promise<NotionResponse<NotionPage>> {
    return this.withRetry('get_page', async () => {
      const response = await this.client.pages.retrieve({ page_id: pageId });
      const notionPage = NotionPage.fromNotionResponse(response);
      return { success: true, data: notionPage };
    });
  }

  /**
   * Create a new page
   */
  public async createPage(request: PageCreateRequest): Promise<NotionResponse<NotionPage>> {
    return this.withRetry('create_page', async () => {
      const createRequest: any = {
        parent: request.parent.type === 'database_id' 
          ? { database_id: request.parent.database_id! }
          : { page_id: request.parent.page_id! },
        properties: request.properties || {},
      };
      
      if (request.children && request.children.length > 0) {
        createRequest.children = request.children;
      }
      if (request.icon) {
        createRequest.icon = request.icon;
      }
      if (request.cover) {
        createRequest.cover = request.cover;
      }
      
      const response = await this.client.pages.create(createRequest);
      
      const notionPage = NotionPage.fromNotionResponse(response);
      return { success: true, data: notionPage };
    });
  }

  /**
   * Update a page
   */
  public async updatePage(request: PageUpdateRequest): Promise<NotionResponse<NotionPage>> {
    return this.withRetry('update_page', async () => {
      const response = await this.client.pages.update({
        page_id: request.pageId,
        properties: request.properties,
        archived: request.archived,
      });
      
      const notionPage = NotionPage.fromNotionResponse(response);
      return { success: true, data: notionPage };
    });
  }

  /**
   * Get all blocks from a page
   */
  public async getPageBlocks(pageId: string): Promise<NotionResponse<NotionBlock[]>> {
    return this.withRetry('get_page_blocks', async () => {
      const blocks: NotionBlock[] = [];
      let cursor: string | undefined;
      
      do {
        const response = await this.client.blocks.children.list({
          block_id: pageId,
          start_cursor: cursor,
          page_size: 100,
        });
        
        const pageBlocks = response.results.map((block: any) => 
          NotionBlock.fromNotionResponse(block)
        );
        
        blocks.push(...pageBlocks);
        cursor = response.next_cursor || undefined;
      } while (cursor);

      return { success: true, data: blocks };
    });
  }

  /**
   * Append blocks to a page
   */
  public async appendBlocks(request: BlockCreateRequest): Promise<NotionResponse<NotionBlock[]>> {
    return this.withRetry('append_blocks', async () => {
      const response = await this.client.blocks.children.append({
        block_id: request.pageId,
        children: request.blocks,
        after: request.after,
      });
      
      const blocks = response.results.map((block: any) => 
        NotionBlock.fromNotionResponse(block)
      );
      
      return { success: true, data: blocks };
    });
  }

  /**
   * Update a specific block
   */
  public async updateBlock(request: BlockUpdateRequest): Promise<NotionResponse<NotionBlock>> {
    return this.withRetry('update_block', async () => {
      const response = await this.client.blocks.update({
        block_id: request.blockId,
        ...request.content,
        archived: request.archived,
      });
      
      const block = NotionBlock.fromNotionResponse(response);
      return { success: true, data: block };
    });
  }

  /**
   * Delete a block
   */
  public async deleteBlock(blockId: string): Promise<NotionResponse<void>> {
    return this.withRetry('delete_block', async () => {
      await this.client.blocks.update({
        block_id: blockId,
        archived: true,
      });
      
      return { success: true };
    });
  }

  /**
   * Replace all blocks in a page
   */
  public async replacePageBlocks(pageId: string, newBlocks: any[]): Promise<NotionResponse<NotionBlock[]>> {
    return this.withRetry('replace_page_blocks', async () => {
      // First, get all existing blocks
      const existingBlocksResponse = await this.getPageBlocks(pageId);
      if (!existingBlocksResponse.success || !existingBlocksResponse.data) {
        throw new Error('Failed to get existing blocks');
      }

      // Delete existing blocks (archive them)
      for (const block of existingBlocksResponse.data) {
        await this.deleteBlock(block.id);
      }

      // Add new blocks
      if (newBlocks.length > 0) {
        const appendResponse = await this.appendBlocks({
          pageId,
          blocks: newBlocks,
        });
        
        if (!appendResponse.success) {
          throw new Error('Failed to append new blocks');
        }
        
        return appendResponse;
      }

      return { success: true, data: [] };
    });
  }

  /**
   * Search for pages
   */
  public async searchPages(request: PageSearchRequest = {}): Promise<NotionResponse<NotionPage[]>> {
    return this.withRetry('search_pages', async () => {
      const searchRequest: any = {
        filter: {
          property: 'object',
          value: 'page',
        },
        page_size: request.pageSize || 100,
      };

      if (request.query) {
        searchRequest.query = request.query;
      }

      if (request.startCursor) {
        searchRequest.start_cursor = request.startCursor;
      }

      if (request.sort) {
        searchRequest.sort = request.sort;
      }

      const response = await this.client.search(searchRequest);
      
      const pages = response.results
        .filter((result: any) => result.object === 'page')
        .map((page: any) => NotionPage.fromNotionResponse(page));

      return { success: true, data: pages };
    });
  }

  /**
   * Get database schema
   */
  public async getDatabaseSchema(databaseId: string): Promise<NotionResponse<any>> {
    return this.withRetry('get_database_schema', async () => {
      const response = await this.client.databases.retrieve({ database_id: databaseId });
      return { success: true, data: response };
    });
  }

  /**
   * Query database
   */
  public async queryDatabase(
    databaseId: string,
    query: {
      filter?: any;
      sorts?: any[];
      startCursor?: string;
      pageSize?: number;
    } = {}
  ): Promise<NotionResponse<NotionPage[]>> {
    return this.withRetry('query_database', async () => {
      const response = await (this.client.databases as any).query({
        database_id: databaseId,
        filter: query.filter,
        sorts: query.sorts,
        start_cursor: query.startCursor,
        page_size: query.pageSize || 100,
      });
      
      const pages = response.results.map((page: any) => 
        NotionPage.fromNotionResponse(page)
      );

      return { success: true, data: pages };
    });
  }

  /**
   * Batch operations with rate limiting
   */
  public async batchOperation<T>(
    operations: Array<() => Promise<T>>,
    options: {
      batchSize?: number;
      delayBetweenBatches?: number;
      continueOnError?: boolean;
    } = {}
  ): Promise<Array<NotionResponse<T>>> {
    const {
      batchSize = 5,
      delayBetweenBatches = 1000,
      continueOnError = false,
    } = options;

    const results: Array<NotionResponse<T>> = [];
    
    for (let i = 0; i < operations.length; i += batchSize) {
      const batch = operations.slice(i, i + batchSize);
      
      const batchPromises = batch.map(async (operation) => {
        try {
          const data = await operation();
          return { success: true, data } as NotionResponse<T>;
        } catch (error) {
          const errorResponse = this.handleError('batch_operation', error);
          if (!continueOnError) {
            throw error;
          }
          return errorResponse;
        }
      });

      const batchResults = await Promise.allSettled(batchPromises);
      
      for (const result of batchResults) {
        if (result.status === 'fulfilled') {
          results.push(result.value);
        } else {
          results.push({
            success: false,
            error: result.reason?.message || 'Unknown error',
          });
          
          if (!continueOnError) {
            throw result.reason;
          }
        }
      }

      // Delay between batches to respect rate limits
      if (i + batchSize < operations.length) {
        await this.delay(delayBetweenBatches);
      }
    }

    return results;
  }

  /**
   * Check if a page exists and is accessible
   */
  public async pageExists(pageId: string): Promise<boolean> {
    try {
      const response = await this.getPage(pageId);
      return response.success;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get rate limit status
   */
  public getRateLimitStatus(): { isLimited: boolean; resetTime?: number } {
    const now = Date.now();
    const resetTime = this.rateLimitCache.get('reset_time');
    
    return {
      isLimited: resetTime ? now < resetTime : false,
      resetTime,
    };
  }

  private async withRetry<T>(
    operation: string,
    fn: () => Promise<NotionResponse<T>>
  ): Promise<NotionResponse<T>> {
    let lastError: any;
    
    for (let attempt = 0; attempt <= this.options.retryAttempts; attempt++) {
      try {
        const result = await fn();
        result.retryCount = attempt;
        return result;
      } catch (error: any) {
        lastError = error;
        
        // Handle rate limiting
        if (error.code === 'rate_limited') {
          const retryAfter = error.headers?.['retry-after'];
          const delay = retryAfter ? parseInt(retryAfter) * 1000 : this.options.retryDelay * Math.pow(2, attempt);
          
          this.rateLimitCache.set('reset_time', Date.now() + delay);
          
          if (attempt < this.options.retryAttempts) {
            await this.delay(delay);
            continue;
          }
        }
        
        // Handle other retryable errors
        if (this.isRetryableError(error) && attempt < this.options.retryAttempts) {
          const delay = this.options.retryDelay * Math.pow(2, attempt);
          await this.delay(delay);
          continue;
        }
        
        // Non-retryable error or max attempts reached
        break;
      }
    }

    return this.handleError(operation, lastError);
  }

  private handleError(operation: string, error: any): NotionResponse<never> {
    const errorMessage = error?.message || 'Unknown error';
    const errorCode = error?.code;
    
    if (this.options.enableLogging) {
      console.error(`Notion API error in ${operation}:`, errorMessage);
    }

    return {
      success: false,
      error: errorMessage,
      rateLimited: errorCode === 'rate_limited',
    };
  }

  private isRetryableError(error: any): boolean {
    const retryableCodes = [
      'rate_limited',
      'internal_server_error',
      'service_unavailable',
      'conflict_error',
    ];
    
    return retryableCodes.includes(error?.code) || 
           error?.status >= 500 ||
           error?.code === 'ECONNRESET' ||
           error?.code === 'ETIMEDOUT';
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Create a NotionClientService from API configuration
   */
  public static fromConfig(config: APIConfig): NotionClientService {
    const notionConfig = config.getNotionConfig();
    
    return new NotionClientService({
      apiKey: notionConfig.apiKey,
      apiVersion: notionConfig.apiVersion,
      timeout: notionConfig.timeout,
      retryAttempts: notionConfig.retryAttempts,
      retryDelay: notionConfig.retryDelay,
      enableLogging: notionConfig.requestLoggingEnabled,
    });
  }

  /**
   * Create NotionClientService from environment adapter
   */
  public static fromEnvironment(envAdapter: IEnvironmentAdapter): NotionClientService {
    const notionConfig = envAdapter.getNotionConfig();
    
    if (!notionConfig.apiKey) {
      throw new Error('NOTION_API_KEY environment variable is required');
    }
    
    return new NotionClientService({
      apiKey: notionConfig.apiKey,
      apiVersion: notionConfig.apiVersion || '2022-06-28',
      timeout: notionConfig.timeout || 30000,
      retryAttempts: notionConfig.retryAttempts || 3,
      retryDelay: notionConfig.retryDelay || 1000,
      enableLogging: notionConfig.requestLoggingEnabled || false,
    });
  }

  /**
   * Create a test client with mock responses
   */
  public static createTestClient(): NotionClientService {
    return new NotionClientService({
      apiKey: 'test_key',
      timeout: 5000,
      retryAttempts: 1,
      enableLogging: false,
    });
  }
}

export default NotionClientService;