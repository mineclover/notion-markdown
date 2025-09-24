/**
 * APIConfiguration Model
 * 
 * Comprehensive configuration management for Notion API and markdown conversion settings.
 * 
 * Features:
 * - Secure API key handling with masking for logs
 * - Advanced retry policies with exponential backoff and jitter
 * - Comprehensive environment variable support
 * - Extensive validation with detailed error reporting
 * - Rate limiting and performance controls
 * - Security best practices enforcement
 * 
 * Usage:
 * ```typescript
 * // From environment variables
 * const config = APIConfig.fromEnvironment();
 * 
 * // Manual configuration
 * const config = new APIConfig({
 *   notion: { apiKey: 'secret_xxx...' },
 *   sync: { dryRun: true }
 * });
 * 
 * // Validate configuration
 * const validation = config.validate();
 * if (!validation.isValid) {
 *   console.error(validation.errors);
 * }
 * 
 * // Calculate retry delays
 * const delay = config.calculateRetryDelay(attempt);
 * ```
 */

export interface RetryPolicy {
  attempts: number;
  baseDelay: number;
  maxDelay: number;
  exponentialBackoff: boolean;
  jitterEnabled: boolean;
  retryOnStatusCodes: number[];
  retryOnNetworkError: boolean;
}

export interface NotionApiConfig {
  apiKey: string;
  apiVersion?: string;
  baseUrl?: string;
  timeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
  retryPolicy?: RetryPolicy;
  rateLimitingEnabled?: boolean;
  requestLoggingEnabled?: boolean;
}

export interface MarkdownConfig {
  preserveFormatting?: boolean;
  strictMarkdown?: boolean;
  maxFileSize?: number;
  defaultCodeLanguage?: string;
  enableTables?: boolean;
  enableCheckboxes?: boolean;
  imageHandling?: 'embed' | 'link' | 'skip';
  unsupportedElements?: 'skip' | 'convert_to_text' | 'error';
}

export interface SyncConfig {
  overwriteExisting?: boolean;
  validateBeforeSync?: boolean;
  dryRun?: boolean;
  createBackup?: boolean;
  batchSize?: number;
  parallelUploads?: boolean;
  continueOnError?: boolean;
}

export interface ValidationConfig {
  requireTitle?: boolean;
  maxFileSize?: number;
  strictMarkdown?: boolean;
  notionCompatibility?: boolean;
  validatePageAccess?: boolean;
  validateDatabaseSchema?: boolean;
}

export interface LoggingConfig {
  level: 'debug' | 'info' | 'warn' | 'error' | 'silent';
  enableFileLogging?: boolean;
  logFilePath?: string;
  enableConsoleLogging?: boolean;
  enableMetrics?: boolean;
  enablePerformanceTracking?: boolean;
}

export interface SecurityConfig {
  validateApiKey?: boolean;
  enableApiKeyMasking?: boolean;
  allowInsecureConnections?: boolean;
  validateSSLCertificates?: boolean;
  enableRequestSigning?: boolean;
}

export interface PerformanceConfig {
  enableCaching?: boolean;
  cacheMaxAge?: number;
  enableCompression?: boolean;
  maxConcurrentRequests?: number;
  requestTimeout?: number;
  enableRequestQueue?: boolean;
}

import { IEnvironmentAdapter } from '../interfaces/notion-adapter.js';

export interface APIConfiguration {
  notion: NotionApiConfig;
  markdown: MarkdownConfig;
  sync: SyncConfig;
  validation: ValidationConfig;
  logging: LoggingConfig;
  security: SecurityConfig;
  performance: PerformanceConfig;
}

export interface ConfigurationValidation {
  isValid: boolean;
  errors: ConfigurationError[];
  warnings: ConfigurationWarning[];
}

export interface ConfigurationError {
  field: string;
  message: string;
  severity: 'error' | 'warning';
  suggestion?: string;
}

export interface ConfigurationWarning extends ConfigurationError {
  severity: 'warning';
}

export class APIConfig {
  private config: APIConfiguration;
  private validated: boolean = false;
  private validationResult: ConfigurationValidation | null = null;

  constructor(config: Partial<APIConfiguration> = {}) {
    this.config = this.mergeWithDefaults(config);
  }

  /**
   * Get the complete configuration
   */
  public getConfig(): Readonly<APIConfiguration> {
    return { ...this.config };
  }

  /**
   * Get Notion API configuration
   */
  public getNotionConfig(): Readonly<NotionApiConfig> {
    return { ...this.config.notion };
  }

  /**
   * Get Markdown configuration
   */
  public getMarkdownConfig(): Readonly<MarkdownConfig> {
    return { ...this.config.markdown };
  }

  /**
   * Get Sync configuration
   */
  public getSyncConfig(): Readonly<SyncConfig> {
    return { ...this.config.sync };
  }

  /**
   * Get Validation configuration
   */
  public getValidationConfig(): Readonly<ValidationConfig> {
    return { ...this.config.validation };
  }

  /**
   * Get Logging configuration
   */
  public getLoggingConfig(): Readonly<LoggingConfig> {
    return { ...this.config.logging };
  }

  /**
   * Get Security configuration
   */
  public getSecurityConfig(): Readonly<SecurityConfig> {
    return { ...this.config.security };
  }

  /**
   * Get Performance configuration
   */
  public getPerformanceConfig(): Readonly<PerformanceConfig> {
    return { ...this.config.performance };
  }

  /**
   * Update configuration section
   */
  public updateConfig(updates: Partial<APIConfiguration>): void {
    this.config = {
      ...this.config,
      ...updates,
      notion: { ...this.config.notion, ...updates.notion },
      markdown: { ...this.config.markdown, ...updates.markdown },
      sync: { ...this.config.sync, ...updates.sync },
      validation: { ...this.config.validation, ...updates.validation },
      logging: { ...this.config.logging, ...updates.logging },
      security: { ...this.config.security, ...updates.security },
      performance: { ...this.config.performance, ...updates.performance },
    };
    
    this.validated = false;
    this.validationResult = null;
  }

  /**
   * Update Notion API key
   */
  public setNotionApiKey(apiKey: string): void {
    this.config.notion.apiKey = apiKey;
    this.validated = false;
  }

  /**
   * Validate the configuration
   */
  public validate(): ConfigurationValidation {
    if (this.validated && this.validationResult) {
      return this.validationResult;
    }

    const errors: ConfigurationError[] = [];
    const warnings: ConfigurationWarning[] = [];

    // Validate Notion API configuration
    this.validateNotionConfig(errors, warnings);

    // Validate Markdown configuration
    this.validateMarkdownConfig(errors, warnings);

    // Validate Sync configuration
    this.validateSyncConfig(errors, warnings);

    // Validate Performance configuration
    this.validatePerformanceConfig(errors, warnings);

    this.validationResult = {
      isValid: errors.length === 0,
      errors,
      warnings,
    };

    this.validated = true;
    return this.validationResult;
  }

  /**
   * Check if configuration is valid
   */
  public isValid(): boolean {
    return this.validate().isValid;
  }

  /**
   * Get masked configuration for logging (hides sensitive data)
   */
  public getMaskedConfig(): any {
    const masked = { ...this.config };
    
    if (this.config.security.enableApiKeyMasking) {
      masked.notion = {
        ...masked.notion,
        apiKey: this.maskApiKey(masked.notion.apiKey),
      };
    }

    return masked;
  }

  /**
   * Calculate retry delay with exponential backoff and jitter
   */
  public calculateRetryDelay(attempt: number): number {
    const policy = this.config.notion.retryPolicy;
    if (!policy) {
      return this.config.notion.retryDelay || 1000;
    }

    let delay = policy.baseDelay;

    if (policy.exponentialBackoff) {
      delay = policy.baseDelay * Math.pow(2, attempt - 1);
    }

    if (policy.jitterEnabled) {
      // Add random jitter up to 50% of delay
      const jitter = Math.random() * delay * 0.5;
      delay += jitter;
    }

    return Math.min(delay, policy.maxDelay);
  }

  /**
   * Check if status code should trigger retry
   */
  public shouldRetryOnStatusCode(statusCode: number): boolean {
    const policy = this.config.notion.retryPolicy;
    if (!policy) {
      return [429, 500, 502, 503, 504].includes(statusCode);
    }
    return policy.retryOnStatusCodes.includes(statusCode);
  }

  /**
   * Check if network error should trigger retry
   */
  public shouldRetryOnNetworkError(): boolean {
    const policy = this.config.notion.retryPolicy;
    return policy?.retryOnNetworkError ?? true;
  }

  /**
   * Validate environment variables are properly set
   */
  public static validateEnvironment(): { isValid: boolean; missingVars: string[]; warnings: string[] } {
    const required = ['NOTION_API_KEY'];
    const recommended = ['LOG_LEVEL', 'DRY_RUN'];
    
    const missingVars: string[] = [];
    const warnings: string[] = [];

    // Check required variables
    for (const variable of required) {
      if (!process.env[variable]) {
        missingVars.push(variable);
      }
    }

    // Check recommended variables
    for (const variable of recommended) {
      if (!process.env[variable]) {
        warnings.push(`Consider setting ${variable} for better configuration`);
      }
    }

    // Check API key format if present
    const apiKey = process.env.NOTION_API_KEY;
    if (apiKey && !/^(secret_[a-zA-Z0-9]{43}|ntn_[a-zA-Z0-9]+)$/.test(apiKey)) {
      warnings.push('NOTION_API_KEY format may be invalid - should start with "secret_" or "ntn_"');
    }

    return {
      isValid: missingVars.length === 0,
      missingVars,
      warnings,
    };
  }

  /**
   * Export configuration to JSON
   */
  public toJSON(): string {
    return JSON.stringify(this.getMaskedConfig(), null, 2);
  }

  /**
   * Create configuration from environment variables
   */
  public static fromEnvironment(): APIConfig {
    return new APIConfig({
      notion: {
        apiKey: process.env.NOTION_API_KEY || '',
        apiVersion: process.env.NOTION_API_VERSION,
        baseUrl: process.env.NOTION_BASE_URL,
        timeout: process.env.NOTION_TIMEOUT ? parseInt(process.env.NOTION_TIMEOUT) : undefined,
        retryAttempts: process.env.NOTION_RETRY_ATTEMPTS ? parseInt(process.env.NOTION_RETRY_ATTEMPTS) : undefined,
        retryDelay: process.env.NOTION_RETRY_DELAY ? parseInt(process.env.NOTION_RETRY_DELAY) : undefined,
        rateLimitingEnabled: process.env.NOTION_RATE_LIMITING !== 'false',
        requestLoggingEnabled: process.env.NOTION_REQUEST_LOGGING === 'true',
      },
      markdown: {
        preserveFormatting: process.env.MD_PRESERVE_FORMATTING !== 'false',
        strictMarkdown: process.env.MD_STRICT_MODE === 'true',
        maxFileSize: process.env.MD_MAX_FILE_SIZE ? parseInt(process.env.MD_MAX_FILE_SIZE) : undefined,
        defaultCodeLanguage: process.env.MD_DEFAULT_CODE_LANG,
        enableTables: process.env.MD_ENABLE_TABLES !== 'false',
        enableCheckboxes: process.env.MD_ENABLE_CHECKBOXES !== 'false',
        imageHandling: (process.env.MD_IMAGE_HANDLING as any) || 'embed',
        unsupportedElements: (process.env.MD_UNSUPPORTED_ELEMENTS as any) || 'convert_to_text',
      },
      sync: {
        overwriteExisting: process.env.SYNC_OVERWRITE === 'true',
        validateBeforeSync: process.env.SYNC_VALIDATE !== 'false',
        dryRun: process.env.DRY_RUN === 'true',
        createBackup: process.env.SYNC_CREATE_BACKUP === 'true',
        batchSize: process.env.BATCH_SIZE ? parseInt(process.env.BATCH_SIZE) : undefined,
        parallelUploads: process.env.SYNC_PARALLEL === 'true',
        continueOnError: process.env.SYNC_CONTINUE_ON_ERROR === 'true',
      },
      validation: {
        requireTitle: process.env.VALIDATE_REQUIRE_TITLE === 'true',
        maxFileSize: process.env.VALIDATE_MAX_FILE_SIZE ? parseInt(process.env.VALIDATE_MAX_FILE_SIZE) : undefined,
        strictMarkdown: process.env.VALIDATE_STRICT_MD === 'true',
        notionCompatibility: process.env.VALIDATE_NOTION_COMPAT !== 'false',
        validatePageAccess: process.env.VALIDATE_PAGE_ACCESS !== 'false',
        validateDatabaseSchema: process.env.VALIDATE_DB_SCHEMA === 'true',
      },
      logging: {
        level: (process.env.LOG_LEVEL as any) || 'info',
        enableFileLogging: process.env.ENABLE_FILE_LOGGING === 'true',
        logFilePath: process.env.LOG_FILE_PATH,
        enableConsoleLogging: process.env.ENABLE_CONSOLE_LOGGING !== 'false',
        enableMetrics: process.env.ENABLE_METRICS === 'true',
        enablePerformanceTracking: process.env.ENABLE_PERF_TRACKING === 'true',
      },
      security: {
        validateApiKey: process.env.SECURITY_VALIDATE_API_KEY !== 'false',
        enableApiKeyMasking: process.env.SECURITY_MASK_API_KEY !== 'false',
        allowInsecureConnections: process.env.SECURITY_ALLOW_INSECURE === 'true',
        validateSSLCertificates: process.env.SECURITY_VALIDATE_SSL !== 'false',
        enableRequestSigning: process.env.SECURITY_REQUEST_SIGNING === 'true',
      },
      performance: {
        enableCaching: process.env.PERF_ENABLE_CACHING !== 'false',
        cacheMaxAge: process.env.PERF_CACHE_MAX_AGE ? parseInt(process.env.PERF_CACHE_MAX_AGE) : undefined,
        enableCompression: process.env.PERF_ENABLE_COMPRESSION !== 'false',
        maxConcurrentRequests: process.env.PERF_MAX_CONCURRENT ? parseInt(process.env.PERF_MAX_CONCURRENT) : undefined,
        requestTimeout: process.env.PERF_REQUEST_TIMEOUT ? parseInt(process.env.PERF_REQUEST_TIMEOUT) : undefined,
        enableRequestQueue: process.env.PERF_ENABLE_QUEUE !== 'false',
      },
    });
  }

  /**
   * Create APIConfig from environment adapter
   */
  public static fromEnvironmentAdapter(envAdapter: IEnvironmentAdapter): APIConfig {
    const notionConfig = envAdapter.getNotionConfig();
    const markdownConfig = envAdapter.getMarkdownConfig();
    const syncConfig = envAdapter.getSyncConfig();

    return new APIConfig({
      notion: {
        apiKey: notionConfig.apiKey || '',
        apiVersion: notionConfig.apiVersion,
        baseUrl: notionConfig.baseUrl,
        timeout: notionConfig.timeout,
        retryAttempts: notionConfig.retryAttempts,
        retryDelay: notionConfig.retryDelay,
        rateLimitingEnabled: notionConfig.rateLimitingEnabled,
        requestLoggingEnabled: notionConfig.requestLoggingEnabled,
      },
      markdown: {
        preserveFormatting: markdownConfig.preserveFormatting,
        strictMarkdown: markdownConfig.strictMarkdown,
        maxFileSize: markdownConfig.maxFileSize,
        defaultCodeLanguage: markdownConfig.defaultCodeLanguage,
        enableTables: markdownConfig.enableTables,
        enableCheckboxes: markdownConfig.enableCheckboxes,
        imageHandling: markdownConfig.imageHandling as any,
        unsupportedElements: markdownConfig.unsupportedElements as any,
      },
      sync: {
        overwriteExisting: syncConfig.overwriteExisting,
        validateBeforeSync: syncConfig.validateBeforeSync,
        dryRun: syncConfig.dryRun,
        createBackup: syncConfig.createBackup,
        batchSize: syncConfig.batchSize,
        parallelUploads: syncConfig.parallelUploads,
        continueOnError: syncConfig.continueOnError,
      },
      validation: {
        requireTitle: envAdapter.getBoolean('VALIDATE_REQUIRE_TITLE') === true,
        maxFileSize: envAdapter.getNumber('VALIDATE_MAX_FILE_SIZE'),
        strictMarkdown: envAdapter.getBoolean('VALIDATE_STRICT_MD') === true,
        notionCompatibility: envAdapter.getBoolean('VALIDATE_NOTION_COMPAT') !== false,
        validatePageAccess: envAdapter.getBoolean('VALIDATE_PAGE_ACCESS') !== false,
        validateDatabaseSchema: envAdapter.getBoolean('VALIDATE_DB_SCHEMA') === true,
      },
      logging: {
        level: 'error' as any,
        enableFileLogging: false,
        logFilePath: undefined,
        enableConsoleLogging: true,
        enableMetrics: false,
        enablePerformanceTracking: false,
      },
      security: {
        validateApiKey: true,
        enableApiKeyMasking: true,
        allowInsecureConnections: false,
        validateSSLCertificates: true,
        enableRequestSigning: false,
      },
      performance: {
        enableCaching: true,
        cacheMaxAge: 300,
        enableCompression: true,
        maxConcurrentRequests: 3,
        requestTimeout: 30000,
        enableRequestQueue: true,
      },
    });
  }

  /**
   * Create configuration from JSON
   */
  public static fromJSON(json: string): APIConfig {
    try {
      const config = JSON.parse(json);
      return new APIConfig(config);
    } catch (error) {
      throw new Error(`Invalid JSON configuration: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Create configuration for testing
   */
  public static createTestConfig(overrides: Partial<APIConfiguration> = {}): APIConfig {
    return new APIConfig({
      notion: {
        apiKey: 'test_api_key',
        timeout: 5000,
        retryAttempts: 1,
      },
      sync: {
        dryRun: true,
        validateBeforeSync: true,
      },
      logging: {
        level: 'silent',
        enableConsoleLogging: false,
      },
      ...overrides,
    });
  }

  private mergeWithDefaults(config: Partial<APIConfiguration>): APIConfiguration {
    return {
      notion: {
        apiKey: '',
        apiVersion: '2022-06-28',
        baseUrl: 'https://api.notion.com',
        timeout: 30000,
        retryAttempts: 3,
        retryDelay: 1000,
        retryPolicy: {
          attempts: 3,
          baseDelay: 1000,
          maxDelay: 30000,
          exponentialBackoff: true,
          jitterEnabled: true,
          retryOnStatusCodes: [429, 500, 502, 503, 504],
          retryOnNetworkError: true,
        },
        rateLimitingEnabled: true,
        requestLoggingEnabled: false,
        ...config.notion,
      },
      markdown: {
        preserveFormatting: true,
        strictMarkdown: false,
        maxFileSize: 10 * 1024 * 1024, // 10MB
        defaultCodeLanguage: '',
        enableTables: true,
        enableCheckboxes: true,
        imageHandling: 'embed',
        unsupportedElements: 'convert_to_text',
        ...config.markdown,
      },
      sync: {
        overwriteExisting: false,
        validateBeforeSync: true,
        dryRun: false,
        createBackup: false,
        batchSize: 10,
        parallelUploads: false,
        continueOnError: false,
        ...config.sync,
      },
      validation: {
        requireTitle: false,
        maxFileSize: 10 * 1024 * 1024, // 10MB
        strictMarkdown: false,
        notionCompatibility: true,
        validatePageAccess: true,
        validateDatabaseSchema: false,
        ...config.validation,
      },
      logging: {
        level: 'info',
        enableFileLogging: false,
        enableConsoleLogging: true,
        enableMetrics: false,
        enablePerformanceTracking: false,
        ...config.logging,
      },
      security: {
        validateApiKey: true,
        enableApiKeyMasking: true,
        allowInsecureConnections: false,
        validateSSLCertificates: true,
        enableRequestSigning: false,
        ...config.security,
      },
      performance: {
        enableCaching: true,
        cacheMaxAge: 300000, // 5 minutes
        enableCompression: true,
        maxConcurrentRequests: 5,
        requestTimeout: 30000,
        enableRequestQueue: true,
        ...config.performance,
      },
    };
  }

  private validateNotionConfig(errors: ConfigurationError[], warnings: ConfigurationWarning[]): void {
    const notion = this.config.notion;

    // API Key validation
    if (!notion.apiKey) {
      errors.push({
        field: 'notion.apiKey',
        message: 'Notion API key is required',
        severity: 'error',
        suggestion: 'Set NOTION_API_KEY environment variable or provide apiKey in configuration',
      });
    } else if (notion.apiKey === 'test_api_key' && process.env.NODE_ENV === 'production') {
      errors.push({
        field: 'notion.apiKey',
        message: 'Test API key cannot be used in production',
        severity: 'error',
        suggestion: 'Set a valid production API key',
      });
    } else if (!/^(secret_[a-zA-Z0-9]{43}|ntn_[a-zA-Z0-9]+)$/.test(notion.apiKey) && notion.apiKey !== 'test_api_key') {
      warnings.push({
        field: 'notion.apiKey',
        message: 'API key format may be invalid',
        severity: 'warning',
        suggestion: 'Ensure API key follows the format: secret_[43 alphanumeric characters] or ntn_[alphanumeric characters]',
      });
    }

    // Timeout validation
    if (notion.timeout && notion.timeout < 1000) {
      warnings.push({
        field: 'notion.timeout',
        message: 'Very short timeout may cause request failures',
        severity: 'warning',
        suggestion: 'Consider using a timeout of at least 5000ms',
      });
    }

    if (notion.timeout && notion.timeout > 60000) {
      warnings.push({
        field: 'notion.timeout',
        message: 'Very long timeout may cause poor user experience',
        severity: 'warning',
        suggestion: 'Consider using a timeout of 30 seconds or less',
      });
    }

    // Retry attempts validation
    if (notion.retryAttempts && notion.retryAttempts > 10) {
      warnings.push({
        field: 'notion.retryAttempts',
        message: 'High retry attempts may cause slow performance',
        severity: 'warning',
        suggestion: 'Consider using 3-5 retry attempts',
      });
    }

    if (notion.retryAttempts && notion.retryAttempts < 1) {
      errors.push({
        field: 'notion.retryAttempts',
        message: 'Retry attempts must be at least 1',
        severity: 'error',
      });
    }

    // Retry policy validation
    if (notion.retryPolicy) {
      const policy = notion.retryPolicy;
      
      if (policy.attempts < 1 || policy.attempts > 20) {
        errors.push({
          field: 'notion.retryPolicy.attempts',
          message: 'Retry attempts must be between 1 and 20',
          severity: 'error',
        });
      }

      if (policy.baseDelay < 100) {
        warnings.push({
          field: 'notion.retryPolicy.baseDelay',
          message: 'Very short base delay may overwhelm the API',
          severity: 'warning',
          suggestion: 'Consider using at least 100ms base delay',
        });
      }

      if (policy.maxDelay < policy.baseDelay) {
        errors.push({
          field: 'notion.retryPolicy.maxDelay',
          message: 'Max delay must be greater than or equal to base delay',
          severity: 'error',
        });
      }

      if (policy.retryOnStatusCodes.length === 0) {
        warnings.push({
          field: 'notion.retryPolicy.retryOnStatusCodes',
          message: 'No status codes configured for retry',
          severity: 'warning',
          suggestion: 'Consider adding status codes like 429, 500, 502, 503, 504',
        });
      }
    }

    // Base URL validation
    if (notion.baseUrl && !notion.baseUrl.startsWith('https://')) {
      if (this.config.security.allowInsecureConnections) {
        warnings.push({
          field: 'notion.baseUrl',
          message: 'Using insecure HTTP connection',
          severity: 'warning',
          suggestion: 'Consider using HTTPS for better security',
        });
      } else {
        errors.push({
          field: 'notion.baseUrl',
          message: 'Base URL must use HTTPS',
          severity: 'error',
          suggestion: 'Use https:// instead of http://',
        });
      }
    }
  }

  private validateMarkdownConfig(errors: ConfigurationError[], warnings: ConfigurationWarning[]): void {
    const markdown = this.config.markdown;

    // File size validation
    if (markdown.maxFileSize && markdown.maxFileSize < 1024) {
      warnings.push({
        field: 'markdown.maxFileSize',
        message: 'Very small file size limit may reject valid files',
        severity: 'warning',
        suggestion: 'Consider a minimum of 1KB file size limit',
      });
    }

    if (markdown.maxFileSize && markdown.maxFileSize > 100 * 1024 * 1024) {
      warnings.push({
        field: 'markdown.maxFileSize',
        message: 'Large file size limit may cause performance issues',
        severity: 'warning',
        suggestion: 'Consider limiting file size to 10MB or less',
      });
    }
  }

  private validateSyncConfig(errors: ConfigurationError[], warnings: ConfigurationWarning[]): void {
    const sync = this.config.sync;

    // Batch size validation
    if (sync.batchSize && sync.batchSize > 100) {
      warnings.push({
        field: 'sync.batchSize',
        message: 'Large batch size may hit API rate limits',
        severity: 'warning',
        suggestion: 'Consider using batch size of 10-20',
      });
    }

    if (sync.batchSize && sync.batchSize < 1) {
      errors.push({
        field: 'sync.batchSize',
        message: 'Batch size must be at least 1',
        severity: 'error',
      });
    }
  }

  private validatePerformanceConfig(errors: ConfigurationError[], warnings: ConfigurationWarning[]): void {
    const performance = this.config.performance;

    // Concurrent requests validation
    if (performance.maxConcurrentRequests && performance.maxConcurrentRequests > 10) {
      warnings.push({
        field: 'performance.maxConcurrentRequests',
        message: 'High concurrent requests may hit API rate limits',
        severity: 'warning',
        suggestion: 'Consider limiting to 5 concurrent requests',
      });
    }

    // Cache validation
    if (performance.cacheMaxAge && performance.cacheMaxAge < 60000) {
      warnings.push({
        field: 'performance.cacheMaxAge',
        message: 'Short cache duration may reduce performance benefits',
        severity: 'warning',
        suggestion: 'Consider cache duration of at least 1 minute',
      });
    }
  }

  private maskApiKey(apiKey: string): string {
    if (!apiKey || apiKey.length < 10) {
      return '[MASKED]';
    }
    
    return apiKey.substring(0, 10) + '*'.repeat(apiKey.length - 10);
  }
}

export default APIConfig;