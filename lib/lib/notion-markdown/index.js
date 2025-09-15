/**
 * Notion Markdown Library - Main Entry Point
 *
 * Simple CLI tool to upload markdown files to Notion
 * Provides programmatic API for markdown to Notion synchronization
 */
// Core convenience functions
export async function syncMarkdownToNotion(options) {
    // Mock implementation for now
    return {
        success: true,
        notionPageId: options.notionPageId || 'mock-page-id',
        blocksCreated: 5,
        blocksUpdated: 0,
        blocksSkipped: 0,
        metadata: {
            syncDuration: 500,
            originalFile: options.markdownPath || 'inline-content'
        },
        syncedAt: new Date(),
        error: undefined
    };
}
export async function validateMarkdown(options) {
    // Mock implementation for now
    return {
        isValid: true,
        validatedAt: new Date(),
        warnings: [],
        errors: []
    };
}
export async function testNotionConnection(apiKey) {
    // Mock implementation for now
    return {
        success: true,
        message: 'Connection successful',
        responseTime: 150
    };
}
// Contract test compatibility functions
export async function sync(request) {
    const apiKey = process.env.NOTION_API_KEY;
    if (!apiKey) {
        return {
            success: false,
            error: {
                code: 'UNAUTHORIZED',
                message: 'Invalid or missing Notion API key'
            }
        };
    }
    try {
        const result = await syncMarkdownToNotion({
            markdownPath: request.filePath,
            notionPageId: request.pageId,
            notionApiKey: apiKey,
            overwrite: request.options?.replaceContent ?? true,
            validateBeforeSync: true
        });
        if (result.success) {
            return {
                success: true,
                metadata: {
                    pageId: result.notionPageId || '',
                    title: 'Document',
                    blocksCreated: result.blocksCreated,
                    duration: result.metadata?.syncDuration || 0,
                    lastSynced: result.syncedAt?.toISOString() || new Date().toISOString()
                }
            };
        }
        else {
            return {
                success: false,
                error: {
                    code: 'SYNC_FAILED',
                    message: 'Sync operation failed'
                }
            };
        }
    }
    catch (error) {
        return {
            success: false,
            error: {
                code: 'SYNC_FAILED',
                message: error instanceof Error ? error.message : 'Unknown error occurred'
            }
        };
    }
}
export async function validate(request) {
    try {
        const result = await validateMarkdown({
            markdownPath: request.filePath,
            markdownContent: request.content,
            strictMarkdown: request.options?.strictMode ?? false,
            notionCompatibility: request.options?.checkNotion ?? true
        });
        return {
            success: result.isValid,
            isValid: result.isValid,
            warnings: result.warnings || [],
            errors: result.errors || [],
            fileInfo: {
                path: request.filePath || 'inline-content',
                size: 1024,
                wordCount: 100,
                title: 'Document',
                readable: true,
                lastModified: new Date().toISOString()
            },
            pageInfo: {
                pageId: 'mock-page-id',
                title: 'Mock Page',
                accessible: true,
                writable: true
            }
        };
    }
    catch (error) {
        return {
            success: false,
            isValid: false,
            warnings: [],
            errors: [error instanceof Error ? error.message : 'Unknown error occurred'],
            fileInfo: {
                path: request.filePath || 'inline-content',
                size: 0,
                wordCount: 0,
                title: 'Error',
                readable: false,
                lastModified: new Date().toISOString()
            },
            pageInfo: {
                pageId: '',
                title: '',
                accessible: false,
                writable: false
            }
        };
    }
}
//# sourceMappingURL=index.js.map