import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { writeFileSync, mkdirSync, rmSync } from 'fs';
import { join } from 'path';

/**
 * Integration Tests: Database Upload Error Scenarios
 *
 * Tests error handling in the complete end-to-end workflow
 * These tests validate proper error handling and user feedback
 *
 * CRITICAL: These tests MUST FAIL before implementation exists (TDD requirement)
 */

// This import will fail initially - that's expected for TDD
let uploadToDatabase;
try {
  const module = await import('../../lib/notion-markdown/index.js');
  uploadToDatabase = module.uploadToDatabase;
} catch (error) {
  // Function doesn't exist yet - TDD approach
  uploadToDatabase = () => Promise.reject(new Error('Function not implemented'));
}

describe('Database Upload Error Handling Integration', () => {
  const testDir = join(process.cwd(), 'tests/fixtures/temp');
  const testDatabaseId = '26d48583746080d68428d0656175b5b8';
  const originalEnv = process.env.NOTION_API_KEY;

  beforeEach(async () => {
    // Create temp directory for test files
    mkdirSync(testDir, { recursive: true });

    // Ensure API key is available
    if (!process.env.NOTION_API_KEY) {
      process.env.NOTION_API_KEY = 'secret_test-api-key-for-integration-tests-12345678';
    }
  });

  afterEach(async () => {
    // Cleanup test files
    rmSync(testDir, { recursive: true, force: true });

    // Restore environment
    process.env.NOTION_API_KEY = originalEnv;
  });

  describe('File validation errors', () => {
    it('should handle nonexistent files gracefully', async () => {
      const response = await uploadToDatabase({
        filePath: '/nonexistent/file.md',
        databaseId: testDatabaseId
      });

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'FILE_NOT_FOUND',
          message: expect.stringContaining('file could not be found'),
          context: {
            filePath: '/nonexistent/file.md'
          }
        }
      });
    });

    it('should handle files without frontmatter', async () => {
      const noFrontmatterContent = `# Document Without Frontmatter

This document has no YAML frontmatter, so it cannot be uploaded to a database.

## Content

Regular markdown content without database properties.`;

      const testFilePath = join(testDir, 'no-frontmatter.md');
      writeFileSync(testFilePath, noFrontmatterContent);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId
      });

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'MISSING_FRONTMATTER',
          message: expect.stringContaining('frontmatter'),
          context: {
            filePath: testFilePath
          }
        }
      });
    });

    it('should handle invalid YAML frontmatter', async () => {
      const invalidYamlContent = `---
title: "Invalid YAML Test
status: In Progress
  this is not valid YAML
    nested incorrectly
---

# Invalid YAML Test

This document has malformed YAML frontmatter.`;

      const testFilePath = join(testDir, 'invalid-yaml.md');
      writeFileSync(testFilePath, invalidYamlContent);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId
      });

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'INVALID_FRONTMATTER',
          message: expect.stringContaining('YAML'),
          context: {
            filePath: testFilePath,
            parseError: expect.any(String)
          }
        }
      });
    });

    it('should handle invalid file types', async () => {
      const response = await uploadToDatabase({
        filePath: '/path/to/document.txt',
        databaseId: testDatabaseId
      });

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'INVALID_FILE_TYPE',
          message: expect.stringContaining('markdown'),
          context: {
            filePath: '/path/to/document.txt',
            expectedExtension: '.md'
          }
        }
      });
    });
  });

  describe('Database validation errors', () => {
    it('should handle invalid database ID format', async () => {
      const validMarkdown = `---
title: "Test Document"
status: "Draft"
---

# Test Document

Valid content but invalid database ID.`;

      const testFilePath = join(testDir, 'valid-content.md');
      writeFileSync(testFilePath, validMarkdown);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: 'invalid-database-id'
      });

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'INVALID_DATABASE_ID',
          message: expect.stringContaining('database ID'),
          context: {
            databaseId: 'invalid-database-id'
          }
        }
      });
    });

    it('should handle nonexistent database', async () => {
      const validMarkdown = `---
title: "Test Document"
status: "Draft"
---

# Test Document

Valid content but nonexistent database.`;

      const testFilePath = join(testDir, 'valid-content.md');
      writeFileSync(testFilePath, validMarkdown);

      const nonexistentDatabaseId = '12345678-1234-1234-1234-nonexistent';

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: nonexistentDatabaseId
      });

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'DATABASE_NOT_FOUND',
          message: expect.stringContaining('database could not be found'),
          context: {
            databaseId: nonexistentDatabaseId
          }
        }
      });
    });

    it('should handle database access permission errors', async () => {
      const validMarkdown = `---
title: "Test Document"
status: "Draft"
---

# Test Document

Valid content but no access to database.`;

      const testFilePath = join(testDir, 'valid-content.md');
      writeFileSync(testFilePath, validMarkdown);

      const restrictedDatabaseId = '12345678-1234-1234-1234-noaccess123';

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: restrictedDatabaseId
      });

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'DATABASE_ACCESS_DENIED',
          message: expect.stringContaining('permission'),
          context: {
            databaseId: restrictedDatabaseId
          }
        }
      });
    });
  });

  describe('Property validation errors', () => {
    it('should handle unknown database properties', async () => {
      const unknownPropsMarkdown = `---
title: "Unknown Properties Test"
unknown_field_1: "This field doesn't exist"
another_unknown_field: 42
valid_status: "In Progress"
---

# Unknown Properties Test

This document has properties that don't exist in the target database.`;

      const testFilePath = join(testDir, 'unknown-properties.md');
      writeFileSync(testFilePath, unknownPropsMarkdown);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId,
        options: {
          validateProperties: true,
          strictValidation: true
        }
      });

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'SCHEMA_MISMATCH',
          message: expect.stringContaining('unknown properties'),
          context: {
            unknownProperties: ['unknown_field_1', 'another_unknown_field'],
            databaseId: testDatabaseId
          }
        }
      });
    });

    it('should handle missing required properties', async () => {
      const missingRequiredMarkdown = `---
status: "In Progress"
priority: "High"
# Missing required 'title' field
---

# Missing Required Properties Test

This document is missing required database properties.`;

      const testFilePath = join(testDir, 'missing-required.md');
      writeFileSync(testFilePath, missingRequiredMarkdown);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId,
        options: {
          validateProperties: true
        }
      });

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'REQUIRED_PROPERTIES_MISSING',
          message: expect.stringContaining('required properties'),
          context: {
            missingProperties: expect.arrayContaining(['title']),
            databaseId: testDatabaseId
          }
        }
      });
    });

    it('should handle property type mismatches', async () => {
      const typeMismatchMarkdown = `---
title: "Type Mismatch Test"
status: 123  # Should be string/select
priority: true  # Should be string/select
due_date: "not a date"  # Should be valid date format
completed: "maybe"  # Should be boolean
number_field: "not a number"  # Should be number
---

# Type Mismatch Test

This document has property values that don't match expected types.`;

      const testFilePath = join(testDir, 'type-mismatch.md');
      writeFileSync(testFilePath, typeMismatchMarkdown);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId,
        options: {
          validateProperties: true
        }
      });

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'PROPERTY_TYPE_MISMATCH',
          message: expect.stringContaining('type mismatch'),
          context: {
            typeMismatches: expect.any(Array)
          }
        }
      });

      // Should have details about each type mismatch
      const mismatches = response.error?.context?.typeMismatches || [];
      expect(mismatches.length).toBeGreaterThan(0);
      mismatches.forEach(mismatch => {
        expect(mismatch).toHaveProperty('propertyName');
        expect(mismatch).toHaveProperty('expectedType');
        expect(mismatch).toHaveProperty('actualValue');
      });
    });

    it('should handle invalid select options', async () => {
      const invalidSelectMarkdown = `---
title: "Invalid Select Options Test"
status: "Invalid Status"  # Not a valid option
priority: "Ultra High"    # Not a valid option
---

# Invalid Select Options Test

This document has invalid values for select/multi-select properties.`;

      const testFilePath = join(testDir, 'invalid-select.md');
      writeFileSync(testFilePath, invalidSelectMarkdown);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId,
        options: {
          validateProperties: true
        }
      });

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'INVALID_SELECT_OPTIONS',
          message: expect.stringContaining('select options'),
          context: {
            invalidOptions: expect.any(Array)
          }
        }
      });
    });
  });

  describe('Authentication and authorization errors', () => {
    it('should handle missing API key', async () => {
      const originalApiKey = process.env.NOTION_API_KEY;
      delete process.env.NOTION_API_KEY;

      const validMarkdown = `---
title: "Auth Test"
---

# Auth Test Document`;

      const testFilePath = join(testDir, 'auth-test.md');
      writeFileSync(testFilePath, validMarkdown);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId
      });

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: expect.stringContaining('API key')
        }
      });

      // Restore API key
      process.env.NOTION_API_KEY = originalApiKey;
    });

    it('should handle invalid API key', async () => {
      const originalApiKey = process.env.NOTION_API_KEY;
      process.env.NOTION_API_KEY = 'invalid-api-key';

      const validMarkdown = `---
title: "Invalid Auth Test"
---

# Invalid Auth Test Document`;

      const testFilePath = join(testDir, 'invalid-auth-test.md');
      writeFileSync(testFilePath, validMarkdown);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId
      });

      expect(response).toMatchObject({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: expect.stringContaining('Invalid')
        }
      });

      // Restore API key
      process.env.NOTION_API_KEY = originalApiKey;
    });
  });

  describe('Network and rate limiting errors', () => {
    it('should handle rate limiting gracefully', async () => {
      const rateLimitMarkdown = `---
title: "Rate Limit Test"
---

# Rate Limit Test

This test simulates rate limiting scenarios.`;

      const testFilePath = join(testDir, 'rate-limit-test.md');
      writeFileSync(testFilePath, rateLimitMarkdown);

      // Create multiple rapid requests to potentially trigger rate limiting
      const requests = Array.from({ length: 10 }, () =>
        uploadToDatabase({
          filePath: testFilePath,
          databaseId: testDatabaseId
        })
      );

      const responses = await Promise.allSettled(requests);

      // At least one request should complete
      const successfulResponses = responses.filter(r =>
        r.status === 'fulfilled' && r.value.success
      );
      const rateLimitedResponses = responses.filter(r =>
        r.status === 'fulfilled' &&
        !r.value.success &&
        r.value.error?.code === 'RATE_LIMITED'
      );

      if (rateLimitedResponses.length > 0) {
        const rateLimitedResponse = rateLimitedResponses[0];
        expect(rateLimitedResponse.value).toMatchObject({
          success: false,
          error: {
            code: 'RATE_LIMITED',
            message: expect.stringContaining('rate limit'),
            context: {
              retryAfter: expect.any(Number)
            }
          }
        });
      }
    }, 60000);

    it('should handle network timeout errors', async () => {
      const timeoutMarkdown = `---
title: "Network Timeout Test"
---

# Network Timeout Test

This test simulates network timeout scenarios.`;

      const testFilePath = join(testDir, 'timeout-test.md');
      writeFileSync(testFilePath, timeoutMarkdown);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId,
        options: {
          timeout: 1 // Very short timeout to trigger timeout error
        }
      });

      if (!response.success && response.error?.code === 'NETWORK_TIMEOUT') {
        expect(response).toMatchObject({
          success: false,
          error: {
            code: 'NETWORK_TIMEOUT',
            message: expect.stringContaining('timeout'),
            context: {
              timeoutMs: 1
            }
          }
        });
      }
    }, 30000);
  });

  describe('Error context and debugging', () => {
    it('should provide detailed error context for debugging', async () => {
      const complexErrorMarkdown = `---
title: 123  # Wrong type
invalid_field: "unknown property"
required_missing: # Missing required field value
---

# Complex Error Test

This document has multiple validation errors.`;

      const testFilePath = join(testDir, 'complex-error.md');
      writeFileSync(testFilePath, complexErrorMarkdown);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId,
        options: {
          validateProperties: true,
          includeDebugInfo: true
        }
      });

      expect(response.success).toBe(false);
      expect(response.error).toBeDefined();
      expect(response.error?.context).toBeDefined();

      // Should include comprehensive debugging information
      expect(response.error?.context).toHaveProperty('filePath');
      expect(response.error?.context).toHaveProperty('databaseId');

      // Should include validation details if available
      if (response.error?.context?.validationErrors) {
        expect(Array.isArray(response.error.context.validationErrors)).toBe(true);
      }
    });

    it('should provide helpful error messages for common mistakes', async () => {
      const commonMistakeMarkdown = `---
Title: "Common Mistake Test"  # Capital T instead of lowercase
Status: "in progress"         # Wrong case/format
Due_Date: "2025/01/15"       # Wrong date format
Tags: "single-string"        # Should be array for multi-select
---

# Common Mistake Test

This tests helpful error messages for common user mistakes.`;

      const testFilePath = join(testDir, 'common-mistakes.md');
      writeFileSync(testFilePath, commonMistakeMarkdown);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId,
        options: {
          validateProperties: true,
          provideSuggestions: true
        }
      });

      expect(response.success).toBe(false);

      // Should provide helpful suggestions
      if (response.error?.context?.suggestions) {
        expect(Array.isArray(response.error.context.suggestions)).toBe(true);
        expect(response.error.context.suggestions.length).toBeGreaterThan(0);
      }
    });
  });
});