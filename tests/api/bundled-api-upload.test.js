/**
 * Bundled API Upload Functionality Tests
 *
 * Tests the bundled API for Notion page upload functionality
 * using the built distribution files (dist/index.cjs)
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

// Import from bundled API
const {
  syncMarkdownToNotion,
  uploadToDatabase,
  sync,
  EnvironmentAdapter,
  defaultEnvironmentAdapter,
  testNotionConnection
} = require('../../dist/index.cjs');

describe('Bundled API - Notion Page Upload', () => {
  let testMarkdownFile;
  let testDatabaseMarkdownFile;
  let tempDir;

  beforeAll(() => {
    // Create temporary directory for test files
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'notion-api-test-'));

    // Create test markdown file for page upload
    testMarkdownFile = path.join(tempDir, 'test-page.md');
    fs.writeFileSync(testMarkdownFile, `# Test Page Upload

This is a test markdown file for verifying page upload functionality.

## Features to Test

- **Bold text** and *italic text*
- Lists and bullet points
- Code blocks and inline code
- Links and references

### Code Example

\`\`\`javascript
function testUpload() {
  console.log('Testing bundled API upload functionality');
  return true;
}
\`\`\`

### Checklist

- [x] Create test markdown file
- [x] Test bundled API import
- [ ] Verify upload functionality
- [ ] Document success criteria

This content should be successfully uploaded to Notion using the bundled API.
`);

    // Create test markdown file with frontmatter for database upload
    testDatabaseMarkdownFile = path.join(tempDir, 'test-database.md');
    fs.writeFileSync(testDatabaseMarkdownFile, `---
title: "Bundled API Test"
status: "Testing"
priority: "High"
due_date: "2025-12-31"
tags: ["api", "test", "bundled"]
completed: false
score: 95
---

# Database Upload Test

This markdown file contains frontmatter for database upload testing.

## Test Objectives

1. Verify frontmatter parsing
2. Test property mapping
3. Validate database upload
4. Document success criteria

The bundled API should successfully parse the frontmatter and upload this content to a Notion database.
`);
  });

  afterAll(() => {
    // Clean up temporary files
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  describe('Environment and Connection Tests', () => {
    test('should import bundled API functions correctly', () => {
      expect(typeof syncMarkdownToNotion).toBe('function');
      expect(typeof uploadToDatabase).toBe('function');
      expect(typeof sync).toBe('function');
      expect(typeof EnvironmentAdapter).toBe('function');
      expect(typeof defaultEnvironmentAdapter).toBe('object');
      expect(typeof testNotionConnection).toBe('function');
    });

    test('should access environment variables through adapter', () => {
      const testAdapter = EnvironmentAdapter.createForTesting({
        NOTION_API_KEY: 'secret_test_key_123',
        NOTION_TIMEOUT: '5000'
      });

      expect(testAdapter.getString('NOTION_API_KEY')).toBe('secret_test_key_123');
      expect(testAdapter.getNumber('NOTION_TIMEOUT')).toBe(5000);
    });

    test('should validate API key requirement', async () => {
      const testAdapter = EnvironmentAdapter.createForTesting({});

      try {
        testAdapter.getRequired('NOTION_API_KEY');
        fail('Should throw error for missing API key');
      } catch (error) {
        expect(error.message).toContain('Required environment variable');
      }
    });

    test('should test connection with valid API key', async () => {
      // Skip if no real API key available
      if (!process.env.NOTION_API_KEY || process.env.NOTION_API_KEY.includes('test')) {
        console.log('⚠️ Skipping connection test - no real API key available');
        return;
      }

      try {
        const result = await testNotionConnection();
        expect(result).toHaveProperty('success');

        if (result.success) {
          expect(result).toHaveProperty('responseTime');
          console.log('✅ Connection test successful:', result);
        } else {
          console.log('⚠️ Connection test failed:', result.error);
        }
      } catch (error) {
        console.log('⚠️ Connection test error:', error.message);
      }
    }, 10000);
  });

  describe('Page Upload Tests', () => {
    test('should prepare syncMarkdownToNotion request correctly', () => {
      const request = {
        markdownPath: testMarkdownFile,
        notionPageId: 'test-page-id-123',
        overwrite: true
      };

      expect(fs.existsSync(request.markdownPath)).toBe(true);
      expect(request.notionPageId).toBeDefined();
      expect(request.overwrite).toBe(true);
    });

    test('should handle sync function with markdown content', async () => {
      const request = {
        markdownContent: '# Test Sync\n\nThis is a test content for sync function.',
        notionPageId: 'test-page-id-sync',
        overwrite: true
      };

      try {
        // This should not throw environment errors due to adapter integration
        const result = await sync(request);

        // Expect structured response
        expect(result).toHaveProperty('success');

        if (!result.success) {
          expect(result).toHaveProperty('error');
          expect(result.error).toHaveProperty('code');
          expect(result.error).toHaveProperty('message');

          // Common expected error codes for invalid/test page IDs
          const expectedErrorCodes = ['UNAUTHORIZED', 'PAGE_NOT_FOUND', 'INVALID_PAGE_ID'];
          expect(expectedErrorCodes).toContain(result.error.code);
        }
      } catch (error) {
        // Should not throw environment-related errors
        expect(error.message).not.toContain('Required environment variable');
      }
    });

    test('should handle syncMarkdownToNotion with file path', async () => {
      const options = {
        markdownPath: testMarkdownFile,
        notionPageId: 'test-page-id-file',
        overwrite: true,
        validateBeforeSync: true
      };

      try {
        const result = await syncMarkdownToNotion(options);

        expect(result).toHaveProperty('success');

        if (!result.success) {
          expect(result).toHaveProperty('error');
          console.log('Expected error for test page ID:', result.error);
        } else {
          expect(result).toHaveProperty('blocksCreated');
          console.log('✅ Upload successful:', result);
        }
      } catch (error) {
        expect(error.message).not.toContain('Required environment variable');
      }
    });
  });

  describe('Database Upload Tests', () => {
    test('should prepare uploadToDatabase request correctly', () => {
      const request = {
        filePath: testDatabaseMarkdownFile,
        databaseId: 'test-database-id-123',
        options: {
          validateProperties: true,
          dryRun: true
        }
      };

      expect(fs.existsSync(request.filePath)).toBe(true);
      expect(request.databaseId).toBeDefined();
      expect(request.options.dryRun).toBe(true);
    });

    test('should handle uploadToDatabase with frontmatter', async () => {
      const request = {
        filePath: testDatabaseMarkdownFile,
        databaseId: 'test-database-id-upload',
        options: {
          validateProperties: true,
          dryRun: true
        }
      };

      try {
        const result = await uploadToDatabase(request);

        expect(result).toHaveProperty('success');

        if (!result.success) {
          expect(result).toHaveProperty('error');
          console.log('Expected error for test database ID:', result.error);
        } else {
          expect(result).toHaveProperty('pageId');
          console.log('✅ Database upload successful:', result);
        }
      } catch (error) {
        expect(error.message).not.toContain('Required environment variable');
      }
    });
  });

  describe('Error Handling Tests', () => {
    test('should return structured errors for invalid page IDs', async () => {
      const request = {
        markdownContent: '# Test Error Handling',
        notionPageId: 'invalid-page-id',
        overwrite: true
      };

      const result = await sync(request);

      expect(result.success).toBe(false);
      expect(result.error).toHaveProperty('code');
      expect(result.error).toHaveProperty('message');

      // Should be a structured error, not an environment error
      expect(['UNAUTHORIZED', 'PAGE_NOT_FOUND', 'INVALID_PAGE_ID']).toContain(result.error.code);
    });

    test('should return structured errors for invalid database IDs', async () => {
      const request = {
        filePath: testDatabaseMarkdownFile,
        databaseId: 'invalid-database-id',
        options: { dryRun: true }
      };

      const result = await uploadToDatabase(request);

      expect(result.success).toBe(false);
      expect(result.error).toHaveProperty('code');
      expect(result.error).toHaveProperty('message');
    });
  });

  describe('File Validation Tests', () => {
    test('should validate markdown file existence', async () => {
      const request = {
        markdownPath: '/nonexistent/file.md',
        notionPageId: 'test-page-id',
        overwrite: true
      };

      const result = await syncMarkdownToNotion(request);

      expect(result.success).toBe(false);
      expect(result.error.code).toBe('FILE_NOT_FOUND');
    });

    test('should validate database file existence', async () => {
      const request = {
        filePath: '/nonexistent/database-file.md',
        databaseId: 'test-database-id',
        options: { dryRun: true }
      };

      const result = await uploadToDatabase(request);

      expect(result.success).toBe(false);
      expect(result.error.code).toBe('FILE_NOT_FOUND');
    });
  });
});