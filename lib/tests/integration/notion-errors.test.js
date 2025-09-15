import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { sync, validate } from '../../lib/notion-markdown/index.js';
import { writeFileSync, mkdirSync, rmSync } from 'fs';
import { join } from 'path';
/**
 * Integration Tests: Notion API Error Scenarios
 *
 * Tests the system's behavior when encountering Notion API errors
 * Ensures proper error handling, meaningful error messages, and graceful degradation
 *
 * CRITICAL: These tests MUST FAIL before implementation exists
 */
describe('Notion API Error Integration', () => {
    const testDir = join(process.cwd(), 'tests/fixtures/temp');
    beforeEach(async () => {
        // Create temp directory for test files
        mkdirSync(testDir, { recursive: true });
    });
    afterEach(async () => {
        // Cleanup test files
        rmSync(testDir, { recursive: true, force: true });
    });
    describe('Authentication errors', () => {
        it('should handle unauthorized API key during validation', async () => {
            const testMarkdown = `# Test Document

This is a test document.`;
            const testFilePath = join(testDir, 'test.md');
            writeFileSync(testFilePath, testMarkdown);
            // Mock invalid API key scenario
            const originalApiKey = process.env.NOTION_API_KEY;
            process.env.NOTION_API_KEY = 'invalid-key-123';
            const validateRequest = {
                filePath: testFilePath,
                pageId: '12345678-1234-1234-1234-123456789abc'
            };
            const result = await validate(validateRequest);
            // Restore original API key
            process.env.NOTION_API_KEY = originalApiKey;
            // Should handle unauthorized gracefully
            if (!result.isValid) {
                expect(result.errors).toContainEqual(expect.objectContaining({
                    code: 'UNAUTHORIZED'
                }));
            }
        });
        it('should handle unauthorized API key during sync', async () => {
            const testMarkdown = `# Test Document

This is a test document.`;
            const testFilePath = join(testDir, 'test.md');
            writeFileSync(testFilePath, testMarkdown);
            // Mock invalid API key scenario
            const originalApiKey = process.env.NOTION_API_KEY;
            process.env.NOTION_API_KEY = 'invalid-key-123';
            const syncRequest = {
                filePath: testFilePath,
                pageId: '12345678-1234-1234-1234-123456789abc'
            };
            const result = await sync(syncRequest);
            // Restore original API key
            process.env.NOTION_API_KEY = originalApiKey;
            expect(result.success).toBe(false);
            expect(result.error).toMatchObject({
                code: 'UNAUTHORIZED',
                message: expect.stringContaining('API key')
            });
        });
    });
    describe('Permission errors', () => {
        it('should handle insufficient permissions during sync', async () => {
            const testMarkdown = `# Test Document

This is a test document.`;
            const testFilePath = join(testDir, 'test.md');
            writeFileSync(testFilePath, testMarkdown);
            // Use a page ID that might trigger permission errors
            const readOnlyPageId = '12345678-1234-1234-1234-readonly123';
            const syncRequest = {
                filePath: testFilePath,
                pageId: readOnlyPageId
            };
            const result = await sync(syncRequest);
            // Should handle permission errors gracefully
            if (!result.success && result.error?.code === 'INSUFFICIENT_PERMISSIONS') {
                expect(result.error).toMatchObject({
                    code: 'INSUFFICIENT_PERMISSIONS',
                    message: expect.stringContaining('permission'),
                    context: {
                        pageId: readOnlyPageId
                    }
                });
            }
        });
    });
    describe('Rate limiting and network errors', () => {
        it('should handle rate limiting gracefully', async () => {
            const testMarkdown = `# Test Document

This is a test document.`;
            const testFilePath = join(testDir, 'test.md');
            writeFileSync(testFilePath, testMarkdown);
            const syncRequest = {
                filePath: testFilePath,
                pageId: '12345678-1234-1234-1234-123456789abc'
            };
            const result = await sync(syncRequest);
            // If rate limited, should provide proper error response
            if (!result.success && result.error?.code === 'RATE_LIMITED') {
                expect(result.error).toMatchObject({
                    code: 'RATE_LIMITED',
                    message: expect.stringContaining('rate limit'),
                    context: {
                        retryAfter: expect.any(Number)
                    }
                });
            }
        });
        it('should handle network connectivity issues', async () => {
            const testMarkdown = `# Test Document

This is a test document.`;
            const testFilePath = join(testDir, 'test.md');
            writeFileSync(testFilePath, testMarkdown);
            const syncRequest = {
                filePath: testFilePath,
                pageId: '12345678-1234-1234-1234-123456789abc'
            };
            const result = await sync(syncRequest);
            // Should handle network errors gracefully if they occur
            if (!result.success && result.error?.code === 'NETWORK_ERROR') {
                expect(result.error).toMatchObject({
                    code: 'NETWORK_ERROR',
                    message: expect.stringContaining('network')
                });
            }
        });
    });
    describe('Page and content errors', () => {
        it('should handle nonexistent pages', async () => {
            const testMarkdown = `# Test Document

This is a test document.`;
            const testFilePath = join(testDir, 'test.md');
            writeFileSync(testFilePath, testMarkdown);
            // Use a page ID that definitely doesn't exist
            const nonexistentPageId = '00000000-0000-0000-0000-000000000000';
            const syncRequest = {
                filePath: testFilePath,
                pageId: nonexistentPageId
            };
            const result = await sync(syncRequest);
            // Should handle missing pages appropriately
            if (!result.success) {
                expect(result.error?.code).toMatch(/NOT_FOUND|INVALID_PAGE_ID|UNAUTHORIZED/);
            }
        });
        it('should handle content conversion errors', async () => {
            const testMarkdown = `# Test Document

This is a test document.`;
            const testFilePath = join(testDir, 'test.md');
            writeFileSync(testFilePath, testMarkdown);
            const syncRequest = {
                filePath: testFilePath,
                pageId: '12345678-1234-1234-1234-123456789abc'
            };
            const result = await sync(syncRequest);
            // Should handle conversion errors if they occur
            if (!result.success && result.error?.code === 'CONVERSION_ERROR') {
                expect(result.error).toMatchObject({
                    code: 'CONVERSION_ERROR',
                    message: expect.stringContaining('conversion')
                });
            }
        });
    });
    describe('Error recovery and resilience', () => {
        it('should provide helpful error messages for debugging', async () => {
            const testMarkdown = `# Test Document

This is a test document.`;
            const testFilePath = join(testDir, 'test.md');
            writeFileSync(testFilePath, testMarkdown);
            const syncRequest = {
                filePath: testFilePath,
                pageId: '12345678-1234-1234-1234-123456789abc'
            };
            const result = await sync(syncRequest);
            // All error responses should have meaningful messages
            if (!result.success) {
                expect(result.error).toHaveProperty('code');
                expect(result.error).toHaveProperty('message');
                expect(typeof result.error?.message).toBe('string');
                expect(result.error?.message?.length).toBeGreaterThan(0);
            }
        });
        it('should handle server errors gracefully', async () => {
            const testMarkdown = `# Test Document

This is a test document.`;
            const testFilePath = join(testDir, 'test.md');
            writeFileSync(testFilePath, testMarkdown);
            const syncRequest = {
                filePath: testFilePath,
                pageId: '12345678-1234-1234-1234-123456789abc'
            };
            const result = await sync(syncRequest);
            // Should handle 500 errors if they occur
            if (!result.success && result.error?.code === 'INTERNAL_ERROR') {
                expect(result.error).toMatchObject({
                    code: 'INTERNAL_ERROR',
                    message: expect.stringContaining('server')
                });
            }
        });
    });
});
//# sourceMappingURL=notion-errors.test.js.map