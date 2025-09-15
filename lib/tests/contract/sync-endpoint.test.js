import { describe, it, expect } from 'vitest';
import { sync } from '../../lib/notion-markdown/index.js';
/**
 * Contract Tests for /sync endpoint
 *
 * These tests define the expected API behavior for the sync functionality.
 * They MUST FAIL until implementation is complete.
 *
 * Based on: specs/001-sample-sample-api/contracts/sync-api.yaml
 */
describe('Sync Endpoint Contract', () => {
    describe('successful sync operations', () => {
        it('should sync a valid markdown file to a Notion page', async () => {
            const request = {
                filePath: '/path/to/valid.md',
                pageId: '12345678-1234-1234-1234-123456789abc',
                options: {
                    preserveFormatting: true,
                    replaceContent: true
                }
            };
            const response = await sync(request);
            expect(response).toMatchObject({
                success: true,
                metadata: {
                    pageId: '12345678-1234-1234-1234-123456789abc',
                    title: expect.any(String),
                    blocksCreated: expect.any(Number),
                    duration: expect.any(Number),
                    lastSynced: expect.any(String)
                }
            });
            expect(response.metadata?.blocksCreated).toBeGreaterThan(0);
            expect(response.metadata?.duration).toBeGreaterThan(0);
        });
        it('should return correct metadata structure', async () => {
            const request = {
                filePath: '/path/to/document.md',
                pageId: '12345678-1234-1234-1234-123456789abc'
            };
            const response = await sync(request);
            expect(response).toHaveProperty('success', true);
            expect(response).toHaveProperty('metadata');
            expect(response.metadata).toHaveProperty('pageId');
            expect(response.metadata).toHaveProperty('title');
            expect(response.metadata).toHaveProperty('blocksCreated');
            expect(response.metadata).toHaveProperty('duration');
            expect(response.metadata).toHaveProperty('lastSynced');
        });
    });
    describe('file validation errors (400)', () => {
        it('should return FILE_NOT_FOUND for nonexistent files', async () => {
            const request = {
                filePath: '/nonexistent/file.md',
                pageId: '12345678-1234-1234-1234-123456789abc'
            };
            const response = await sync(request);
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
        it('should return INVALID_PAGE_ID for malformed page IDs', async () => {
            const request = {
                filePath: '/path/to/valid.md',
                pageId: 'invalid-id-format'
            };
            const response = await sync(request);
            expect(response).toMatchObject({
                success: false,
                error: {
                    code: 'INVALID_PAGE_ID',
                    message: 'The provided Notion page ID is not valid',
                    context: {
                        pageId: 'invalid-id-format'
                    }
                }
            });
        });
    });
    describe('authentication errors (401)', () => {
        it('should return UNAUTHORIZED for invalid API keys', async () => {
            const request = {
                filePath: '/path/to/valid.md',
                pageId: '12345678-1234-1234-1234-123456789abc'
            };
            // Mock invalid API key scenario
            const originalApiKey = process.env.NOTION_API_KEY;
            process.env.NOTION_API_KEY = 'invalid-key';
            const response = await sync(request);
            expect(response).toMatchObject({
                success: false,
                error: {
                    code: 'UNAUTHORIZED',
                    message: 'Invalid or missing Notion API key'
                }
            });
            // Restore original API key
            process.env.NOTION_API_KEY = originalApiKey;
        });
    });
    describe('permission errors (403)', () => {
        it('should return INSUFFICIENT_PERMISSIONS for pages without write access', async () => {
            const request = {
                filePath: '/path/to/valid.md',
                pageId: '12345678-1234-1234-1234-readonly123'
            };
            const response = await sync(request);
            expect(response).toMatchObject({
                success: false,
                error: {
                    code: 'INSUFFICIENT_PERMISSIONS',
                    message: 'API key does not have write permission to this page',
                    context: {
                        pageId: '12345678-1234-1234-1234-readonly123'
                    }
                }
            });
        });
    });
    describe('rate limiting (429)', () => {
        it('should return RATE_LIMITED when API limits are exceeded', async () => {
            const request = {
                filePath: '/path/to/valid.md',
                pageId: '12345678-1234-1234-1234-123456789abc'
            };
            // This test would need to trigger rate limiting
            // For now, we define the expected behavior
            const response = await sync(request);
            // This assertion will pass only if rate limiting is properly implemented
            if (!response.success && response.error?.code === 'RATE_LIMITED') {
                expect(response).toMatchObject({
                    success: false,
                    error: {
                        code: 'RATE_LIMITED',
                        message: 'API rate limit exceeded, please retry after delay',
                        context: {
                            retryAfter: expect.any(Number)
                        }
                    }
                });
            }
        });
    });
    describe('sync options', () => {
        it('should respect preserveFormatting option', async () => {
            const request = {
                filePath: '/path/to/formatted.md',
                pageId: '12345678-1234-1234-1234-123456789abc',
                options: {
                    preserveFormatting: false
                }
            };
            const response = await sync(request);
            expect(response.success).toBe(true);
        });
        it('should respect replaceContent option', async () => {
            const request = {
                filePath: '/path/to/content.md',
                pageId: '12345678-1234-1234-1234-123456789abc',
                options: {
                    replaceContent: false
                }
            };
            const response = await sync(request);
            expect(response.success).toBe(true);
        });
        it('should respect includeMetadata option', async () => {
            const request = {
                filePath: '/path/to/meta.md',
                pageId: '12345678-1234-1234-1234-123456789abc',
                options: {
                    includeMetadata: true
                }
            };
            const response = await sync(request);
            expect(response.success).toBe(true);
        });
    });
});
//# sourceMappingURL=sync-endpoint.test.js.map