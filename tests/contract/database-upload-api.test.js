import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/**
 * Contract Tests for Database Upload API
 *
 * These tests define the expected API behavior for database upload functionality.
 * They MUST FAIL until implementation is complete (TDD requirement).
 *
 * Based on: specs/002-https-www-notion/contracts/database-upload-api.yaml
 *
 * These tests focus on the CONTRACT, not the implementation:
 * - Function signature and input/output structure
 * - Error handling and edge cases
 * - Expected behavior without external dependencies
 */

// This import will fail initially - that's expected for TDD
let uploadToDatabase;
try {
  const module = await import('../../dist/lib/notion-markdown/index.js');
  uploadToDatabase = module.uploadToDatabase;
} catch (error) {
  // Function doesn't exist yet - TDD approach
  uploadToDatabase = () => Promise.reject(new Error('Function not implemented'));
}

describe('Database Upload API Contract', () => {
  const originalEnv = process.env.NOTION_API_KEY;

  beforeEach(() => {
    // Use existing API key from environment or set test key
    if (!process.env.NOTION_API_KEY) {
      process.env.NOTION_API_KEY = 'secret_test-api-key-for-contract-tests-12345678';
    }

    // Mock file system operations to avoid external dependencies
    vi.mock('fs', () => ({
      existsSync: vi.fn(),
      readFileSync: vi.fn(),
      statSync: vi.fn(),
    }));
  });

  afterEach(() => {
    // Restore original environment
    process.env.NOTION_API_KEY = originalEnv;
    vi.clearAllMocks();
  });

  describe('function signature and basic contract', () => {
    it('should exist as a function', () => {
      expect(typeof uploadToDatabase).toBe('function');
    });

    it('should accept a request object with required fields', () => {
      // This test ensures the function signature is correct
      // It will fail if the function doesn't exist or has wrong signature
      expect(uploadToDatabase.length).toBe(1); // uploadToDatabase function takes exactly 1 parameter
    });

    it('should return a Promise', () => {
      const request = {
        filePath: '/test/path.md',
        databaseId: '12345678-1234-1234-1234-123456789abc'
      };

      const result = uploadToDatabase(request);
      expect(result).toBeInstanceOf(Promise);
    });
  });

  describe('successful upload operations', () => {
    it('should upload a valid markdown file with frontmatter to a database', async () => {
      const request = {
        filePath: './tests/fixtures/valid-with-frontmatter.md',
        databaseId: '12345678-1234-1234-1234-123456789abc',
        options: {
          validateProperties: true,
          dryRun: false
        }
      };

      const response = await uploadToDatabase(request);

      expect(response).toMatchObject({
        success: true,
        result: {
          pageId: expect.any(String),
          databaseId: '12345678-1234-1234-1234-123456789abc',
          uploadedProperties: expect.any(Array),
          title: expect.any(String),
          url: expect.any(String),
          duration: expect.any(Number)
        }
      });
      expect(response.result?.uploadedProperties.length).toBeGreaterThan(0);
      expect(response.result?.duration).toBeGreaterThan(0);
    });

    it('should return correct metadata structure', async () => {
      const request = {
        filePath: './tests/fixtures/valid-with-frontmatter.md',
        databaseId: '12345678-1234-1234-1234-123456789abc'
      };

      const response = await uploadToDatabase(request);

      expect(response).toHaveProperty('success', true);
      expect(response).toHaveProperty('result');
      expect(response.result).toHaveProperty('pageId');
      expect(response.result).toHaveProperty('databaseId');
      expect(response.result).toHaveProperty('uploadedProperties');
      expect(response.result).toHaveProperty('title');
      expect(response.result).toHaveProperty('url');
      expect(response.result).toHaveProperty('duration');
    });

    it('should handle dry run mode', async () => {
      const request = {
        filePath: './tests/fixtures/valid-with-frontmatter.md',
        databaseId: '12345678-1234-1234-1234-123456789abc',
        options: {
          dryRun: true
        }
      };

      const response = await uploadToDatabase(request);

      expect(response).toMatchObject({
        success: true,
        result: {
          dryRun: true,
          databaseId: '12345678-1234-1234-1234-123456789abc',
          validatedProperties: expect.any(Array),
          estimatedBlocks: expect.any(Number),
          warnings: expect.any(Array)
        }
      });
      // Should NOT have pageId in dry run mode
      expect(response.result).not.toHaveProperty('pageId');
    });
  });

  describe('file validation errors (400)', () => {
    it('should return FILE_NOT_FOUND for nonexistent files', async () => {
      const request = {
        filePath: '/nonexistent/file.md',
        databaseId: '12345678-1234-1234-1234-123456789abc'
      };

      const response = await uploadToDatabase(request);

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'FILE_NOT_FOUND',
          message: 'The specified markdown file could not be found',
          context: {
            filePath: '/nonexistent/file.md'
          }
        }
      });
    });

    it('should return INVALID_DATABASE_ID for malformed database IDs', async () => {
      const request = {
        filePath: './tests/fixtures/valid-with-frontmatter.md',
        databaseId: 'invalid-id-format'
      };

      const response = await uploadToDatabase(request);

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'INVALID_DATABASE_ID',
          message: 'The provided Notion database ID is not valid',
          context: {
            databaseId: 'invalid-id-format'
          }
        }
      });
    });

    it('should return MISSING_FRONTMATTER for files without frontmatter', async () => {
      // Configure fs mock to simulate file without frontmatter
      const fs = await import('fs');
      vi.mocked(fs.existsSync).mockReturnValue(true);
      vi.mocked(fs.readFileSync).mockReturnValue('# Document Without Frontmatter\n\nThis markdown file has no YAML frontmatter.');

      const request = {
        filePath: './tests/fixtures/no-frontmatter.md',
        databaseId: '12345678-1234-1234-1234-123456789abc'
      };

      const response = await uploadToDatabase(request);

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'MISSING_FRONTMATTER',
          message: 'Markdown file must contain valid YAML frontmatter for database upload',
          context: {
            filePath: './tests/fixtures/no-frontmatter.md'
          }
        }
      });
    });

    it('should return PROPERTY_VALIDATION_FAILED for invalid property values', async () => {
      // Configure fs mock to simulate file with invalid frontmatter properties
      const fs = await import('fs');
      vi.mocked(fs.existsSync).mockReturnValue(true);
      vi.mocked(fs.readFileSync).mockReturnValue(`---
title: "Invalid Properties Test"
status: "InvalidStatus"  # Not in allowed select options
priority: 999           # Invalid number range
due_date: "not-a-date"  # Invalid date format
tags: "not-an-array"    # Should be array but is string
completed: "maybe"      # Should be boolean but is string
---

# Invalid Properties Test

This file contains frontmatter with invalid property values that should fail validation.`);

      const request = {
        filePath: './tests/fixtures/invalid-properties.md',
        databaseId: '12345678-1234-1234-1234-123456789abc'
      };

      const response = await uploadToDatabase(request);

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'PROPERTY_VALIDATION_FAILED',
          message: 'One or more frontmatter properties failed validation',
          context: {
            validationErrors: expect.any(Array)
          }
        }
      });
      expect(response.error?.context?.validationErrors.length).toBeGreaterThan(0);
    });
  });

  describe('database access errors (403)', () => {
    it('should return DATABASE_ACCESS_DENIED for databases without write access', async () => {
      const request = {
        filePath: './tests/fixtures/valid-with-frontmatter.md',
        databaseId: '12345678-1234-1234-1234-readonly123'
      };

      const response = await uploadToDatabase(request);

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'DATABASE_ACCESS_DENIED',
          message: 'API key does not have write permission to this database',
          context: {
            databaseId: '12345678-1234-1234-1234-readonly123'
          }
        }
      });
    });

    it('should return DATABASE_NOT_FOUND for nonexistent databases', async () => {
      const request = {
        filePath: './tests/fixtures/valid-with-frontmatter.md',
        databaseId: '12345678-1234-1234-1234-nonexistent'
      };

      const response = await uploadToDatabase(request);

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
  });

  describe('schema validation errors (422)', () => {
    it('should return SCHEMA_MISMATCH for unknown database properties', async () => {
      const request = {
        filePath: './tests/fixtures/invalid-properties.md',
        databaseId: '12345678-1234-1234-1234-123456789abc'
      };

      const response = await uploadToDatabase(request);

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'SCHEMA_MISMATCH',
          message: 'Frontmatter properties do not match database schema',
          context: {
            unknownProperties: expect.any(Array),
            databaseId: '12345678-1234-1234-1234-123456789abc'
          }
        }
      });
      expect(response.error?.context?.unknownProperties.length).toBeGreaterThan(0);
    });

    it('should return REQUIRED_PROPERTIES_MISSING for missing required fields', async () => {
      const request = {
        filePath: './tests/fixtures/no-frontmatter.md',
        databaseId: '12345678-1234-1234-1234-123456789abc'
      };

      const response = await uploadToDatabase(request);

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'REQUIRED_PROPERTIES_MISSING',
          message: 'Required database properties are missing from frontmatter',
          context: {
            missingProperties: expect.any(Array),
            databaseId: '12345678-1234-1234-1234-123456789abc'
          }
        }
      });
      expect(response.error?.context?.missingProperties.length).toBeGreaterThan(0);
    });

    it('should return PROPERTY_TYPE_MISMATCH for incompatible property types', async () => {
      const request = {
        filePath: './tests/fixtures/type-mismatch.md',
        databaseId: '12345678-1234-1234-1234-123456789abc'
      };

      const response = await uploadToDatabase(request);

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'PROPERTY_TYPE_MISMATCH',
          message: 'Property values do not match expected database types',
          context: {
            typeMismatches: expect.any(Array)
          }
        }
      });
      expect(response.error?.context?.typeMismatches.length).toBeGreaterThan(0);
    });
  });

  describe('input validation contract', () => {
    it('should require filePath parameter', async () => {
      const request = {
        databaseId: '12345678-1234-1234-1234-123456789abc'
      };

      const response = await uploadToDatabase(request);

      expect(response.success).toBe(false);
      expect(response.error).toBeDefined();
      expect(response.error?.code).toBe('INVALID_REQUEST');
    });

    it('should require databaseId parameter', async () => {
      const request = {
        filePath: './tests/fixtures/valid-with-frontmatter.md'
      };

      const response = await uploadToDatabase(request);

      expect(response.success).toBe(false);
      expect(response.error).toBeDefined();
      expect(response.error?.code).toBe('INVALID_REQUEST');
    });

    it('should validate databaseId format', async () => {
      const invalidDatabaseIds = [
        'invalid-id',
        '123',
        '',
        'not-a-uuid',
        '12345678-1234-1234-1234-12345678'  // wrong length
      ];

      for (const databaseId of invalidDatabaseIds) {
        const request = {
          filePath: './tests/fixtures/valid-with-frontmatter.md',
          databaseId
        };

        const response = await uploadToDatabase(request);
        expect(response.success).toBe(false);
        expect(response.error?.code).toBe('INVALID_DATABASE_ID');
      }
    });

    it('should validate file extension', async () => {
      const invalidFiles = [
        '/path/to/file.txt',
        '/path/to/file.doc',
        '/path/to/file.pdf',
        '/path/to/file'  // no extension
      ];

      for (const filePath of invalidFiles) {
        const request = {
          filePath,
          databaseId: '12345678-1234-1234-1234-123456789abc'
        };

        const response = await uploadToDatabase(request);
        expect(response.success).toBe(false);
        expect(response.error?.code).toBe('INVALID_FILE_TYPE');
      }
    });
  });

  describe('upload options contract', () => {
    it('should accept and handle validateProperties option', async () => {
      const request = {
        filePath: './tests/fixtures/valid-with-frontmatter.md',
        databaseId: '12345678-1234-1234-1234-123456789abc',
        options: {
          validateProperties: false
        }
      };

      const response = await uploadToDatabase(request);
      // The function should handle the option gracefully
      expect(response).toHaveProperty('success');
      expect(typeof response.success).toBe('boolean');
    });

    it('should accept and handle dryRun option', async () => {
      const request = {
        filePath: './tests/fixtures/valid-with-frontmatter.md',
        databaseId: '12345678-1234-1234-1234-123456789abc',
        options: {
          dryRun: true
        }
      };

      const response = await uploadToDatabase(request);
      expect(response).toHaveProperty('success');
      expect(typeof response.success).toBe('boolean');
      if (response.success) {
        expect(response.result).toHaveProperty('dryRun', true);
      }
    });

    it('should accept and handle propertyMappings option', async () => {
      const request = {
        filePath: './tests/fixtures/valid-with-frontmatter.md',
        databaseId: '12345678-1234-1234-1234-123456789abc',
        options: {
          propertyMappings: {
            'title': 'Name',
            'status': 'Status'
          }
        }
      };

      const response = await uploadToDatabase(request);
      expect(response).toHaveProperty('success');
      expect(typeof response.success).toBe('boolean');
    });

    it('should handle missing options gracefully', async () => {
      const request = {
        filePath: './tests/fixtures/valid-with-frontmatter.md',
        databaseId: '12345678-1234-1234-1234-123456789abc'
        // No options provided
      };

      const response = await uploadToDatabase(request);
      expect(response).toHaveProperty('success');
      expect(typeof response.success).toBe('boolean');
    });
  });

  describe('response contract validation', () => {
    it('should always return an object with success property', async () => {
      const request = {
        filePath: './tests/fixtures/valid-with-frontmatter.md',
        databaseId: '12345678-1234-1234-1234-123456789abc'
      };

      const response = await uploadToDatabase(request);

      expect(typeof response).toBe('object');
      expect(response).toHaveProperty('success');
      expect(typeof response.success).toBe('boolean');
    });

    it('should include error details when success is false', async () => {
      // Use invalid API key to trigger error
      process.env.NOTION_API_KEY = '';

      const request = {
        filePath: './tests/fixtures/valid-with-frontmatter.md',
        databaseId: '12345678-1234-1234-1234-123456789abc'
      };

      const response = await uploadToDatabase(request);

      expect(response.success).toBe(false);
      expect(response.error).toBeDefined();
      expect(response.error).toHaveProperty('code');
      expect(response.error).toHaveProperty('message');
      expect(typeof response.error?.code).toBe('string');
      expect(typeof response.error?.message).toBe('string');
    });

    it('should include result when success is true', async () => {
      const request = {
        filePath: './tests/fixtures/valid-with-frontmatter.md',
        databaseId: '12345678-1234-1234-1234-123456789abc'
      };

      const response = await uploadToDatabase(request);

      if (response.success) {
        expect(response.result).toBeDefined();
        expect(response.result).toHaveProperty('databaseId');
        expect(response.result).toHaveProperty('title');
        expect(response.result).toHaveProperty('duration');

        expect(typeof response.result?.databaseId).toBe('string');
        expect(typeof response.result?.title).toBe('string');
        expect(typeof response.result?.duration).toBe('number');

        // Either pageId (real upload) or dryRun flag should be present
        expect(
          typeof response.result?.pageId === 'string' ||
          response.result?.dryRun === true
        ).toBe(true);
      }
    });
  });

  describe('error code contract', () => {
    it('should define database-specific error codes', async () => {
      const expectedErrorCodes = [
        'INVALID_REQUEST',
        'FILE_NOT_FOUND',
        'INVALID_DATABASE_ID',
        'INVALID_FILE_TYPE',
        'MISSING_FRONTMATTER',
        'PROPERTY_VALIDATION_FAILED',
        'DATABASE_ACCESS_DENIED',
        'DATABASE_NOT_FOUND',
        'SCHEMA_MISMATCH',
        'REQUIRED_PROPERTIES_MISSING',
        'PROPERTY_TYPE_MISMATCH',
        'UNAUTHORIZED',
        'RATE_LIMITED',
        'UPLOAD_FAILED'
      ];

      // Each error code should be consistently formatted
      for (const errorCode of expectedErrorCodes) {
        expect(typeof errorCode).toBe('string');
        expect(errorCode.length).toBeGreaterThan(0);
        expect(errorCode).toMatch(/^[A-Z_]+$/); // All caps with underscores
      }
    });
  });

  describe('performance contract', () => {
    it('should complete within reasonable time for valid requests', async () => {
      const startTime = Date.now();

      const request = {
        filePath: './tests/fixtures/valid-with-frontmatter.md',
        databaseId: '12345678-1234-1234-1234-123456789abc'
      };

      await uploadToDatabase(request);

      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(30000); // 30 seconds max
    }, 35000);

    it('should handle concurrent uploads gracefully', async () => {
      const requests = Array.from({ length: 3 }, (_, i) => ({
        filePath: `/path/to/file${i}.md`,
        databaseId: '12345678-1234-1234-1234-123456789abc'
      }));

      const promises = requests.map(request => uploadToDatabase(request));
      const responses = await Promise.all(promises);

      responses.forEach(response => {
        expect(response).toHaveProperty('success');
        expect(typeof response.success).toBe('boolean');
      });
    });
  });
});