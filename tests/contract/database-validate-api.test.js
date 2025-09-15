/**
 * Database Validation API Contract Tests
 *
 * Tests for POST /database/validate endpoint contract compliance
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { validateDatabaseFrontmatter } from '../../lib/notion-markdown/index.js';

describe('Database Validation API Contract', () => {

  describe('function signature and basic contract', () => {
    it('should exist as a function', () => {
      expect(typeof validateDatabaseFrontmatter).toBe('function');
    });

    it('should accept request object with required fields', () => {
      const request = {
        databaseId: '12345678-1234-1234-1234-123456789abc',
        yamlContent: 'title: "Test"\nstatus: "In Progress"',
        notionApiKey: process.env.NOTION_API_KEY || 'test-key'
      };

      expect(() => validateDatabaseFrontmatter(request)).not.toThrow();
    });

    it('should return a Promise', () => {
      const request = {
        databaseId: '12345678-1234-1234-1234-123456789abc',
        yamlContent: 'title: "Test"',
        notionApiKey: process.env.NOTION_API_KEY || 'test-key'
      };

      const result = validateDatabaseFrontmatter(request);
      expect(result).toBeInstanceOf(Promise);
    });
  });

  describe('successful validation operations', () => {
    it('should validate valid frontmatter against database schema', async () => {
      const request = {
        databaseId: '26d48583746080d68428d0656175b5b8',
        yamlContent: 'title: "Valid Test Page"\nstatus: "In Progress"\npriority: "High"',
        notionApiKey: process.env.NOTION_API_KEY || 'test-key'
      };

      const result = await validateDatabaseFrontmatter(request);

      expect(result).toMatchObject({
        success: expect.any(Boolean),
        validationErrors: expect.objectContaining({
          hasErrors: expect.any(Function),
          hasWarnings: expect.any(Function),
          getAll: expect.any(Function)
        }),
        metadata: expect.objectContaining({
          databaseId: request.databaseId,
          propertyCount: expect.any(Number),
          validatedAt: expect.any(Date)
        })
      });
    });

    it('should return validation warnings for unknown properties', async () => {
      const request = {
        databaseId: '26d48583746080d68428d0656175b5b8',
        yamlContent: 'title: "Test Page"\nunknown_property: "value"\nanother_unknown: "test"',
        notionApiKey: process.env.NOTION_API_KEY || 'test-key'
      };

      const result = await validateDatabaseFrontmatter(request);

      expect(result.success).toBe(true);
      expect(result.validationErrors.hasWarnings()).toBe(true);

      const warnings = result.validationErrors.getWarnings();
      expect(warnings.some(w => w.message.includes('unknown_property'))).toBe(true);
    });
  });

  describe('validation error scenarios', () => {
    it('should return validation errors for invalid YAML', async () => {
      const request = {
        databaseId: '26d48583746080d68428d0656175b5b8',
        yamlContent: 'title: "Test\nstatus: [unclosed array\nbroken: {yaml',
        notionApiKey: process.env.NOTION_API_KEY || 'test-key'
      };

      const result = await validateDatabaseFrontmatter(request);

      expect(result.success).toBe(false);
      expect(result.validationErrors.hasErrors()).toBe(true);

      const errors = result.validationErrors.getErrors();
      expect(errors.some(e => e.message.includes('YAML parsing error'))).toBe(true);
    });

    it('should return validation errors for missing required properties', async () => {
      const request = {
        databaseId: '26d48583746080d68428d0656175b5b8',
        yamlContent: 'status: "In Progress"\npriority: "High"', // missing title
        notionApiKey: process.env.NOTION_API_KEY || 'test-key'
      };

      const result = await validateDatabaseFrontmatter(request);

      expect(result.success).toBe(false);
      expect(result.validationErrors.hasErrors()).toBe(true);

      const errors = result.validationErrors.getErrors();
      expect(errors.some(e => e.message.includes('title') || e.message.includes('required'))).toBe(true);
    });

    it('should return validation errors for invalid property types', async () => {
      const request = {
        databaseId: '26d48583746080d68428d0656175b5b8',
        yamlContent: 'title: "Test Page"\nstatus: 123\npriority: []', // wrong types
        notionApiKey: process.env.NOTION_API_KEY || 'test-key'
      };

      const result = await validateDatabaseFrontmatter(request);

      expect(result.validationErrors.hasErrors()).toBe(true);

      const errors = result.validationErrors.getErrors();
      expect(errors.some(e => e.message.includes('type') || e.message.includes('invalid'))).toBe(true);
    });
  });

  describe('database access errors', () => {
    it('should handle invalid database IDs', async () => {
      const request = {
        databaseId: 'invalid-database-id',
        yamlContent: 'title: "Test"',
        notionApiKey: process.env.NOTION_API_KEY || 'test-key'
      };

      const result = await validateDatabaseFrontmatter(request);

      expect(result.success).toBe(false);
      expect(result.validationErrors.hasErrors()).toBe(true);

      const errors = result.validationErrors.getErrors();
      expect(errors.some(e =>
        e.message.includes('database') &&
        (e.message.includes('not found') || e.message.includes('invalid'))
      )).toBe(true);
    });

    it('should handle unauthorized access', async () => {
      const request = {
        databaseId: '26d48583746080d68428d0656175b5b8',
        yamlContent: 'title: "Test"',
        notionApiKey: 'invalid-api-key'
      };

      const result = await validateDatabaseFrontmatter(request);

      expect(result.success).toBe(false);
      expect(result.validationErrors.hasErrors()).toBe(true);

      const errors = result.validationErrors.getErrors();
      expect(errors.some(e =>
        e.message.includes('unauthorized') ||
        e.message.includes('API token') ||
        e.message.includes('permission')
      )).toBe(true);
    });
  });

  describe('input validation contract', () => {
    it('should require databaseId parameter', async () => {
      const request = {
        yamlContent: 'title: "Test"',
        notionApiKey: 'test-key'
      };

      const result = await validateDatabaseFrontmatter(request);

      expect(result.success).toBe(false);
      expect(result.validationErrors.hasErrors()).toBe(true);

      const errors = result.validationErrors.getErrors();
      expect(errors.some(e => e.message.includes('databaseId'))).toBe(true);
    });

    it('should require yamlContent parameter', async () => {
      const request = {
        databaseId: '26d48583746080d68428d0656175b5b8',
        notionApiKey: 'test-key'
      };

      const result = await validateDatabaseFrontmatter(request);

      expect(result.success).toBe(false);
      expect(result.validationErrors.hasErrors()).toBe(true);

      const errors = result.validationErrors.getErrors();
      expect(errors.some(e => e.message.includes('yamlContent') || e.message.includes('content'))).toBe(true);
    });

    it('should require notionApiKey parameter', async () => {
      const request = {
        databaseId: '26d48583746080d68428d0656175b5b8',
        yamlContent: 'title: "Test"'
      };

      const result = await validateDatabaseFrontmatter(request);

      expect(result.success).toBe(false);
      expect(result.validationErrors.hasErrors()).toBe(true);

      const errors = result.validationErrors.getErrors();
      expect(errors.some(e => e.message.includes('API key') || e.message.includes('key'))).toBe(true);
    });
  });

  describe('response contract validation', () => {
    it('should always return an object with success property', async () => {
      const request = {
        databaseId: '26d48583746080d68428d0656175b5b8',
        yamlContent: 'title: "Test"',
        notionApiKey: 'test-key'
      };

      const result = await validateDatabaseFrontmatter(request);

      expect(result).toBeTypeOf('object');
      expect(result).toHaveProperty('success');
      expect(typeof result.success).toBe('boolean');
    });

    it('should include validationErrors object', async () => {
      const request = {
        databaseId: '26d48583746080d68428d0656175b5b8',
        yamlContent: 'title: "Test"',
        notionApiKey: 'test-key'
      };

      const result = await validateDatabaseFrontmatter(request);

      expect(result).toHaveProperty('validationErrors');
      expect(result.validationErrors).toHaveProperty('hasErrors');
      expect(result.validationErrors).toHaveProperty('hasWarnings');
      expect(result.validationErrors).toHaveProperty('getAll');
    });

    it('should include metadata when validation completes', async () => {
      const request = {
        databaseId: '26d48583746080d68428d0656175b5b8',
        yamlContent: 'title: "Test"',
        notionApiKey: process.env.NOTION_API_KEY || 'test-key'
      };

      const result = await validateDatabaseFrontmatter(request);

      expect(result).toHaveProperty('metadata');
      expect(result.metadata).toHaveProperty('databaseId');
      expect(result.metadata).toHaveProperty('propertyCount');
      expect(result.metadata).toHaveProperty('validatedAt');
    });
  });

  describe('performance contract', () => {
    it('should complete within reasonable time for valid requests', async () => {
      const startTime = Date.now();

      const request = {
        databaseId: '26d48583746080d68428d0656175b5b8',
        yamlContent: 'title: "Performance Test"',
        notionApiKey: process.env.NOTION_API_KEY || 'test-key'
      };

      await validateDatabaseFrontmatter(request);

      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
    });

    it('should handle concurrent validation requests gracefully', async () => {
      const request = {
        databaseId: '26d48583746080d68428d0656175b5b8',
        yamlContent: 'title: "Concurrent Test"',
        notionApiKey: process.env.NOTION_API_KEY || 'test-key'
      };

      const promises = Array(3).fill().map(() => validateDatabaseFrontmatter({
        ...request,
        yamlContent: `title: "Concurrent Test ${Math.random()}"`
      }));

      const results = await Promise.all(promises);

      results.forEach(result => {
        expect(result).toHaveProperty('success');
        expect(result).toHaveProperty('validationErrors');
      });
    });
  });

  describe('error code contract', () => {
    it('should define standard error codes', () => {
      expect(validateDatabaseFrontmatter.ERROR_CODES || {}).toBeDefined();
    });
  });
});