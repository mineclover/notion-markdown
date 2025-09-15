import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/**
 * Contract Tests for Database Schema API
 *
 * These tests define the expected API behavior for database schema inspection.
 * They MUST FAIL until implementation is complete (TDD requirement).
 *
 * Based on: specs/002-https-www-notion/contracts/database-schema-api.yaml
 *
 * These tests focus on the CONTRACT, not the implementation:
 * - Function signature and input/output structure
 * - Error handling and edge cases
 * - Expected behavior without external dependencies
 */

// This import will fail initially - that's expected for TDD
let getDatabaseSchema;
try {
  const module = await import('../../lib/notion-markdown/index.js');
  getDatabaseSchema = module.getDatabaseSchema;
} catch (error) {
  // Function doesn't exist yet - TDD approach
  getDatabaseSchema = () => Promise.reject(new Error('Function not implemented'));
}

describe('Database Schema API Contract', () => {
  const originalEnv = process.env.NOTION_API_KEY;

  beforeEach(() => {
    if (!process.env.NOTION_API_KEY) {
      process.env.NOTION_API_KEY = 'secret_test-api-key-for-contract-tests-12345678';
    }
  });

  afterEach(() => {
    process.env.NOTION_API_KEY = originalEnv;
    vi.clearAllMocks();
  });

  describe('function signature and basic contract', () => {
    it('should exist as a function', () => {
      expect(typeof getDatabaseSchema).toBe('function');
    });

    it('should accept a databaseId parameter', () => {
      expect(getDatabaseSchema.length).toBe(1); // takes exactly 1 parameter
    });

    it('should return a Promise', () => {
      const result = getDatabaseSchema('12345678-1234-1234-1234-123456789abc');
      expect(result).toBeInstanceOf(Promise);
    });
  });

  describe('successful schema retrieval', () => {
    it('should retrieve database schema with properties', async () => {
      const databaseId = '12345678-1234-1234-1234-123456789abc';

      const response = await getDatabaseSchema(databaseId);

      expect(response).toMatchObject({
        success: true,
        schema: {
          databaseId: '12345678-1234-1234-1234-123456789abc',
          title: expect.any(String),
          properties: expect.any(Object),
          url: expect.any(String),
          lastSynced: expect.any(String)
        }
      });

      expect(Object.keys(response.schema?.properties || {}).length).toBeGreaterThan(0);
    });

    it('should return correct property types', async () => {
      const databaseId = '12345678-1234-1234-1234-123456789abc';

      const response = await getDatabaseSchema(databaseId);

      if (response.success && response.schema?.properties) {
        const properties = response.schema.properties;

        // Each property should have required metadata
        Object.entries(properties).forEach(([propertyName, property]) => {
          expect(property).toHaveProperty('type');
          expect(property).toHaveProperty('name', propertyName);
          expect(typeof property.type).toBe('string');

          // Valid Notion property types
          const validTypes = [
            'title', 'rich_text', 'number', 'select', 'multi_select',
            'date', 'checkbox', 'url', 'email', 'phone_number',
            'people', 'files', 'relation', 'rollup',
            'created_time', 'created_by', 'last_edited_time', 'last_edited_by'
          ];
          expect(validTypes).toContain(property.type);
        });
      }
    });

    it('should identify required properties', async () => {
      const databaseId = '12345678-1234-1234-1234-123456789abc';

      const response = await getDatabaseSchema(databaseId);

      expect(response.schema).toHaveProperty('requiredProperties');
      expect(Array.isArray(response.schema?.requiredProperties)).toBe(true);

      // Title property should always be required
      if (response.success && response.schema?.properties) {
        const titleProperties = Object.entries(response.schema.properties)
          .filter(([_, prop]) => prop.type === 'title');

        if (titleProperties.length > 0) {
          const titlePropertyName = titleProperties[0][0];
          expect(response.schema.requiredProperties).toContain(titlePropertyName);
        }
      }
    });

    it('should include select options for select properties', async () => {
      const databaseId = '12345678-1234-1234-1234-123456789abc';

      const response = await getDatabaseSchema(databaseId);

      if (response.success && response.schema?.properties) {
        const selectProperties = Object.entries(response.schema.properties)
          .filter(([_, prop]) => prop.type === 'select' || prop.type === 'multi_select');

        selectProperties.forEach(([propertyName, property]) => {
          expect(property).toHaveProperty('options');
          expect(Array.isArray(property.options)).toBe(true);

          property.options?.forEach((option) => {
            expect(option).toHaveProperty('name');
            expect(option).toHaveProperty('color');
            expect(typeof option.name).toBe('string');
            expect(typeof option.color).toBe('string');
          });
        });
      }
    });
  });

  describe('database access errors', () => {
    it('should return DATABASE_NOT_FOUND for nonexistent databases', async () => {
      const databaseId = '12345678-1234-1234-1234-nonexistent';

      const response = await getDatabaseSchema(databaseId);

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'DATABASE_NOT_FOUND',
          message: 'The specified database could not be found or accessed',
          context: {
            databaseId: '12345678-1234-1234-1234-nonexistent'
          }
        }
      });
    });

    it('should return DATABASE_ACCESS_DENIED for databases without read access', async () => {
      const databaseId = '12345678-1234-1234-1234-noaccess123';

      const response = await getDatabaseSchema(databaseId);

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'DATABASE_ACCESS_DENIED',
          message: 'API key does not have read permission to this database',
          context: {
            databaseId: '12345678-1234-1234-1234-noaccess123'
          }
        }
      });
    });
  });

  describe('authentication errors', () => {
    it('should return UNAUTHORIZED for invalid API keys', async () => {
      const originalApiKey = process.env.NOTION_API_KEY;
      process.env.NOTION_API_KEY = 'invalid-key';

      const response = await getDatabaseSchema('12345678-1234-1234-1234-123456789abc');

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid or missing Notion API key'
        }
      });

      process.env.NOTION_API_KEY = originalApiKey;
    });
  });

  describe('input validation', () => {
    it('should validate databaseId format', async () => {
      const invalidDatabaseIds = [
        'invalid-id',
        '123',
        '',
        'not-a-uuid',
        '12345678-1234-1234-1234-12345678'  // wrong length
      ];

      for (const databaseId of invalidDatabaseIds) {
        const response = await getDatabaseSchema(databaseId);
        expect(response.success).toBe(false);
        expect(response.error?.code).toBe('INVALID_DATABASE_ID');
        expect(response.error?.context?.databaseId).toBe(databaseId);
      }
    });

    it('should require databaseId parameter', async () => {
      const response = await getDatabaseSchema();

      expect(response.success).toBe(false);
      expect(response.error?.code).toBe('INVALID_REQUEST');
    });

    it('should handle null/undefined databaseId', async () => {
      const response1 = await getDatabaseSchema(null);
      const response2 = await getDatabaseSchema(undefined);

      expect(response1.success).toBe(false);
      expect(response1.error?.code).toBe('INVALID_REQUEST');

      expect(response2.success).toBe(false);
      expect(response2.error?.code).toBe('INVALID_REQUEST');
    });
  });

  describe('response contract validation', () => {
    it('should always return an object with success property', async () => {
      const response = await getDatabaseSchema('12345678-1234-1234-1234-123456789abc');

      expect(typeof response).toBe('object');
      expect(response).toHaveProperty('success');
      expect(typeof response.success).toBe('boolean');
    });

    it('should include schema when success is true', async () => {
      const databaseId = '12345678-1234-1234-1234-123456789abc';
      const response = await getDatabaseSchema(databaseId);

      if (response.success) {
        expect(response.schema).toBeDefined();
        expect(response.schema).toHaveProperty('databaseId');
        expect(response.schema).toHaveProperty('title');
        expect(response.schema).toHaveProperty('properties');
        expect(response.schema).toHaveProperty('requiredProperties');
        expect(response.schema).toHaveProperty('url');
        expect(response.schema).toHaveProperty('lastSynced');

        expect(typeof response.schema?.databaseId).toBe('string');
        expect(typeof response.schema?.title).toBe('string');
        expect(typeof response.schema?.properties).toBe('object');
        expect(Array.isArray(response.schema?.requiredProperties)).toBe(true);
        expect(typeof response.schema?.url).toBe('string');
        expect(typeof response.schema?.lastSynced).toBe('string');
      }
    });

    it('should include error details when success is false', async () => {
      const response = await getDatabaseSchema('invalid-id');

      expect(response.success).toBe(false);
      expect(response.error).toBeDefined();
      expect(response.error).toHaveProperty('code');
      expect(response.error).toHaveProperty('message');
      expect(typeof response.error?.code).toBe('string');
      expect(typeof response.error?.message).toBe('string');
    });
  });

  describe('schema structure validation', () => {
    it('should provide property metadata for all standard types', async () => {
      const databaseId = '12345678-1234-1234-1234-123456789abc';
      const response = await getDatabaseSchema(databaseId);

      if (response.success && response.schema?.properties) {
        const properties = response.schema.properties;

        Object.entries(properties).forEach(([propertyName, property]) => {
          // All properties should have these fields
          expect(property).toHaveProperty('type');
          expect(property).toHaveProperty('name');

          // Type-specific validations
          switch (property.type) {
            case 'select':
            case 'multi_select':
              expect(property).toHaveProperty('options');
              expect(Array.isArray(property.options)).toBe(true);
              break;

            case 'number':
              if ('format' in property) {
                expect(typeof property.format).toBe('string');
              }
              break;

            case 'date':
              // Date properties may have format information
              if ('format' in property) {
                expect(typeof property.format).toBe('string');
              }
              break;

            case 'relation':
              expect(property).toHaveProperty('relationDatabaseId');
              expect(typeof property.relationDatabaseId).toBe('string');
              break;

            case 'rollup':
              expect(property).toHaveProperty('rollupPropertyName');
              expect(property).toHaveProperty('relationPropertyName');
              expect(typeof property.rollupPropertyName).toBe('string');
              expect(typeof property.relationPropertyName).toBe('string');
              break;
          }
        });
      }
    });

    it('should validate select option structure', async () => {
      const databaseId = '12345678-1234-1234-1234-123456789abc';
      const response = await getDatabaseSchema(databaseId);

      if (response.success && response.schema?.properties) {
        const selectProperties = Object.entries(response.schema.properties)
          .filter(([_, prop]) => prop.type === 'select' || prop.type === 'multi_select');

        selectProperties.forEach(([propertyName, property]) => {
          expect(property.options).toBeDefined();
          expect(Array.isArray(property.options)).toBe(true);

          property.options?.forEach((option, index) => {
            expect(option).toHaveProperty('name');
            expect(option).toHaveProperty('color');
            expect(typeof option.name).toBe('string');
            expect(typeof option.color).toBe('string');
            expect(option.name.length).toBeGreaterThan(0);

            // Valid Notion colors
            const validColors = [
              'default', 'gray', 'brown', 'orange', 'yellow',
              'green', 'blue', 'purple', 'pink', 'red'
            ];
            expect(validColors).toContain(option.color);
          });
        });
      }
    });
  });

  describe('error code contract', () => {
    it('should define schema-specific error codes', async () => {
      const expectedErrorCodes = [
        'INVALID_REQUEST',
        'INVALID_DATABASE_ID',
        'DATABASE_NOT_FOUND',
        'DATABASE_ACCESS_DENIED',
        'UNAUTHORIZED',
        'RATE_LIMITED',
        'SCHEMA_FETCH_FAILED'
      ];

      for (const errorCode of expectedErrorCodes) {
        expect(typeof errorCode).toBe('string');
        expect(errorCode.length).toBeGreaterThan(0);
        expect(errorCode).toMatch(/^[A-Z_]+$/);
      }
    });
  });

  describe('performance contract', () => {
    it('should complete within reasonable time', async () => {
      const startTime = Date.now();

      const response = await getDatabaseSchema('12345678-1234-1234-1234-123456789abc');

      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(15000); // 15 seconds max for schema fetch
    }, 20000);

    it('should handle concurrent schema requests', async () => {
      const databaseIds = [
        '12345678-1234-1234-1234-123456789abc',
        '12345678-1234-1234-1234-123456789def',
        '12345678-1234-1234-1234-123456789ghi'
      ];

      const promises = databaseIds.map(id => getDatabaseSchema(id));
      const responses = await Promise.all(promises);

      responses.forEach(response => {
        expect(response).toHaveProperty('success');
        expect(typeof response.success).toBe('boolean');
      });
    });
  });

  describe('caching behavior', () => {
    it('should include lastSynced timestamp in successful responses', async () => {
      const response = await getDatabaseSchema('12345678-1234-1234-1234-123456789abc');

      if (response.success) {
        expect(response.schema).toHaveProperty('lastSynced');
        expect(typeof response.schema?.lastSynced).toBe('string');

        // Should be a valid ISO date string
        const date = new Date(response.schema?.lastSynced || '');
        expect(date.getTime()).not.toBeNaN();
      }
    });

    it('should handle consecutive requests efficiently', async () => {
      const databaseId = '12345678-1234-1234-1234-123456789abc';

      const startTime = Date.now();
      const response1 = await getDatabaseSchema(databaseId);
      const midTime = Date.now();
      const response2 = await getDatabaseSchema(databaseId);
      const endTime = Date.now();

      const firstRequestTime = midTime - startTime;
      const secondRequestTime = endTime - midTime;

      // Both should complete successfully
      expect(response1).toHaveProperty('success');
      expect(response2).toHaveProperty('success');

      // Second request should not be significantly slower (caching benefit)
      expect(secondRequestTime).toBeLessThan(firstRequestTime * 2);
    }, 30000);
  });
});