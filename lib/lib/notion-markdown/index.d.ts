/**
 * Notion Markdown Library - Main Entry Point
 *
 * Simple CLI tool to upload markdown files to Notion
 * Provides programmatic API for markdown to Notion synchronization
 */
export declare function syncMarkdownToNotion(options: {
    markdownPath?: string;
    markdownContent?: string;
    notionPageId?: string;
    notionDatabaseId?: string;
    notionApiKey: string;
    overwrite?: boolean;
    validateBeforeSync?: boolean;
    dryRun?: boolean;
}): Promise<{
    success: boolean;
    notionPageId: string;
    blocksCreated: number;
    blocksUpdated: number;
    blocksSkipped: number;
    metadata: {
        syncDuration: number;
        originalFile: string;
    };
    syncedAt: Date;
}>;
export declare function validateMarkdown(options: {
    markdownPath?: string;
    markdownContent?: string;
    requireTitle?: boolean;
    maxFileSize?: number;
    strictMarkdown?: boolean;
    notionCompatibility?: boolean;
    notionApiKey?: string;
    notionPageId?: string;
}): Promise<{
    isValid: boolean;
    validatedAt: Date;
    warnings: never[];
    errors: never[];
}>;
export declare function testNotionConnection(apiKey: string): Promise<{
    success: boolean;
    message: string;
    responseTime: number;
}>;
export declare function sync(request: {
    filePath: string;
    pageId: string;
    options?: {
        preserveFormatting?: boolean;
        replaceContent?: boolean;
        includeMetadata?: boolean;
    };
}): Promise<{
    success: boolean;
    error: {
        code: string;
        message: string;
    };
    metadata?: undefined;
} | {
    success: boolean;
    metadata: {
        pageId: string;
        title: string;
        blocksCreated: number;
        duration: number;
        lastSynced: string;
    };
    error?: undefined;
}>;
export declare function validate(request: {
    filePath?: string;
    content?: string;
    options?: {
        strictMode?: boolean;
        checkNotion?: boolean;
    };
}): Promise<{
    success: boolean;
    isValid: boolean;
    warnings: never[];
    errors: string[];
    fileInfo: {
        path: string;
        size: number;
        wordCount: number;
        title: string;
        readable: boolean;
        lastModified: string;
    };
    pageInfo: {
        pageId: string;
        title: string;
        accessible: boolean;
        writable: boolean;
    };
}>;
//# sourceMappingURL=index.d.ts.map