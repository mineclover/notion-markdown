import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { Client } from '@notionhq/client';
import {
  DatabaseService,
  DatabaseUploadRequest,
  DatabaseUploadResult
} from '../../../lib/notion-markdown/services/database/DatabaseService.js';
import { DatabaseSchema } from '../../../lib/notion-markdown/core/models/DatabaseSchema.js';
import { FrontmatterProperties } from '../../../lib/notion-markdown/core/models/FrontmatterProperties.js';

/**
 * Unit Tests for DatabaseService
 *
 * Tests database upload functionality with comprehensive TDD coverage
 */

// Mock the Notion client
vi.mock('@notionhq/client', () => ({
  Client: vi.fn().mockImplementation(() => ({
    databases: {
      retrieve: vi.fn(),
    },
    pages: {
      create: vi.fn(),
    },
  })),
}));

// Mock DatabaseSchema
vi.mock('../../../lib/notion-markdown/core/models/DatabaseSchema.js', () => ({
  DatabaseSchema: {
    fromNotionResponse: vi.fn().mockImplementation((response: any) => ({
      id: response.id || 'database-id',
      title: response.title || 'Test Database',
      getPropertyNames: vi.fn(() => ['Title', 'Status']),
      getProperties: vi.fn(() => [
        { name: 'Title', type: 'title', id: 'title-id' },
        { name: 'Status', type: 'select', id: 'status-id' }
      ]),
      getProperty: vi.fn((name: string) => ({
        name,
        type: name === 'Title' ? 'title' : 'select',
        id: `${name.toLowerCase()}-id`,
      })),
      validatePropertyValues: vi.fn(() => ({
        isValid: true,
        errors: [],
        warnings: [],
        missingProperties: [],
        extraProperties: [],
      })),
    })),
  },
}));

describe('DatabaseService', () => {
  let databaseService: DatabaseService;
  let mockClient: any;

  beforeEach(() => {
    mockClient = {
      databases: {
        retrieve: vi.fn(),
      },
      pages: {
        create: vi.fn(),
      },
    };

    // Mock the Client constructor to return our mock
    (Client as any).mockImplementation(() => mockClient);

    databaseService = new DatabaseService({
      apiKey: 'test-token',
      enableLogging: false,
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create instance with valid options', () => {
      const service = new DatabaseService({
        apiKey: 'test-token',
        enableLogging: true,
      });

      expect(service).toBeInstanceOf(DatabaseService);
    });

    it('should throw error with invalid options', () => {
      expect(() => new DatabaseService({
        apiKey: '',
      })).toThrow();
    });
  });

  describe('getDatabaseSchema', () => {
    it('should retrieve database schema successfully', async () => {
      const mockResponse = {
        id: 'database-123',
        title: [{ text: { content: 'Test Database' } }],
        properties: {
          'Title': { id: 'title-id', type: 'title' },
          'Status': { id: 'status-id', type: 'select' }
        },
      };

      mockClient.databases.retrieve.mockResolvedValue(mockResponse);

      const result = await databaseService.getDatabaseSchema('database-123');

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(mockClient.databases.retrieve).toHaveBeenCalledWith({
        database_id: 'database-123',
      });
    });

    it('should handle database retrieval errors', async () => {
      const error = new Error('Database not found');
      mockClient.databases.retrieve.mockRejectedValue(error);

      const result = await databaseService.getDatabaseSchema('invalid-id');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Database not found');
    });
  });

  describe('uploadToDatabase', () => {
    const validRequest: DatabaseUploadRequest = {
      databaseId: 'database-123',
      markdownContent: `---
title: "Test Page"
status: "In Progress"
---

# Content

This is test content.`,
      filename: 'test.md',
    };

    beforeEach(() => {
      // Mock successful database schema retrieval
      mockClient.databases.retrieve.mockResolvedValue({
        id: 'database-123',
        title: [{ text: { content: 'Test Database' } }],
        properties: {
          'Title': { id: 'title-id', type: 'title' },
          'Status': { id: 'status-id', type: 'select' }
        },
      });
    });

    it('should upload markdown to database successfully', async () => {
      mockClient.pages.create.mockResolvedValue({
        id: 'page-123',
        properties: {},
      });

      const result = await databaseService.uploadToDatabase(validRequest);

      expect(result.success).toBe(true);
      expect(result.page).toBeDefined();
      expect(result.metadata.databaseId).toBe('database-123');
      expect(result.metadata.filename).toBe('test.md');
    });

    it('should handle frontmatter parsing errors', async () => {
      const invalidRequest: DatabaseUploadRequest = {
        ...validRequest,
        markdownContent: `---
title: "Test Page
status: [invalid yaml
---

Content`,
      };

      const result = await databaseService.uploadToDatabase(invalidRequest);

      expect(result.success).toBe(false);
      expect(result.validationErrors.hasErrors()).toBe(true);
    });

    it('should handle property validation errors', async () => {
      // Mock schema validation to return errors
      vi.mocked(DatabaseSchema.fromNotionResponse).mockReturnValue({
        id: 'database-123',
        title: 'Test Database',
        getPropertyNames: vi.fn(() => ['title', 'status']),
        getProperty: vi.fn(() => ({ name: 'title', type: 'title', id: 'title-id' })),
        validatePropertyValues: vi.fn(() => ({
          isValid: false,
          errors: ['Invalid property value'],
          warnings: [],
          missingProperties: ['title'],
          extraProperties: [],
        })),
      } as any);

      const result = await databaseService.uploadToDatabase(validRequest);

      expect(result.success).toBe(false);
      expect(result.validationErrors.hasErrors()).toBe(true);
    });

    it('should support dry run mode', async () => {
      const dryRunRequest: DatabaseUploadRequest = {
        ...validRequest,
        dryRun: true,
      };

      const result = await databaseService.uploadToDatabase(dryRunRequest);

      expect(result.success).toBe(true);
      expect(result.dryRunPreview).toBeDefined();
      expect(mockClient.pages.create).not.toHaveBeenCalled();
    });

    it('should apply property mappings', async () => {
      const mappedRequest: DatabaseUploadRequest = {
        ...validRequest,
        propertyMappings: {
          'title': 'Title',
          'status': 'Status',
        },
      };

      mockClient.pages.create.mockResolvedValue({
        id: 'page-123',
        properties: {},
      });

      const result = await databaseService.uploadToDatabase(mappedRequest);

      expect(result.success).toBe(true);
    });
  });

  describe('validateFrontmatter', () => {
    it('should validate frontmatter against schema', async () => {
      const markdownContent = `---
title: "Test Page"
status: "In Progress"
---

Content`;

      mockClient.databases.retrieve.mockResolvedValue({
        id: 'database-123',
        title: [{ text: { content: 'Test Database' } }],
        properties: {
          'Title': { id: 'title-id', type: 'title' },
          'Status': { id: 'status-id', type: 'select' }
        },
      });

      const result = await databaseService.validateFrontmatter(
        'database-123',
        markdownContent,
        'test.md'
      );

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
    });

    it('should return validation errors for invalid frontmatter', async () => {
      const invalidMarkdown = `---
title: ""
unknown_property: "value"
---

Content`;

      // Mock schema validation to return errors
      vi.mocked(DatabaseSchema.fromNotionResponse).mockReturnValue({
        id: 'database-123',
        title: 'Test Database',
        getPropertyNames: vi.fn(() => ['title']),
        getProperty: vi.fn(() => ({ name: 'title', type: 'title', id: 'title-id' })),
        validatePropertyValues: vi.fn(() => ({
          isValid: false,
          errors: ['Title cannot be empty'],
          warnings: [],
          missingProperties: [],
          extraProperties: ['unknown_property'],
        })),
      } as any);

      const result = await databaseService.validateFrontmatter(
        'database-123',
        invalidMarkdown,
        'test.md'
      );

      expect(result.success).toBe(false);
      expect(result.data).toBeDefined();
    });
  });

  describe('inspectDatabase', () => {
    it('should return database inspection information', async () => {
      mockClient.databases.retrieve.mockResolvedValue({
        id: 'database-123',
        title: [{ text: { content: 'Test Database' } }],
        properties: {
          'Title': { id: 'title-id', type: 'title' },
          'Status': {
            id: 'status-id',
            type: 'select',
            select: {
              options: [
                { id: 'option-1', name: 'In Progress', color: 'yellow' },
                { id: 'option-2', name: 'Done', color: 'green' }
              ]
            }
          }
        },
      });

      const result = await databaseService.inspectDatabase('database-123');

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
    });
  });

  describe('error handling', () => {
    it('should handle API rate limits', async () => {
      const rateLimitError = new Error('Rate limit exceeded');
      (rateLimitError as any).status = 429;
      mockClient.databases.retrieve.mockRejectedValue(rateLimitError);

      const result = await databaseService.getDatabaseSchema('database-123');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Rate limit exceeded');
    });

    it('should handle network errors', async () => {
      const networkError = new Error('Network error');
      mockClient.databases.retrieve.mockRejectedValue(networkError);

      const result = await databaseService.getDatabaseSchema('database-123');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Network error');
    });

    it('should handle permission errors', async () => {
      const permissionError = new Error('Insufficient permissions');
      (permissionError as any).status = 403;
      mockClient.databases.retrieve.mockRejectedValue(permissionError);

      const result = await databaseService.getDatabaseSchema('database-123');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Insufficient permissions');
    });
  });

  describe('caching', () => {
    it('should cache database schemas', async () => {
      const mockResponse = {
        id: 'database-123',
        title: [{ text: { content: 'Test Database' } }],
        properties: {},
      };

      mockClient.databases.retrieve.mockResolvedValue(mockResponse);

      // First call
      await databaseService.getDatabaseSchema('database-123');

      // Second call should use cache
      await databaseService.getDatabaseSchema('database-123');

      // API should be called only once
      expect(mockClient.databases.retrieve).toHaveBeenCalledTimes(1);
    });
  });
});