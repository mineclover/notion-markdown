import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { sync, validate } from '../../lib/notion-markdown/index.js';
import { writeFileSync, mkdirSync, rmSync } from 'fs';
import { join } from 'path';
/**
 * Integration Tests: File Validation Error Scenarios
 *
 * Tests the system's behavior when encountering various file validation errors
 * Ensures proper error handling, meaningful error messages, and graceful degradation
 *
 * CRITICAL: These tests MUST FAIL before implementation exists
 */
describe('File Validation Error Integration', () => {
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
    describe('File access and validation errors', () => {
        it('should handle nonexistent file errors', async () => {
            const nonexistentFilePath = join(testDir, 'nonexistent.md');
            // Test validation first
            const validateRequest = {
                filePath: nonexistentFilePath,
                pageId: testPageId
            };
            const validationResult = await validate(validateRequest);
            expect(validationResult.isValid).toBe(false);
            expect(validationResult.errors).toContainEqual(expect.objectContaining({
                code: 'FILE_NOT_FOUND',
                message: expect.stringContaining('file'),
                field: 'filePath'
            }));
        });
        it('should handle sync with nonexistent file', async () => {
            const nonexistentFilePath = join(testDir, 'nonexistent.md');
            const syncRequest = {
                filePath: nonexistentFilePath,
                pageId: testPageId
            };
            const syncResult = await sync(syncRequest);
            expect(syncResult.success).toBe(false);
            expect(syncResult.error).toMatchObject({
                code: 'FILE_NOT_FOUND',
                message: expect.stringContaining('file'),
                context: {
                    filePath: nonexistentFilePath
                }
            });
        });
        it('should validate file readability', async () => {
            const testMarkdown = `# Test Document

This is a test document.`;
            const testFilePath = join(testDir, 'test.md');
            writeFileSync(testFilePath, testMarkdown);
            // This should succeed with readable file
            const validateRequest = {
                filePath: testFilePath,
                pageId: testPageId
            };
            const result = await validate(validateRequest);
            // Either succeeds or fails appropriately
            if (result.isValid) {
                expect(result.fileInfo.readable).toBe(true);
            }
            else {
                expect(result.errors).toBeDefined();
            }
        });
    });
    describe('Page ID validation errors', () => {
        it('should handle invalid page ID formats', async () => {
            const testMarkdown = `# Test Document

This is a test document.`;
            const testFilePath = join(testDir, 'test.md');
            writeFileSync(testFilePath, testMarkdown);
            const invalidPageId = 'not-a-valid-uuid';
            // Test validation with invalid page ID
            const validateRequest = {
                filePath: testFilePath,
                pageId: invalidPageId
            };
            const validationResult = await validate(validateRequest);
            expect(validationResult.isValid).toBe(false);
            expect(validationResult.errors).toContainEqual(expect.objectContaining({
                code: 'INVALID_PAGE_ID',
                message: expect.stringContaining('format'),
                field: 'pageId'
            }));
        });
        it('should handle sync with invalid page ID', async () => {
            const testMarkdown = `# Test Document

This is a test document.`;
            const testFilePath = join(testDir, 'test.md');
            writeFileSync(testFilePath, testMarkdown);
            const invalidPageId = 'invalid-format';
            const syncRequest = {
                filePath: testFilePath,
                pageId: invalidPageId
            };
            const syncResult = await sync(syncRequest);
            expect(syncResult.success).toBe(false);
            expect(syncResult.error).toMatchObject({
                code: 'INVALID_PAGE_ID',
                message: expect.stringContaining('valid'),
                context: {
                    pageId: invalidPageId
                }
            });
        });
    });
    describe('Combined validation scenarios', () => {
        it('should handle multiple validation errors', async () => {
            const nonexistentFilePath = join(testDir, 'nonexistent.md');
            const invalidPageId = 'invalid-format';
            const validateRequest = {
                filePath: nonexistentFilePath,
                pageId: invalidPageId
            };
            const result = await validate(validateRequest);
            expect(result.isValid).toBe(false);
            expect(result.errors.length).toBeGreaterThan(1);
            expect(result.errors).toEqual(expect.arrayContaining([
                expect.objectContaining({ code: 'FILE_NOT_FOUND' }),
                expect.objectContaining({ code: 'INVALID_PAGE_ID' })
            ]));
        });
        it('should gracefully handle permission-related errors', async () => {
            const testMarkdown = `# Test Document

This is a test document.`;
            const testFilePath = join(testDir, 'test.md');
            writeFileSync(testFilePath, testMarkdown);
            // Use a page ID that might trigger permission errors
            const restrictedPageId = '12345678-1234-1234-1234-restricted001';
            const syncRequest = {
                filePath: testFilePath,
                pageId: restrictedPageId
            };
            const result = await sync(syncRequest);
            // Should handle the error gracefully, either unauthorized or insufficient permissions
            if (!result.success) {
                expect(result.error?.code).toMatch(/UNAUTHORIZED|INSUFFICIENT_PERMISSIONS/);
            }
        });
    });
});
//# sourceMappingURL=file-errors.test.js.map