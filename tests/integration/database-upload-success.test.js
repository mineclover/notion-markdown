import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { writeFileSync, mkdirSync, rmSync } from 'fs';
import { join } from 'path';

/**
 * Integration Tests: Database Upload Success Scenarios
 *
 * Tests the complete end-to-end workflow from markdown file with frontmatter to Notion database upload
 * These tests validate the entire system working together in successful scenarios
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

describe('Database Upload Success Integration', () => {
  const testDir = join(process.cwd(), 'tests/fixtures/temp');
  const testDatabaseId = '26d48583746080d68428d0656175b5b8'; // Test database from spec

  beforeEach(async () => {
    // Create temp directory for test files
    mkdirSync(testDir, { recursive: true });
  });

  afterEach(async () => {
    // Cleanup test files
    rmSync(testDir, { recursive: true, force: true });
  });

  describe('End-to-end database upload workflow', () => {
    it('should successfully upload markdown file with valid frontmatter', async () => {
      // Create test markdown file with valid frontmatter
      const markdownWithFrontmatter = `---
title: "Integration Test Page"
status: "In Progress"
priority: "High"
due_date: "2025-12-31"
tags: ["test", "integration"]
completed: false
---

# Integration Test Document

This is a test document for database upload integration testing.

## Test Content

This document contains:
- Valid YAML frontmatter with database properties
- Standard markdown content
- Multiple content blocks for testing

### Test Scenarios

The frontmatter above should map to database properties:
- **title**: Should become the page title
- **status**: Should map to a select property
- **priority**: Should map to another select property
- **due_date**: Should map to a date property
- **tags**: Should map to multi-select property
- **completed**: Should map to checkbox property

## Expected Result

This page should be successfully created in the target database with all properties correctly mapped.`;

      const testFilePath = join(testDir, 'integration-test.md');
      writeFileSync(testFilePath, markdownWithFrontmatter);

      // Execute the database upload
      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId,
        options: {
          validateProperties: true
        }
      });

      // Validate successful response
      expect(response).toMatchObject({
        success: true,
        result: {
          pageId: expect.any(String),
          databaseId: testDatabaseId,
          title: 'Integration Test Page',
          uploadedProperties: expect.any(Array),
          url: expect.any(String),
          duration: expect.any(Number)
        }
      });

      // Validate uploaded properties
      expect(response.result?.uploadedProperties.length).toBeGreaterThan(0);
      expect(response.result?.duration).toBeGreaterThan(0);

      // Validate property mappings
      const uploadedProperties = response.result?.uploadedProperties || [];
      const propertyNames = uploadedProperties.map(p => p.name);

      expect(propertyNames).toContain('title');
      expect(propertyNames).toContain('status');
      expect(propertyNames).toContain('priority');
      expect(propertyNames).toContain('due_date');
      expect(propertyNames).toContain('tags');
      expect(propertyNames).toContain('completed');
    }, 30000);

    it('should handle dry run upload without creating page', async () => {
      const markdownWithFrontmatter = `---
title: "Dry Run Test"
status: "Draft"
priority: "Medium"
---

# Dry Run Test Document

This document is used for dry run testing. It should validate but not create a page.`;

      const testFilePath = join(testDir, 'dry-run-test.md');
      writeFileSync(testFilePath, markdownWithFrontmatter);

      // Execute dry run
      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId,
        options: {
          dryRun: true,
          validateProperties: true
        }
      });

      // Validate dry run response
      expect(response).toMatchObject({
        success: true,
        result: {
          dryRun: true,
          databaseId: testDatabaseId,
          validatedProperties: expect.any(Array),
          estimatedBlocks: expect.any(Number),
          warnings: expect.any(Array)
        }
      });

      // Should NOT have pageId for dry run
      expect(response.result).not.toHaveProperty('pageId');

      // Should have validated properties
      expect(response.result?.validatedProperties.length).toBeGreaterThan(0);
      expect(response.result?.estimatedBlocks).toBeGreaterThan(0);
    }, 15000);

    it('should successfully upload with property type mappings', async () => {
      const complexFrontmatter = `---
title: "Complex Properties Test"
number_field: 42
url_field: "https://example.com"
email_field: "test@example.com"
phone_field: "+1-555-123-4567"
date_field: "2025-01-15"
checkbox_field: true
select_field: "Option A"
multi_select_field: ["tag1", "tag2", "tag3"]
---

# Complex Properties Test

This document tests various property types:

## Property Types Tested

1. **String/Text**: title field
2. **Number**: number_field = 42
3. **URL**: url_field = https://example.com
4. **Email**: email_field = test@example.com
5. **Phone**: phone_field = +1-555-123-4567
6. **Date**: date_field = 2025-01-15
7. **Checkbox**: checkbox_field = true
8. **Select**: select_field = "Option A"
9. **Multi-select**: multi_select_field = ["tag1", "tag2", "tag3"]

All these property types should be correctly validated and uploaded.`;

      const testFilePath = join(testDir, 'complex-properties.md');
      writeFileSync(testFilePath, complexFrontmatter);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId
      });

      expect(response).toMatchObject({
        success: true,
        result: {
          pageId: expect.any(String),
          databaseId: testDatabaseId,
          title: 'Complex Properties Test',
          uploadedProperties: expect.any(Array)
        }
      });

      // Validate specific property types were handled
      const properties = response.result?.uploadedProperties || [];
      const propertyMap = Object.fromEntries(properties.map(p => [p.name, p]));

      expect(propertyMap['title']).toMatchObject({
        name: 'title',
        type: 'title',
        value: 'Complex Properties Test'
      });

      expect(propertyMap['number_field']).toMatchObject({
        name: 'number_field',
        type: 'number',
        value: 42
      });

      expect(propertyMap['checkbox_field']).toMatchObject({
        name: 'checkbox_field',
        type: 'checkbox',
        value: true
      });
    }, 30000);

    it('should upload with custom property mappings', async () => {
      const frontmatterWithMapping = `---
page_title: "Mapped Properties Test"
task_status: "In Review"
importance_level: "Critical"
---

# Mapped Properties Test

This tests custom property name mappings where frontmatter field names
don't exactly match database property names.`;

      const testFilePath = join(testDir, 'mapped-properties.md');
      writeFileSync(testFilePath, frontmatterWithMapping);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId,
        options: {
          propertyMappings: {
            'page_title': 'title',
            'task_status': 'status',
            'importance_level': 'priority'
          }
        }
      });

      expect(response).toMatchObject({
        success: true,
        result: {
          pageId: expect.any(String),
          title: 'Mapped Properties Test',
          uploadedProperties: expect.any(Array)
        }
      });

      // Properties should be mapped to correct database fields
      const properties = response.result?.uploadedProperties || [];
      const propertyNames = properties.map(p => p.name);

      expect(propertyNames).toContain('title'); // mapped from page_title
      expect(propertyNames).toContain('status'); // mapped from task_status
      expect(propertyNames).toContain('priority'); // mapped from importance_level
    }, 30000);
  });

  describe('Content handling integration', () => {
    it('should preserve markdown formatting in uploaded content', async () => {
      const richMarkdown = `---
title: "Rich Formatting Test"
---

# Rich Formatting Test Document

This document tests various markdown formatting options:

## Text Formatting

- **Bold text**
- *Italic text*
- ***Bold and italic***
- \`Inline code\`
- ~~Strikethrough~~

## Lists

### Unordered List
- Item 1
- Item 2
  - Nested item 2.1
  - Nested item 2.2
- Item 3

### Ordered List
1. First item
2. Second item
3. Third item

## Code Blocks

\`\`\`javascript
function example() {
  console.log("This is a code block");
  return true;
}
\`\`\`

## Blockquotes

> This is a blockquote
> that spans multiple lines

## Links and References

Check out [this link](https://example.com) for more information.

## Tables

| Column 1 | Column 2 | Column 3 |
|----------|----------|----------|
| Row 1    | Data     | Values   |
| Row 2    | More     | Content  |

All formatting should be preserved in the uploaded Notion page.`;

      const testFilePath = join(testDir, 'rich-formatting.md');
      writeFileSync(testFilePath, richMarkdown);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId
      });

      expect(response.success).toBe(true);
      expect(response.result?.title).toBe('Rich Formatting Test');

      // Should have created multiple content blocks
      expect(response.result?.blocksCreated).toBeGreaterThan(10);
    }, 30000);

    it('should handle empty content with only frontmatter', async () => {
      const frontmatterOnly = `---
title: "Minimal Content Test"
status: "Draft"
---

# Minimal Content`;

      const testFilePath = join(testDir, 'minimal-content.md');
      writeFileSync(testFilePath, frontmatterOnly);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId
      });

      expect(response).toMatchObject({
        success: true,
        result: {
          pageId: expect.any(String),
          title: 'Minimal Content Test'
        }
      });

      // Should still create at least one content block
      expect(response.result?.blocksCreated).toBeGreaterThan(0);
    }, 20000);
  });

  describe('Property validation integration', () => {
    it('should validate properties against database schema before upload', async () => {
      const validatedMarkdown = `---
title: "Schema Validation Test"
status: "To Do"  # Valid option from database
priority: "Low"  # Valid option from database
due_date: "2025-06-15"  # Valid date format
completed: false  # Valid boolean
tags: ["validation", "test"]  # Valid multi-select
---

# Schema Validation Test

This document should pass schema validation against the target database.`;

      const testFilePath = join(testDir, 'schema-validation.md');
      writeFileSync(testFilePath, validatedMarkdown);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId,
        options: {
          validateProperties: true
        }
      });

      expect(response.success).toBe(true);
      expect(response.result?.uploadedProperties).toBeDefined();

      // All properties should have been validated successfully
      const properties = response.result?.uploadedProperties || [];
      properties.forEach(property => {
        expect(property).toHaveProperty('name');
        expect(property).toHaveProperty('type');
        expect(property).toHaveProperty('value');
        expect(property).toHaveProperty('isValid', true);
      });
    }, 25000);

    it('should provide warnings for non-critical validation issues', async () => {
      const warningMarkdown = `---
title: "Warnings Test"
status: "In Progress"
priority: "High"
extra_field: "This field doesn't exist in database"
---

# Warnings Test

This document has a field that doesn't match the database schema,
but should still upload successfully with warnings.`;

      const testFilePath = join(testDir, 'warnings-test.md');
      writeFileSync(testFilePath, warningMarkdown);

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId,
        options: {
          validateProperties: true
        }
      });

      expect(response.success).toBe(true);
      expect(response.result?.warnings).toBeDefined();
      expect(response.result?.warnings.length).toBeGreaterThan(0);

      // Should contain warning about unknown field
      const warnings = response.result?.warnings || [];
      expect(warnings.some(w => w.includes('extra_field'))).toBe(true);
    }, 25000);
  });

  describe('Performance and reliability', () => {
    it('should complete upload within performance threshold', async () => {
      const performanceTestMarkdown = `---
title: "Performance Test"
status: "Testing"
---

# Performance Test Document

This document is designed to test upload performance.

${'## Section '.repeat(10).split(' ').map((text, i) => `${text}${i}\n\nContent for section ${i} with multiple paragraphs and formatting.\n\n`).join('')}`;

      const testFilePath = join(testDir, 'performance-test.md');
      writeFileSync(testFilePath, performanceTestMarkdown);

      const startTime = Date.now();

      const response = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId
      });

      const duration = Date.now() - startTime;

      expect(response.success).toBe(true);
      expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
      expect(response.result?.duration).toBeGreaterThan(0);
    }, 15000);

    it('should handle concurrent uploads gracefully', async () => {
      const createTestFile = (index) => {
        const content = `---
title: "Concurrent Test ${index}"
status: "Testing"
priority: "Medium"
---

# Concurrent Upload Test ${index}

This is test document ${index} for concurrent upload testing.`;

        const filePath = join(testDir, `concurrent-${index}.md`);
        writeFileSync(filePath, content);
        return filePath;
      };

      // Create multiple test files
      const testFiles = Array.from({ length: 3 }, (_, i) => createTestFile(i + 1));

      // Upload concurrently
      const uploadPromises = testFiles.map(filePath =>
        uploadToDatabase({
          filePath,
          databaseId: testDatabaseId
        })
      );

      const responses = await Promise.all(uploadPromises);

      // All uploads should succeed
      responses.forEach((response, index) => {
        expect(response.success).toBe(true);
        expect(response.result?.title).toBe(`Concurrent Test ${index + 1}`);
      });
    }, 45000);
  });
});