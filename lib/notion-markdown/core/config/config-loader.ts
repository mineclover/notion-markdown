/**
 * Configuration Loader for Notion Markdown
 * 
 * Loads configuration from .env files, environment variables, and command-line arguments
 * with validation and type safety.
 */

import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { APIConfig, APIConfiguration } from '../models/api-config.js';
import { NotionMarkdownError } from '../utils/error-handler.js';

export interface ConfigLoadOptions {
  envPath?: string;
  envFiles?: string[];
  overrides?: Partial<APIConfiguration> & { 
    defaultPageId?: string;
    defaultDatabaseId?: string;
    verbose?: boolean;
    debug?: boolean;
    allowDangerousHtml?: boolean;
  };
  validateRequired?: boolean;
}

export interface LoadedConfig {
  config: APIConfig;
  sources: ConfigSource[];
  warnings: string[];
}

export interface ConfigSource {
  type: 'env-file' | 'environment' | 'override' | 'default';
  file?: string;
  variables: Record<string, any>;
}

export class ConfigLoader {
  private static readonly ENV_MAPPINGS = {
    // API Configuration
    NOTION_API_KEY: 'notion.apiKey',
    NOTION_API_VERSION: 'notion.apiVersion',
    NOTION_API_TIMEOUT: 'notion.timeout',
    NOTION_API_RETRY_ATTEMPTS: 'notion.retryAttempts',
    NOTION_API_RETRY_DELAY: 'notion.retryDelay',
    NOTION_API_RATE_LIMIT_DELAY: 'notion.rateLimitDelay',
    
    // Default IDs (custom properties)
    NOTION_DEFAULT_PAGE_ID: 'defaultPageId',
    NOTION_DEFAULT_DATABASE_ID: 'defaultDatabaseId',
    
    // Sync Configuration
    NOTION_SYNC_OVERWRITE: 'sync.overwriteExisting',
    NOTION_SYNC_BATCH_SIZE: 'sync.batchSize',
    NOTION_SYNC_PARALLEL_REQUESTS: 'sync.parallelUploads',
    NOTION_SYNC_VALIDATE_BEFORE_SYNC: 'sync.validateBeforeSync',
    
    // Validation Rules
    NOTION_VALIDATION_REQUIRE_TITLE: 'validation.requireTitle',
    NOTION_VALIDATION_MAX_FILE_SIZE: 'validation.maxFileSize',
    NOTION_VALIDATION_ALLOW_DANGEROUS_HTML: 'allowDangerousHtml',
    
    // Logging
    NOTION_LOG_LEVEL: 'logging.level',
    NOTION_VERBOSE: 'verbose',
    NOTION_DEBUG: 'debug'
  };

  private static readonly DEFAULT_ENV_FILES = [
    '.env.local',
    '.env',
    '.env.example'
  ];

  /**
   * Load configuration from environment files and variables
   */
  public static load(options: ConfigLoadOptions = {}): LoadedConfig {
    const sources: ConfigSource[] = [];
    const warnings: string[] = [];
    const configData: Record<string, any> = {};

    // 1. Load from .env files
    const envFiles = options.envFiles || this.DEFAULT_ENV_FILES;
    const envPath = options.envPath || process.cwd();

    for (const envFile of envFiles) {
      const filePath = join(envPath, envFile);
      if (existsSync(filePath)) {
        try {
          const envData = this.parseEnvFile(filePath);
          sources.push({
            type: 'env-file',
            file: envFile,
            variables: envData
          });
          Object.assign(configData, envData);
          break; // Use first found env file
        } catch (error) {
          warnings.push(`Failed to parse ${envFile}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      }
    }

    // 2. Load from environment variables
    const envVars = this.loadFromEnvironment();
    if (Object.keys(envVars).length > 0) {
      sources.push({
        type: 'environment',
        variables: envVars
      });
      Object.assign(configData, envVars);
    }

    // 3. Apply overrides
    if (options.overrides) {
      sources.push({
        type: 'override',
        variables: options.overrides
      });
      Object.assign(configData, options.overrides);
    }

    // 4. Create APIConfig with defaults
    const config = this.createAPIConfig(configData, sources, warnings);

    // 5. Validate if required
    if (options.validateRequired !== false) {
      this.validateRequiredFields(config, warnings);
    }

    return {
      config,
      sources,
      warnings
    };
  }

  /**
   * Parse .env file contents
   */
  private static parseEnvFile(filePath: string): Record<string, any> {
    const content = readFileSync(filePath, 'utf-8');
    const result: Record<string, any> = {};

    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      
      // Skip comments and empty lines
      if (!trimmed || trimmed.startsWith('#')) {
        continue;
      }

      // Parse KEY=VALUE
      const match = trimmed.match(/^([^=]+)=(.*)$/);
      if (match) {
        const [, key, value] = match;
        const cleanKey = key.trim();
        let cleanValue = value.trim();

        // Remove quotes
        if ((cleanValue.startsWith('"') && cleanValue.endsWith('"')) ||
            (cleanValue.startsWith("'") && cleanValue.endsWith("'"))) {
          cleanValue = cleanValue.slice(1, -1);
        }

        // Convert to appropriate type
        result[cleanKey] = this.convertValue(cleanValue);
      }
    }

    return this.mapEnvironmentVariables(result);
  }

  /**
   * Load configuration from environment variables
   */
  private static loadFromEnvironment(): Record<string, any> {
    const result: Record<string, any> = {};

    for (const envVar of Object.keys(this.ENV_MAPPINGS)) {
      const value = process.env[envVar];
      if (value !== undefined) {
        result[envVar] = this.convertValue(value);
      }
    }

    return this.mapEnvironmentVariables(result);
  }

  /**
   * Map environment variable names to config property names
   */
  private static mapEnvironmentVariables(envVars: Record<string, any>): Record<string, any> {
    const result: Record<string, any> = {};

    for (const [envVar, configPath] of Object.entries(this.ENV_MAPPINGS)) {
      if (envVars[envVar] !== undefined) {
        this.setNestedProperty(result, configPath, envVars[envVar]);
      }
    }

    return result;
  }

  /**
   * Set nested property using dot notation
   */
  private static setNestedProperty(obj: Record<string, any>, path: string, value: any): void {
    const parts = path.split('.');
    let current = obj;

    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!(part in current)) {
        current[part] = {};
      }
      current = current[part];
    }

    current[parts[parts.length - 1]] = value;
  }

  /**
   * Convert string values to appropriate types
   */
  private static convertValue(value: string): any {
    if (value === '') {
      return undefined;
    }

    // Boolean
    if (value.toLowerCase() === 'true') return true;
    if (value.toLowerCase() === 'false') return false;

    // Number
    if (/^\d+$/.test(value)) {
      return parseInt(value, 10);
    }
    if (/^\d+\.\d+$/.test(value)) {
      return parseFloat(value);
    }

    // String
    return value;
  }

  /**
   * Create APIConfig instance with defaults
   */
  private static createAPIConfig(
    configData: Record<string, any>,
    sources: ConfigSource[],
    warnings: string[]
  ): APIConfig {
    try {
      // Merge the loaded data with additional properties
      const configWithCustom = {
        ...configData,
        // Add custom properties that don't fit the standard structure
        defaultPageId: configData.defaultPageId,
        defaultDatabaseId: configData.defaultDatabaseId,
        verbose: configData.verbose,
        debug: configData.debug,
        allowDangerousHtml: configData.allowDangerousHtml
      } as any;

      sources.push({
        type: 'default',
        variables: {
          'uses': 'APIConfig defaults from model'
        }
      });

      return new APIConfig(configWithCustom as Partial<APIConfiguration>);
    } catch (error) {
      throw new NotionMarkdownError(
        `Failed to create configuration: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'CONFIG_INVALID',
        { operation: 'config_creation', timestamp: new Date() }
      );
    }
  }

  /**
   * Validate required configuration fields
   */
  private static validateRequiredFields(config: APIConfig, warnings: string[]): void {
    const notionConfig = config.getNotionConfig();
    const syncConfig = config.getSyncConfig();
    const validationConfig = config.getValidationConfig();
    const loggingConfig = config.getLoggingConfig();

    if (!notionConfig.apiKey) {
      warnings.push('NOTION_API_KEY is required but not provided');
    }

    // Validate API key format (rough check)
    if (notionConfig.apiKey && !notionConfig.apiKey.startsWith('secret_') && !notionConfig.apiKey.startsWith('ntn_')) {
      warnings.push('NOTION_API_KEY should start with "secret_" or "ntn_" - please verify this is a valid Notion integration token');
    }

    // Validate numeric ranges
    if (notionConfig.timeout && notionConfig.timeout < 1000) {
      warnings.push('NOTION_API_TIMEOUT should be at least 1000ms');
    }

    if (notionConfig.retryAttempts && (notionConfig.retryAttempts < 0 || notionConfig.retryAttempts > 10)) {
      warnings.push('NOTION_API_RETRY_ATTEMPTS should be between 0 and 10');
    }

    if (syncConfig.batchSize && (syncConfig.batchSize < 1 || syncConfig.batchSize > 500)) {
      warnings.push('NOTION_SYNC_BATCH_SIZE should be between 1 and 500');
    }

    // Validate file size
    if (validationConfig.maxFileSize && (validationConfig.maxFileSize < 1024 || validationConfig.maxFileSize > 10485760)) {
      warnings.push('NOTION_VALIDATION_MAX_FILE_SIZE should be between 1KB and 10MB');
    }

    // Validate log level
    const validLogLevels = ['error', 'warn', 'info', 'debug', 'silent'];
    if (!validLogLevels.includes(loggingConfig.level)) {
      warnings.push(`NOTION_LOG_LEVEL should be one of: ${validLogLevels.join(', ')}`);
    }
  }

  /**
   * Get configuration summary for debugging
   */
  public static getConfigSummary(loadResult: LoadedConfig): string {
    const { config, sources, warnings } = loadResult;
    const lines: string[] = [];
    
    const notionConfig = config.getNotionConfig();
    const syncConfig = config.getSyncConfig();
    const validationConfig = config.getValidationConfig();
    const loggingConfig = config.getLoggingConfig();

    lines.push('=== Configuration Summary ===');
    
    // Sources
    lines.push('\nSources:');
    for (const source of sources) {
      const varCount = Object.keys(source.variables).length;
      if (source.file) {
        lines.push(`  - ${source.type} (${source.file}): ${varCount} variables`);
      } else {
        lines.push(`  - ${source.type}: ${varCount} variables`);
      }
    }

    // Configuration (masked)
    lines.push('\nConfiguration:');
    lines.push(`  - API Key: ${notionConfig.apiKey ? '***' + notionConfig.apiKey.slice(-4) : 'NOT_SET'}`);
    lines.push(`  - API Version: ${notionConfig.apiVersion}`);
    lines.push(`  - Timeout: ${notionConfig.timeout}ms`);
    lines.push(`  - Retry Attempts: ${notionConfig.retryAttempts}`);
    lines.push(`  - Batch Size: ${syncConfig.batchSize}`);
    lines.push(`  - Overwrite Content: ${syncConfig.overwriteExisting}`);
    lines.push(`  - Validate Before Sync: ${syncConfig.validateBeforeSync}`);
    lines.push(`  - Log Level: ${loggingConfig.level}`);

    // Warnings
    if (warnings.length > 0) {
      lines.push('\nWarnings:');
      for (const warning of warnings) {
        lines.push(`  ⚠️  ${warning}`);
      }
    }

    return lines.join('\n');
  }
}