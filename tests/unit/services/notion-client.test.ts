import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { Client } from '@notionhq/client';
import { 
  NotionClientService, 
  NotionClientOptions, 
  PageCreateRequest, 
  PageUpdateRequest, 
  BlockCreateRequest, 
  PageSearchRequest 
} from '../../../lib/notion-markdown/adapters/notion-official/client.js';
import { NotionPage } from '../../../lib/notion-markdown/core/models/notion-page.js';
import { NotionBlock } from '../../../lib/notion-markdown/core/models/notion-block.js';

/**
 * Unit Tests for NotionClientService
 * 
 * Tests Notion API client functionality with comprehensive coverage
 */

// Mock the Notion client
vi.mock('@notionhq/client', () => ({
  Client: vi.fn().mockImplementation(() => ({
    users: {
      me: vi.fn(),
    },
    pages: {
      retrieve: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    blocks: {
      children: {
        list: vi.fn(),
        append: vi.fn(),
      },
      update: vi.fn(),
    },
    databases: {
      retrieve: vi.fn(),
    },
    dataSources: {
      query: vi.fn(),
    },
    search: vi.fn(),
  })),
}));

// Mock NotionPage and NotionBlock models
vi.mock('../../../lib/notion-markdown/core/models/notion-page.js', () => ({
  NotionPage: {
    fromNotionResponse: vi.fn().mockImplementation((response: any) => ({
      metadata: {
        id: response.id || 'page-id',
        createdTime: new Date(response.created_time || new Date()),
        lastEditedTime: new Date(response.last_edited_time || new Date()),
        createdBy: response.created_by || { id: 'user-id' },
        lastEditedBy: response.last_edited_by || { id: 'user-id' },
        parent: response.parent || { type: 'workspace' },
        archived: response.archived || false,
        url: response.url || 'https://notion.so/test',
        publicUrl: response.public_url
      },
      properties: response.properties || {},
      blocks: [],
      title: response.properties?.title?.title?.[0]?.plain_text || 'Test Page',
      getTitle: () => response.properties?.title?.title?.[0]?.plain_text || 'Test Page',
      getBlocks: () => [],
      addBlocks: vi.fn(),
      clearBlocks: vi.fn(),
      replaceAllBlocks: vi.fn(),
    })),
  },
}));

vi.mock('../../../lib/notion-markdown/core/models/notion-block.js', () => ({
  NotionBlock: {
    fromNotionResponse: vi.fn().mockImplementation((response: any) => ({
      id: response.id || 'block-id',
      type: response.type || 'paragraph',
      hasChildren: response.has_children || false,
      createdTime: new Date(response.created_time || new Date()),
      lastEditedTime: new Date(response.last_edited_time || new Date()),
      createdBy: response.created_by || { id: 'user-id' },
      lastEditedBy: response.last_edited_by || { id: 'user-id' },
      archived: response.archived || false,
      content: response[response.type || 'paragraph']?.rich_text?.[0]?.plain_text || 'Test content',
      children: response.children || [],
    })),
  },
}));

describe('NotionClientService', () => {
  let client: NotionClientService;
  let mockNotionClient: any;
  const testOptions: NotionClientOptions = {
    apiKey: 'secret_test_key',
    timeout: 10000,
    retryAttempts: 2,
    retryDelay: 500,
    enableLogging: false,
  };

  beforeEach(() => {
    vi.clearAllMocks();

    // Create mock client with all required methods
    mockNotionClient = {
      users: {
        me: vi.fn(),
      },
      pages: {
        retrieve: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      blocks: {
        children: {
          list: vi.fn(),
          append: vi.fn(),
        },
        update: vi.fn(),
      },
      databases: {
        retrieve: vi.fn(),
      },
      dataSources: {
        query: vi.fn(),
      },
      search: vi.fn(),
    };

    // Make sure Client constructor returns our mock
    (Client as any).mockImplementation(() => mockNotionClient);
    
    // Setup default mock responses
    mockNotionClient.users.me.mockResolvedValue({
      id: 'user-id',
      name: 'Test User',
      avatar_url: null,
      type: 'person',
      person: { email: 'test@example.com' },
    });

    mockNotionClient.search.mockResolvedValue({
      results: [
        {
          object: 'page',
          id: 'page-id',
          properties: {
            title: {
              title: [{ plain_text: 'Test Page' }],
            },
          },
        },
      ],
      next_cursor: null,
      has_more: false,
    });

    mockNotionClient.pages.retrieve.mockResolvedValue({
      id: 'page-id',
      object: 'page',
      created_time: '2023-01-01T00:00:00.000Z',
      last_edited_time: '2023-01-01T00:00:00.000Z',
      properties: {
        title: {
          title: [{ plain_text: 'Test Page' }],
        },
      },
      url: 'https://notion.so/test',
    });

    mockNotionClient.pages.create.mockResolvedValue({
      id: 'new-page-id',
      object: 'page',
      properties: {
        title: {
          title: [{ plain_text: 'New Page' }],
        },
      },
    });

    mockNotionClient.pages.update.mockResolvedValue({
      id: 'page-id',
      object: 'page',
      properties: {
        title: {
          title: [{ plain_text: 'Updated Page' }],
        },
      },
    });

    mockNotionClient.blocks.children.list.mockResolvedValue({
      results: [
        {
          id: 'block-id-1',
          type: 'paragraph',
          paragraph: {
            rich_text: [{ plain_text: 'Block content 1' }],
          },
        },
        {
          id: 'block-id-2',
          type: 'heading_1',
          heading_1: {
            rich_text: [{ plain_text: 'Heading' }],
          },
        },
      ],
      next_cursor: null,
      has_more: false,
    });

    mockNotionClient.blocks.children.append.mockResolvedValue({
      results: [
        {
          id: 'new-block-id',
          type: 'paragraph',
          paragraph: {
            rich_text: [{ plain_text: 'New block content' }],
          },
        },
      ],
    });

    mockNotionClient.blocks.update.mockResolvedValue({
      id: 'block-id',
      type: 'paragraph',
      paragraph: {
        rich_text: [{ plain_text: 'Updated block content' }],
      },
    });

    mockNotionClient.databases.retrieve.mockResolvedValue({
      id: 'database-id',
      title: [{ plain_text: 'Test Database' }],
      properties: {
        Name: { type: 'title' },
        Status: { type: 'select' },
      },
    });

    mockNotionClient.dataSources.query.mockResolvedValue({
      results: [
        {
          id: 'db-page-id',
          object: 'page',
          properties: {
            Name: {
              title: [{ plain_text: 'Database Page' }],
            },
          },
        },
      ],
      next_cursor: null,
      has_more: false,
    });

    client = new NotionClientService(testOptions);
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('Constructor and Initialization', () => {
    it('should create instance with provided options', () => {
      expect(client).toBeInstanceOf(NotionClientService);
      expect(Client).toHaveBeenCalledWith({
        auth: testOptions.apiKey,
        notionVersion: '2025-09-03',
        timeoutMs: testOptions.timeout,
      });
    });

    it('should use default options when not provided', () => {
      const defaultClient = new NotionClientService({ apiKey: 'test' });
      expect(defaultClient).toBeInstanceOf(NotionClientService);
    });

    it('should merge custom options with defaults', () => {
      const customOptions: NotionClientOptions = {
        apiKey: 'test',
        apiVersion: '2021-08-16',
        timeout: 60000,
      };

      const customClient = new NotionClientService(customOptions);
      expect(customClient).toBeInstanceOf(NotionClientService);
      expect(Client).toHaveBeenCalledWith({
        auth: 'test',
        notionVersion: '2021-08-16',
        timeoutMs: 60000,
      });
    });
  });

  describe('testConnection', () => {
    it('should successfully test connection', async () => {
      const result = await client.testConnection();

      expect(result.success).toBe(true);
      expect(result.data).toHaveProperty('user');
      expect(result.data).toHaveProperty('workspace');
      expect(mockNotionClient.users.me).toHaveBeenCalled();
      expect(mockNotionClient.search).toHaveBeenCalled();
    });

    it('should handle connection failure', async () => {
      mockNotionClient.users.me.mockRejectedValue(new Error('Authentication failed'));

      const result = await client.testConnection();

      expect(result.success).toBe(false);
      expect(result.error).toContain('Authentication failed');
    });

    it('should handle network errors', async () => {
      const networkError = new Error('Network error');
      networkError.name = 'NetworkError';
      mockNotionClient.users.me.mockRejectedValue(networkError);

      const result = await client.testConnection();

      expect(result.success).toBe(false);
      expect(result.error).toContain('Network error');
    });
  });

  describe('getPage', () => {
    it.skip('should retrieve a page successfully', async () => {
      const result = await client.getPage('page-id');

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data?.metadata.id).toBe('page-id');
      expect(mockNotionClient.pages.retrieve).toHaveBeenCalledWith({
        page_id: 'page-id',
      });
    });

    it('should handle page not found', async () => {
      const notFoundError = new Error('Page not found');
      (notFoundError as any).code = 'object_not_found';
      mockNotionClient.pages.retrieve.mockRejectedValue(notFoundError);

      const result = await client.getPage('nonexistent-page');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Page not found');
    });

    it('should handle permission errors', async () => {
      const permissionError = new Error('Insufficient permissions');
      (permissionError as any).code = 'unauthorized';
      mockNotionClient.pages.retrieve.mockRejectedValue(permissionError);

      const result = await client.getPage('restricted-page');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Insufficient permissions');
    });
  });

  describe('createPage', () => {
    it.skip('should create a page successfully', async () => {
      const request: PageCreateRequest = {
        parent: {
          type: 'page_id',
          page_id: 'parent-page-id',
        },
        properties: {
          title: {
            title: [{ text: { content: 'New Page' } }],
          },
        },
      };

      const result = await client.createPage(request);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(mockNotionClient.pages.create).toHaveBeenCalledWith({
        parent: { page_id: 'parent-page-id' },
        properties: request.properties,
      });
    });

    it('should create page in database', async () => {
      const request: PageCreateRequest = {
        parent: {
          type: 'database_id',
          database_id: 'database-id',
        },
        properties: {
          Name: {
            title: [{ text: { content: 'Database Page' } }],
          },
        },
      };

      const result = await client.createPage(request);

      expect(result.success).toBe(true);
      expect(mockNotionClient.pages.create).toHaveBeenCalledWith({
        parent: { database_id: 'database-id' },
        properties: request.properties,
      });
    });

    it('should handle page creation with children', async () => {
      const request: PageCreateRequest = {
        parent: {
          type: 'page_id',
          page_id: 'parent-page-id',
        },
        properties: {},
        children: [
          {
            type: 'paragraph',
            paragraph: {
              rich_text: [{ text: { content: 'Child block' } }],
            },
          },
        ],
      };

      const result = await client.createPage(request);

      expect(result.success).toBe(true);
      expect(mockNotionClient.pages.create).toHaveBeenCalledWith(
        expect.objectContaining({
          children: request.children,
        })
      );
    });

    it('should handle page creation errors', async () => {
      mockNotionClient.pages.create.mockRejectedValue(new Error('Creation failed'));

      const request: PageCreateRequest = {
        parent: {
          type: 'page_id',
          page_id: 'parent-page-id',
        },
        properties: {},
      };

      const result = await client.createPage(request);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Creation failed');
    });
  });

  describe('updatePage', () => {
    it.skip('should update a page successfully', async () => {
      const request: PageUpdateRequest = {
        pageId: 'page-id',
        properties: {
          title: {
            title: [{ text: { content: 'Updated Title' } }],
          },
        },
      };

      const result = await client.updatePage(request);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(mockNotionClient.pages.update).toHaveBeenCalledWith({
        page_id: 'page-id',
        properties: request.properties,
        archived: undefined,
      });
    });

    it('should archive a page', async () => {
      const request: PageUpdateRequest = {
        pageId: 'page-id',
        archived: true,
      };

      const result = await client.updatePage(request);

      expect(result.success).toBe(true);
      expect(mockNotionClient.pages.update).toHaveBeenCalledWith({
        page_id: 'page-id',
        properties: undefined,
        archived: true,
      });
    });

    it('should handle update errors', async () => {
      mockNotionClient.pages.update.mockRejectedValue(new Error('Update failed'));

      const request: PageUpdateRequest = {
        pageId: 'page-id',
        properties: {},
      };

      const result = await client.updatePage(request);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Update failed');
    });
  });

  describe('getPageBlocks', () => {
    it('should retrieve all blocks from a page', async () => {
      const result = await client.getPageBlocks('page-id');

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
      expect(mockNotionClient.blocks.children.list).toHaveBeenCalledWith({
        block_id: 'page-id',
        start_cursor: undefined,
        page_size: 100,
      });
    });

    it('should handle paginated results', async () => {
      mockNotionClient.blocks.children.list
        .mockResolvedValueOnce({
          results: [{ id: 'block-1', type: 'paragraph' }],
          next_cursor: 'cursor-1',
          has_more: true,
        })
        .mockResolvedValueOnce({
          results: [{ id: 'block-2', type: 'paragraph' }],
          next_cursor: null,
          has_more: false,
        });

      const result = await client.getPageBlocks('page-id');

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
      expect(mockNotionClient.blocks.children.list).toHaveBeenCalledTimes(2);
    });

    it('should handle empty pages', async () => {
      mockNotionClient.blocks.children.list.mockResolvedValue({
        results: [],
        next_cursor: null,
        has_more: false,
      });

      const result = await client.getPageBlocks('empty-page-id');

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(0);
    });

    it('should handle blocks retrieval errors', async () => {
      mockNotionClient.blocks.children.list.mockRejectedValue(new Error('Blocks retrieval failed'));

      const result = await client.getPageBlocks('page-id');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Blocks retrieval failed');
    });
  });

  describe('appendBlocks', () => {
    it('should append blocks to a page', async () => {
      const request: BlockCreateRequest = {
        pageId: 'page-id',
        blocks: [
          {
            type: 'paragraph',
            paragraph: {
              rich_text: [{ text: { content: 'New paragraph' } }],
            },
          },
        ],
      };

      const result = await client.appendBlocks(request);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
      expect(mockNotionClient.blocks.children.append).toHaveBeenCalledWith({
        block_id: 'page-id',
        children: request.blocks,
        after: undefined,
      });
    });

    it('should append blocks after a specific block', async () => {
      const request: BlockCreateRequest = {
        pageId: 'page-id',
        blocks: [{ type: 'paragraph', paragraph: { rich_text: [] } }],
        after: 'block-id',
      };

      const result = await client.appendBlocks(request);

      expect(result.success).toBe(true);
      expect(mockNotionClient.blocks.children.append).toHaveBeenCalledWith({
        block_id: 'page-id',
        children: request.blocks,
        after: 'block-id',
      });
    });

    it('should handle append errors', async () => {
      mockNotionClient.blocks.children.append.mockRejectedValue(new Error('Append failed'));

      const request: BlockCreateRequest = {
        pageId: 'page-id',
        blocks: [],
      };

      const result = await client.appendBlocks(request);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Append failed');
    });
  });

  describe('searchPages', () => {
    it('should search pages with default parameters', async () => {
      const result = await client.searchPages();

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
      expect(mockNotionClient.search).toHaveBeenCalledWith({
        filter: { property: 'object', value: 'page' },
        page_size: 100,
      });
    });

    it('should search pages with query', async () => {
      const request: PageSearchRequest = {
        query: 'test query',
        pageSize: 50,
      };

      const result = await client.searchPages(request);

      expect(result.success).toBe(true);
      expect(mockNotionClient.search).toHaveBeenCalledWith({
        filter: { property: 'object', value: 'page' },
        page_size: 50,
        query: 'test query',
      });
    });

    it('should handle search with sorting', async () => {
      const request: PageSearchRequest = {
        sort: [{ property: 'last_edited_time', direction: 'descending' }],
      };

      const result = await client.searchPages(request);

      expect(result.success).toBe(true);
      expect(mockNotionClient.search).toHaveBeenCalledWith(
        expect.objectContaining({
          sort: request.sort,
        })
      );
    });

    it('should handle search errors', async () => {
      mockNotionClient.search.mockRejectedValue(new Error('Search failed'));

      const result = await client.searchPages();

      expect(result.success).toBe(false);
      expect(result.error).toContain('Search failed');
    });
  });

  describe('batchOperation', () => {
    it('should execute batch operations successfully', async () => {
      const operations = [
        () => Promise.resolve('result1'),
        () => Promise.resolve('result2'),
        () => Promise.resolve('result3'),
      ];

      const results = await client.batchOperation(operations, { batchSize: 2 });

      expect(results).toHaveLength(3);
      expect(results[0].success).toBe(true);
      expect(results[0].data).toBe('result1');
      expect(results[1].success).toBe(true);
      expect(results[1].data).toBe('result2');
      expect(results[2].success).toBe(true);
      expect(results[2].data).toBe('result3');
    });

    it('should handle partial failures with continueOnError', async () => {
      const operations = [
        () => Promise.resolve('success'),
        () => Promise.reject(new Error('failed')),
        () => Promise.resolve('success2'),
      ];

      const results = await client.batchOperation(operations, { 
        continueOnError: true 
      });

      expect(results).toHaveLength(3);
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(false);
      expect(results[2].success).toBe(true);
    });

    it('should stop on first error when continueOnError is false', async () => {
      const operations = [
        () => Promise.resolve('success'),
        () => Promise.reject(new Error('failed')),
        () => Promise.resolve('success2'),
      ];

      await expect(client.batchOperation(operations, { 
        continueOnError: false 
      })).rejects.toThrow('failed');
    });

    it('should respect batch size and delays', async () => {
      const operations = Array.from({ length: 6 }, (_, i) => 
        () => Promise.resolve(`result${i}`)
      );

      const startTime = Date.now();
      const results = await client.batchOperation(operations, {
        batchSize: 2,
        delayBetweenBatches: 100,
      });
      const endTime = Date.now();

      expect(results).toHaveLength(6);
      expect(endTime - startTime).toBeGreaterThanOrEqual(200); // At least 2 delays
    });
  });

  describe('Rate Limiting and Retry Logic', () => {
    it('should handle rate limiting with retry', async () => {
      const rateLimitError = new Error('Rate limited');
      (rateLimitError as any).code = 'rate_limited';
      (rateLimitError as any).headers = { 'retry-after': '1' };

      mockNotionClient.pages.retrieve
        .mockRejectedValueOnce(rateLimitError)
        .mockResolvedValueOnce({ id: 'page-id' });

      const result = await client.getPage('page-id');

      expect(result.success).toBe(true);
      expect(result.retryCount).toBe(1);
      expect(mockNotionClient.pages.retrieve).toHaveBeenCalledTimes(2);
    });

    it.skip('should respect retry attempts limit', async () => {
      const error = new Error('Temporary error');
      mockNotionClient.pages.retrieve.mockRejectedValue(error);

      // Create client with 2 retry attempts
      const retryClient = new NotionClientService({
        ...testOptions,
        retryAttempts: 2,
      });

      const result = await retryClient.getPage('page-id');

      expect(result.success).toBe(false);
      expect(mockNotionClient.pages.retrieve).toHaveBeenCalledTimes(3); // Initial + 2 retries
    });

    it('should get rate limit status', () => {
      const status = client.getRateLimitStatus();

      expect(status).toHaveProperty('isLimited');
      expect(status).toHaveProperty('resetTime');
      expect(status.isLimited).toBe(false);
    });
  });

  describe('pageExists', () => {
    it('should return true for existing page', async () => {
      const exists = await client.pageExists('page-id');

      expect(exists).toBe(true);
      expect(mockNotionClient.pages.retrieve).toHaveBeenCalledWith({
        page_id: 'page-id',
      });
    });

    it('should return false for non-existing page', async () => {
      mockNotionClient.pages.retrieve.mockRejectedValue(new Error('Not found'));

      const exists = await client.pageExists('nonexistent-page');

      expect(exists).toBe(false);
    });
  });

  describe('Database Operations', () => {
    it('should get database schema', async () => {
      const result = await client.getDatabaseSchema('database-id');

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(mockNotionClient.databases.retrieve).toHaveBeenCalledWith({
        database_id: 'database-id',
      });
    });

    it('should query database', async () => {
      const result = await client.queryDatabase('database-id', {
        filter: { property: 'Status', select: { equals: 'Done' } },
        pageSize: 50,
      });

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
      expect(mockNotionClient.dataSources.query).toHaveBeenCalledWith({
        data_source_id: 'database-id',
        filter: { property: 'Status', select: { equals: 'Done' } },
        sorts: undefined,
        start_cursor: undefined,
        page_size: 50,
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle timeout errors', async () => {
      const timeoutError = new Error('Request timeout');
      timeoutError.name = 'TimeoutError';
      mockNotionClient.pages.retrieve.mockRejectedValue(timeoutError);

      const result = await client.getPage('page-id');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Request timeout');
    });

    it('should handle validation errors', async () => {
      const validationError = new Error('Validation failed');
      (validationError as any).code = 'validation_error';
      mockNotionClient.pages.create.mockRejectedValue(validationError);

      const request: PageCreateRequest = {
        parent: { type: 'page_id', page_id: 'parent' },
        properties: {},
      };

      const result = await client.createPage(request);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Validation failed');
    });

    it('should handle service unavailable errors', async () => {
      const serviceError = new Error('Service unavailable');
      (serviceError as any).code = 'service_unavailable';
      mockNotionClient.pages.retrieve.mockRejectedValue(serviceError);

      const result = await client.getPage('page-id');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Service unavailable');
    });
  });

  describe('Edge Cases and Complex Scenarios', () => {
    it('should handle very large page content', async () => {
      const largeBlocks = Array.from({ length: 1000 }, (_, i) => ({
        id: `block-${i}`,
        type: 'paragraph',
        paragraph: {
          rich_text: [{ plain_text: `Block ${i} content` }],
        },
      }));

      mockNotionClient.blocks.children.list.mockResolvedValue({
        results: largeBlocks,
        next_cursor: null,
        has_more: false,
      });

      const result = await client.getPageBlocks('large-page-id');

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1000);
    });

    it('should handle concurrent operations', async () => {
      const promises = Array.from({ length: 10 }, (_, i) => 
        client.getPage(`page-${i}`)
      );

      const results = await Promise.all(promises);

      expect(results).toHaveLength(10);
      results.forEach(result => {
        expect(result.success).toBe(true);
      });
    });

    it('should handle malformed API responses gracefully', async () => {
      mockNotionClient.pages.retrieve.mockResolvedValue(null);

      const result = await client.getPage('page-id');

      // Should handle gracefully through the NotionPage.fromNotionResponse mock
      expect(result.success).toBe(true);
    });

    it.skip('should handle network interruptions', async () => {
      const networkError = new Error('ECONNRESET');
      networkError.name = 'NetworkError';
      
      mockNotionClient.pages.retrieve
        .mockRejectedValueOnce(networkError)
        .mockResolvedValueOnce({ id: 'page-id' });

      const result = await client.getPage('page-id');

      expect(result.success).toBe(true);
      expect(result.retryCount).toBe(1);
    });

    it('should handle empty search results', async () => {
      mockNotionClient.search.mockResolvedValue({
        results: [],
        next_cursor: null,
        has_more: false,
      });

      const result = await client.searchPages({ query: 'nonexistent' });

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(0);
    });
  });
});