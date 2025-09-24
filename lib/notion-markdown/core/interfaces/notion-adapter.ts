/**
 * Notion SDK Adapter Interface
 *
 * This interface allows us to support multiple Notion SDKs by providing
 * a common abstraction layer. This makes it easy to add new SDK support
 * without changing the core business logic.
 */

export interface NotionPage {
  id: string;
  title?: string;
  url?: string;
  createdTime?: string;
  lastEditedTime?: string;
  properties?: Record<string, any>;
}

export interface NotionDatabase {
  id: string;
  title: string;
  properties: Record<string, any>;
  url?: string;
  createdTime?: string;
  lastEditedTime?: string;
}

export interface NotionBlock {
  id?: string;
  type: string;
  content: any;
  children?: NotionBlock[];
}

export interface NotionAdapterOptions {
  apiKey: string;
  apiVersion?: string;
  timeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
}

/**
 * Core interface that all Notion SDK adapters must implement
 */
/**
 * Environment configuration adapter interface
 * Provides centralized and consistent access to environment variables
 */
export interface IEnvironmentAdapter {
  // Core environment access
  get(key: string): string | undefined;
  get(key: string, defaultValue: string): string;
  getRequired(key: string): string;

  // Type-safe getters
  getString(key: string, defaultValue?: string): string | undefined;
  getNumber(key: string, defaultValue?: number): number | undefined;
  getBoolean(key: string, defaultValue?: boolean): boolean | undefined;
  getStringArray(key: string, defaultValue?: string[]): string[] | undefined;

  // Validation and checking
  has(key: string): boolean;
  validate(keys: string[]): { valid: boolean; missing: string[] };
  
  // Configuration sections
  getNotionConfig(): NotionEnvironmentConfig;
  getMarkdownConfig(): MarkdownEnvironmentConfig;
  getSyncConfig(): SyncEnvironmentConfig;
}

/**
 * Environment configuration sections
 */
export interface NotionEnvironmentConfig {
  apiKey?: string;
  apiVersion?: string;
  baseUrl?: string;
  timeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
  rateLimitingEnabled?: boolean;
  requestLoggingEnabled?: boolean;
}

export interface MarkdownEnvironmentConfig {
  preserveFormatting?: boolean;
  strictMarkdown?: boolean;
  maxFileSize?: number;
  defaultCodeLanguage?: string;
  enableTables?: boolean;
  enableCheckboxes?: boolean;
  imageHandling?: string;
  unsupportedElements?: string;
}

export interface SyncEnvironmentConfig {
  overwriteExisting?: boolean;
  validateBeforeSync?: boolean;
  dryRun?: boolean;
  createBackup?: boolean;
  batchSize?: number;
  parallelUploads?: boolean;
  continueOnError?: boolean;
}


export interface INotionAdapter {
  // Connection management
  testConnection(): Promise<{ success: boolean; responseTime?: number; message?: string }>;

  // Page operations
  getPage(pageId: string): Promise<NotionPage>;
  createPage(data: {
    parent: { page_id: string } | { database_id: string };
    properties?: Record<string, any>;
    children?: NotionBlock[];
  }): Promise<NotionPage>;
  updatePage(pageId: string, data: {
    properties?: Record<string, any>;
    archived?: boolean;
  }): Promise<NotionPage>;

  // Block operations
  getPageBlocks(pageId: string): Promise<NotionBlock[]>;
  appendBlocks(pageId: string, blocks: NotionBlock[]): Promise<void>;

  // Database operations
  getDatabase(databaseId: string): Promise<NotionDatabase>;
  queryDatabase(databaseId: string, query?: any): Promise<NotionPage[]>;

  // Search operations
  search(query: string, options?: any): Promise<NotionPage[]>;
}

/**
 * Factory interface for creating Notion adapters
 */
export interface INotionAdapterFactory {
  createAdapter(options: NotionAdapterOptions): INotionAdapter;
  getSupportedVersions(): string[];
  getAdapterName(): string;
}