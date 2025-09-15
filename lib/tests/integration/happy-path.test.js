import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { sync, validate } from '../../lib/notion-markdown/index.js';
import { writeFileSync, mkdirSync, rmSync } from 'fs';
import { join } from 'path';
/**
 * Integration Tests: Happy Path Scenarios
 *
 * Tests the complete end-to-end workflow from markdown file to Notion upload
 * These tests validate the entire system working together in successful scenarios
 *
 * CRITICAL: These tests MUST FAIL before implementation exists
 */
describe('Happy Path Integration', () => {
    const testDir = join(process.cwd(), 'tests/fixtures/temp');
    const testPageId = '12345678-1234-1234-1234-123456789abc';
    beforeEach(async () => {
        // Create temp directory for test files
        mkdirSync(testDir, { recursive: true });
    });
    afterEach(async () => {
        // Cleanup test files
        rmSync(testDir, { recursive: true, force: true });
    });
    describe('End-to-end sync workflow', () => {
        it('should successfully validate and sync a simple markdown file to Notion', async () => {
            // Create test markdown file
            const simpleMarkdown = `# Simple Test Document

This is a test document with basic markdown formatting.

## Introduction

Welcome to our test document. This contains:

- Basic text formatting
- Headers and subheaders  
- Simple lists
- **Bold text** and *italic text*

## Conclusion

This should upload successfully to Notion.`;
            const testFilePath = join(testDir, 'simple.md');
            writeFileSync(testFilePath, simpleMarkdown);
            // Step 1: Validate the file and page
            const validateRequest = {
                filePath: testFilePath,
                pageId: testPageId
            };
            const validationResult = await validate(validateRequest);
            expect(validationResult.isValid).toBe(true);
            expect(validationResult.fileInfo).toMatchObject({
                path: testFilePath,
                size: expect.any(Number),
                readable: true
            });
            expect(validationResult.pageInfo).toMatchObject({
                pageId: testPageId,
                accessible: true,
                writable: true
            });
            // Step 2: Sync the file to Notion
            const syncRequest = {
                filePath: testFilePath,
                pageId: testPageId,
                options: {
                    preserveFormatting: true,
                    replaceContent: true
                }
            };
            const syncResult = await sync(syncRequest);
            expect(syncResult.success).toBe(true);
            expect(syncResult.metadata).toMatchObject({
                pageId: testPageId,
                title: expect.any(String),
                blocksCreated: expect.any(Number),
                duration: expect.any(Number),
                lastSynced: expect.any(String)
            });
            expect(syncResult.metadata?.blocksCreated).toBeGreaterThan(0);
        });
        it('should handle complex markdown with multiple elements', async () => {
            const complexMarkdown = `# Complex Test Document

This document tests various markdown features:

## Text Formatting

Here we have **bold text**, *italic text*, and \`inline code\`.

### Code Blocks

\`\`\`javascript
function example() {
  return "Hello, World!";
}
\`\`\`

## Lists

- Item 1
- Item 2
- Item 3

1. First step
2. Second step
3. Third step

## Conclusion

This complex document should be properly converted to Notion blocks.`;
            const testFilePath = join(testDir, 'complex.md');
            writeFileSync(testFilePath, complexMarkdown);
            const syncRequest = {
                filePath: testFilePath,
                pageId: testPageId,
                options: {
                    preserveFormatting: true,
                    replaceContent: true
                }
            };
            const result = await sync(syncRequest);
            expect(result.success).toBe(true);
            expect(result.metadata?.blocksCreated).toBeGreaterThan(5); // Complex content should create many blocks
        });
        it('should handle different sync options', async () => {
            const testMarkdown = `# Options Test

This tests different sync options.`;
            const testFilePath = join(testDir, 'options.md');
            writeFileSync(testFilePath, testMarkdown);
            // Test with different options
            const syncRequest = {
                filePath: testFilePath,
                pageId: testPageId,
                options: {
                    preserveFormatting: false,
                    replaceContent: false,
                    includeMetadata: true
                }
            };
            const result = await sync(syncRequest);
            expect(result.success).toBe(true);
            expect(result.metadata).toMatchObject({
                pageId: testPageId,
                blocksCreated: expect.any(Number)
            });
        });
    });
});
//# sourceMappingURL=happy-path.test.js.map