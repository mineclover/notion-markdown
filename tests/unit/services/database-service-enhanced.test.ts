/**
 * Enhanced DatabaseService Unit Tests
 *
 * Tests for new features based on reference patterns
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DatabaseService } from '../../../lib/notion-markdown/services/database/DatabaseService.js';
import { DatabaseSchema } from '../../../lib/notion-markdown/core/models/DatabaseSchema.js';
import { APIConfig } from '../../../lib/notion-markdown/core/models/api-config.js';

// Mock API config
const createMockConfig = () => {
  return APIConfig.createTestConfig({
    notion: {
      apiKey: 'test_api_key',
    },
    logging: {
      level: 'silent',
      enableConsoleLogging: false,
    },
  });
};

describe('DatabaseService Enhanced Features', () => {
  let databaseService: DatabaseService;
  let mockClient: any;

  beforeEach(() => {
    // Create mock client based on reference patterns
    mockClient = {
      databases: {
        retrieve: vi.fn(),
      },
      dataSources: {
        retrieve: vi.fn(),
        update: vi.fn(),
      },
      pages: {
        create: vi.fn(),
        update: vi.fn(),
      },
    };

    const config = createMockConfig();
    databaseService = new DatabaseService({
      apiKey: config.getNotionConfig().apiKey,
      timeout: config.getNotionConfig().timeout,
      enableLogging: false,
    });
    (databaseService as any).client = mockClient;
  });

  describe('Enhanced Schema Retrieval with DataSources', () => {
    it('should retrieve enhanced schema via dataSources when available', async () => {
      const mockDatabase = {
        id: 'test-db-id',
        title: [{ plain_text: 'Test Database' }],
        properties: {
          Name: { id: 'basic-title', type: 'title' },
        },
        data_sources: [{ id: 'datasource-123' }],
      };

      const mockDataSource = {
        properties: {
          Name: { id: 'enhanced-title', type: 'title', name: 'Name' },
          Status: { id: 'status-id', type: 'select', name: 'Status' },
          Relations: { id: 'relation-id', type: 'relation', name: 'Relations' },
        },
      };

      mockClient.databases.retrieve.mockResolvedValue(mockDatabase);
      mockClient.dataSources.retrieve.mockResolvedValue(mockDataSource);

      const result = await databaseService.getDatabaseSchema('test-db-id');

      expect(result.success).toBe(true);
      expect(mockClient.databases.retrieve).toHaveBeenCalledWith({
        database_id: 'test-db-id',
      });
      expect(mockClient.dataSources.retrieve).toHaveBeenCalledWith({
        data_source_id: 'datasource-123',
      });

      const schema = result.data as DatabaseSchema;
      const properties = schema.getProperties();
      expect(properties).toHaveLength(3);
      expect(properties.some(p => p.name === 'Status')).toBe(true);
      expect(properties.some(p => p.name === 'Relations')).toBe(true);
    });

    it('should fallback to basic properties if dataSources fails', async () => {
      const mockDatabase = {
        id: 'test-db-id',
        title: [{ plain_text: 'Test Database' }],
        properties: {
          Name: { id: 'basic-title', type: 'title' },
        },
        data_sources: [{ id: 'datasource-123' }],
      };

      mockClient.databases.retrieve.mockResolvedValue(mockDatabase);
      mockClient.dataSources.retrieve.mockRejectedValue(new Error('DataSource not found'));

      const result = await databaseService.getDatabaseSchema('test-db-id');

      expect(result.success).toBe(true);
      expect(mockClient.dataSources.retrieve).toHaveBeenCalled();

      const schema = result.data as DatabaseSchema;
      const properties = schema.getProperties();
      expect(properties).toHaveLength(1);
      expect(properties[0].name).toBe('Name');
    });
  });

  describe('Database Property Updates', () => {
    it('should update database properties via dataSources', async () => {
      const mockDatabase = {
        id: 'test-db-id',
        data_sources: [{ id: 'datasource-123' }],
      };

      const updateProperties = {
        'New Field': {
          type: 'rich_text',
          rich_text: {},
        },
      };

      mockClient.databases.retrieve.mockResolvedValue(mockDatabase);
      mockClient.dataSources.update.mockResolvedValue({ properties: updateProperties });

      // Mock getDatabaseSchema to return success
      (databaseService as any).getDatabaseSchema = vi.fn().mockResolvedValue({
        success: true,
        data: new DatabaseSchema('test-db-id', 'Test Database', '', []),
      });

      const result = await databaseService.updateDatabaseProperties('test-db-id', updateProperties);

      expect(result.success).toBe(true);
      expect(mockClient.dataSources.update).toHaveBeenCalledWith({
        data_source_id: 'datasource-123',
        properties: updateProperties,
      });
    });

    it('should handle databases without dataSources', async () => {
      const mockDatabase = {
        id: 'test-db-id',
        data_sources: [],
      };

      mockClient.databases.retrieve.mockResolvedValue(mockDatabase);

      // Mock getDatabaseSchema to return success
      (databaseService as any).getDatabaseSchema = vi.fn().mockResolvedValue({
        success: true,
        data: new DatabaseSchema('test-db-id', 'Test Database', '', []),
      });

      const result = await databaseService.updateDatabaseProperties('test-db-id', {});

      expect(result.success).toBe(false);
      expect(result.error).toContain('No dataSources found');
    });
  });

  describe('Relation Property Creation', () => {
    it('should create relation properties with dual_property configuration', async () => {
      const expectedRelationProperty = {
        'Related Docs': {
          relation: {
            data_source_id: 'target-datasource-id',
            type: 'dual_property',
            dual_property: {
              synced_property_name: 'mentioned_in',
            },
          },
        },
      };

      // Mock updateDatabaseProperties to verify correct parameters
      (databaseService as any).updateDatabaseProperties = vi.fn().mockResolvedValue({
        success: true,
        data: expectedRelationProperty,
      });

      const result = await databaseService.createRelationProperty(
        'test-db-id',
        'Related Docs',
        'target-datasource-id',
        'mentioned_in'
      );

      expect(result.success).toBe(true);
      expect((databaseService as any).updateDatabaseProperties).toHaveBeenCalledWith(
        'test-db-id',
        expectedRelationProperty
      );
    });

    it('should use default synced property name if not provided', async () => {
      (databaseService as any).updateDatabaseProperties = vi.fn().mockResolvedValue({
        success: true,
        data: {},
      });

      await databaseService.createRelationProperty(
        'test-db-id',
        'TestRelation',
        'target-datasource-id'
      );

      expect((databaseService as any).updateDatabaseProperties).toHaveBeenCalledWith(
        'test-db-id',
        expect.objectContaining({
          TestRelation: expect.objectContaining({
            relation: expect.objectContaining({
              dual_property: expect.objectContaining({
                synced_property_name: 'related_to_testrelation',
              }),
            }),
          }),
        })
      );
    });
  });

  describe('Page Relation Updates', () => {
    it('should update page relations with single page ID', async () => {
      const mockUpdateResponse = {
        id: 'page-id',
        properties: {
          Relations: {
            relation: [{ id: 'related-page-id' }],
          },
        },
      };

      mockClient.pages.update.mockResolvedValue(mockUpdateResponse);

      const result = await databaseService.updatePageRelations('page-id', {
        Relations: 'related-page-id',
      });

      expect(result.success).toBe(true);
      expect(mockClient.pages.update).toHaveBeenCalledWith({
        page_id: 'page-id',
        properties: {
          Relations: {
            relation: [{ id: 'related-page-id' }],
          },
        },
      });
    });

    it('should update page relations with multiple page IDs', async () => {
      const mockUpdateResponse = {
        id: 'page-id',
        properties: {
          Relations: {
            relation: [
              { id: 'page-1' },
              { id: 'page-2' },
            ],
          },
        },
      };

      mockClient.pages.update.mockResolvedValue(mockUpdateResponse);

      const result = await databaseService.updatePageRelations('page-id', {
        Relations: ['page-1', 'page-2'],
      });

      expect(result.success).toBe(true);
      expect(mockClient.pages.update).toHaveBeenCalledWith({
        page_id: 'page-id',
        properties: {
          Relations: {
            relation: [
              { id: 'page-1' },
              { id: 'page-2' },
            ],
          },
        },
      });
    });

    it('should handle relation update errors', async () => {
      mockClient.pages.update.mockRejectedValue(new Error('Update failed'));

      const result = await databaseService.updatePageRelations('page-id', {
        Relations: 'related-page-id',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('Failed to update page relations');
    });
  });

  describe('Relation Property Processing', () => {
    it('should process relation properties correctly', () => {
      const mockSchema = new DatabaseSchema(
        'test-db-id',
        'Test Database',
        '',
        [
          {
            id: 'relation-id',
            name: 'Relations',
            type: 'relation',
            config: {
              relation: {
                database_id: 'target-db',
                synced_property_name: 'backref',
              },
            },
          },
          {
            id: 'title-id',
            name: 'Title',
            type: 'title',
          },
        ]
      );

      const inputProperties = {
        Title: 'Test Page',
        Relations: ['page-1', 'page-2'],
      };

      const processedProperties = (databaseService as any).processRelationProperties(
        inputProperties,
        mockSchema
      );

      expect(processedProperties.Title).toBe('Test Page');
      expect(processedProperties.Relations).toEqual({
        relation: [
          { id: 'page-1' },
          { id: 'page-2' },
        ],
      });
    });

    it('should handle single relation values', () => {
      const mockSchema = new DatabaseSchema(
        'test-db-id',
        'Test Database',
        '',
        [
          {
            id: 'relation-id',
            name: 'Relations',
            type: 'relation',
          },
        ]
      );

      const inputProperties = {
        Relations: 'single-page-id',
      };

      const processedProperties = (databaseService as any).processRelationProperties(
        inputProperties,
        mockSchema
      );

      expect(processedProperties.Relations).toEqual({
        relation: [{ id: 'single-page-id' }],
      });
    });
  });
});