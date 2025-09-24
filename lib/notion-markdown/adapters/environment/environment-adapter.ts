/**
 * Environment Configuration Adapter
 *
 * Provides centralized and consistent access to environment variables
 * with type safety, validation, and configuration section management.
 */

import {
  IEnvironmentAdapter,
  NotionEnvironmentConfig,
  MarkdownEnvironmentConfig,
  SyncEnvironmentConfig
} from '../../core/interfaces/notion-adapter.js';

/**
 * Default environment adapter implementation
 * Provides type-safe access to environment variables with validation
 */
export class EnvironmentAdapter implements IEnvironmentAdapter {
  private readonly envSource: Record<string, string | undefined>;

  constructor(envSource: Record<string, string | undefined> = process.env) {
    this.envSource = envSource;
  }

  /**
   * Get environment variable with optional default value
   */
  get(key: string): string | undefined;
  get(key: string, defaultValue: string): string;
  get(key: string, defaultValue?: string): string | undefined {
    const value = this.envSource[key];
    return value !== undefined ? value : defaultValue;
  }

  /**
   * Get required environment variable (throws if not found)
   */
  getRequired(key: string): string {
    const value = this.envSource[key];
    if (value === undefined) {
      throw new Error(`Required environment variable '${key}' is not set`);
    }
    return value;
  }

  /**
   * Get string value with optional default
   */
  getString(key: string, defaultValue?: string): string | undefined {
    const value = this.envSource[key];
    return value !== undefined ? value : defaultValue;
  }

  /**
   * Get number value with optional default
   */
  getNumber(key: string, defaultValue?: number): number | undefined {
    const value = this.envSource[key];
    if (value === undefined) {
      return defaultValue;
    }
    const parsed = parseInt(value, 10);
    return isNaN(parsed) ? defaultValue : parsed;
  }

  /**
   * Get boolean value with optional default
   */
  getBoolean(key: string, defaultValue?: boolean): boolean | undefined {
    const value = this.envSource[key];
    if (value === undefined) {
      return defaultValue;
    }
    return value.toLowerCase() === 'true';
  }

  /**
   * Get string array value with optional default
   */
  getStringArray(key: string, defaultValue?: string[]): string[] | undefined {
    const value = this.envSource[key];
    if (value === undefined) {
      return defaultValue;
    }
    return value.split(',').map(item => item.trim()).filter(item => item.length > 0);
  }

  /**
   * Check if environment variable exists
   */
  has(key: string): boolean {
    return this.envSource[key] !== undefined;
  }

  /**
   * Validate required environment variables
   */
  validate(keys: string[]): { valid: boolean; missing: string[] } {
    const missing = keys.filter(key => !this.has(key));
    return {
      valid: missing.length === 0,
      missing
    };
  }

  /**
   * Get Notion-specific configuration
   */
  getNotionConfig(): NotionEnvironmentConfig {
    return {
      apiKey: this.getString('NOTION_API_KEY'),
      apiVersion: this.getString('NOTION_API_VERSION'),
      baseUrl: this.getString('NOTION_BASE_URL'),
      timeout: this.getNumber('NOTION_TIMEOUT'),
      retryAttempts: this.getNumber('NOTION_RETRY_ATTEMPTS'),
      retryDelay: this.getNumber('NOTION_RETRY_DELAY'),
      rateLimitingEnabled: this.getBoolean('NOTION_RATE_LIMITING') !== false,
      requestLoggingEnabled: this.getBoolean('NOTION_REQUEST_LOGGING') === true,
    };
  }

  /**
   * Get Markdown-specific configuration
   */
  getMarkdownConfig(): MarkdownEnvironmentConfig {
    return {
      preserveFormatting: this.getBoolean('MD_PRESERVE_FORMATTING') !== false,
      strictMarkdown: this.getBoolean('MD_STRICT_MODE') === true,
      maxFileSize: this.getNumber('MD_MAX_FILE_SIZE'),
      defaultCodeLanguage: this.getString('MD_DEFAULT_CODE_LANG'),
      enableTables: this.getBoolean('MD_ENABLE_TABLES') !== false,
      enableCheckboxes: this.getBoolean('MD_ENABLE_CHECKBOXES') !== false,
      imageHandling: this.getString('MD_IMAGE_HANDLING', 'embed'),
      unsupportedElements: this.getString('MD_UNSUPPORTED_ELEMENTS', 'convert_to_text'),
    };
  }

  /**
   * Get Sync-specific configuration
   */
  getSyncConfig(): SyncEnvironmentConfig {
    return {
      overwriteExisting: this.getBoolean('SYNC_OVERWRITE') === true,
      validateBeforeSync: this.getBoolean('SYNC_VALIDATE') !== false,
      dryRun: this.getBoolean('DRY_RUN') === true,
      createBackup: this.getBoolean('SYNC_CREATE_BACKUP') === true,
      batchSize: this.getNumber('BATCH_SIZE'),
      parallelUploads: this.getBoolean('SYNC_PARALLEL') === true,
      continueOnError: this.getBoolean('SYNC_CONTINUE_ON_ERROR') === true,
    };
  }


  /**
   * Create adapter with custom environment source (for testing)
   */
  static create(envSource?: Record<string, string | undefined>): EnvironmentAdapter {
    return new EnvironmentAdapter(envSource);
  }

  /**
   * Create adapter for testing with predefined values
   */
  static createForTesting(testEnv: Record<string, string>): EnvironmentAdapter {
    return new EnvironmentAdapter(testEnv);
  }

  /**
   * Validate core environment variables
   */
  validateCommon(): { valid: boolean; errors: string[]; warnings: string[] } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check for production concerns
    const apiKey = this.getString('NOTION_API_KEY');
    if (this.getString('NODE_ENV') === 'production' && !apiKey) {
      errors.push('NOTION_API_KEY is required in production');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }
}

/**
 * Default singleton instance
 */
export const defaultEnvironmentAdapter = new EnvironmentAdapter();