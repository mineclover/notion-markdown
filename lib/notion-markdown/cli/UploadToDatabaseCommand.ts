/**
 * UploadToDatabaseCommand
 *
 * CLI command for uploading markdown files to Notion databases with frontmatter property mapping
 */

import { readFile } from 'fs/promises';
import { DatabaseService } from '../services/database/DatabaseService.js';
import { DatabaseValidator } from '../services/database/DatabaseValidator.js';
import { APIConfig } from '../core/models/api-config.js';
import { Logger } from '../core/utils/logger.js';

export interface UploadToDatabaseOptions {
  file: string;
  databaseId: string;
  apiKey?: string;
  dryRun?: boolean;
  validateOnly?: boolean;
  propertyMappings?: Record<string, string>;
  format?: 'simple' | 'json' | 'structured' | 'compact';
  verbose?: boolean;
  debug?: boolean;
}

export interface UploadToDatabaseResult {
  success: boolean;
  message: string;
  pageId?: string;
  pageUrl?: string;
  validationErrors?: string[];
  warnings?: string[];
  metadata?: {
    filename: string;
    databaseId: string;
    frontmatterProperties: number;
    contentBlocks: number;
    uploadedAt?: Date;
  };
  dryRunPreview?: {
    properties: Record<string, any>;
    blocksCount: number;
    validationSummary: string;
  };
}

export class UploadToDatabaseCommand {
  private databaseService: DatabaseService;
  private validator: DatabaseValidator;
  private logger: Logger;

  constructor(apiKey: string, options: { debug?: boolean; verbose?: boolean } = {}) {
    const config = APIConfig.fromEnvironment();
    config.setNotionApiKey(apiKey);

    this.databaseService = new DatabaseService({
      apiKey,
      enableLogging: options.debug || options.verbose,
    });

    this.validator = new DatabaseValidator(config);

    this.logger = Logger.configure({
      level: options.debug ? 'debug' : options.verbose ? 'info' : 'warn',
      format: options.debug ? 'structured' : 'simple',
      enableColors: true,
    });
  }

  /**
   * Execute the upload command
   */
  public async execute(options: UploadToDatabaseOptions): Promise<UploadToDatabaseResult> {
    const startTime = Date.now();

    try {
      this.logger.info('Starting database upload', {
        file: options.file,
        databaseId: options.databaseId,
        dryRun: options.dryRun,
        validateOnly: options.validateOnly,
      });

      // Step 1: Read markdown file
      const markdownContent = await this.readMarkdownFile(options.file);

      // Step 2: Validate if required
      if (options.validateOnly || options.dryRun) {
        const validationResult = await this.validator.validateDatabaseUpload(
          markdownContent,
          options.databaseId,
          {
            validateFrontmatter: true,
            validateSchema: true,
            validatePropertyTypes: true,
            validateRequiredProperties: true,
            allowUnknownProperties: false,
          },
          {
            filename: options.file,
            databaseId: options.databaseId,
            propertyMappings: options.propertyMappings,
          }
        );

        if (options.validateOnly) {
          return this.formatValidationResult(validationResult, options);
        }

        // Continue with upload if validation passes or has only warnings
        if (!validationResult.isValid && validationResult.databaseErrors.hasErrors()) {
          return this.formatValidationResult(validationResult, options);
        }
      }

      // Step 3: Upload to database
      const uploadResult = await this.databaseService.uploadToDatabase({
        databaseId: options.databaseId,
        markdownContent,
        filename: options.file,
        propertyMappings: options.propertyMappings,
        validateOnly: options.validateOnly,
        dryRun: options.dryRun,
      });

      // Step 4: Format result
      return this.formatUploadResult(uploadResult, options, Date.now() - startTime);

    } catch (error) {
      this.logger.error('Upload command failed', {
        file: options.file,
        databaseId: options.databaseId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      return {
        success: false,
        message: `Upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        metadata: {
          filename: options.file,
          databaseId: options.databaseId,
          frontmatterProperties: 0,
          contentBlocks: 0,
        },
      };
    }
  }

  /**
   * Read markdown file
   */
  private async readMarkdownFile(filePath: string): Promise<string> {
    try {
      const content = await readFile(filePath, 'utf-8');
      if (content.trim().length === 0) {
        throw new Error('File is empty');
      }
      return content;
    } catch (error) {
      if ((error as any)?.code === 'ENOENT') {
        throw new Error(`File not found: ${filePath}`);
      }
      if ((error as any)?.code === 'EACCES') {
        throw new Error(`Permission denied: ${filePath}`);
      }
      throw error;
    }
  }

  /**
   * Format validation result
   */
  private formatValidationResult(
    validationResult: any,
    options: UploadToDatabaseOptions
  ): UploadToDatabaseResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Convert validation errors
    if (validationResult.databaseErrors) {
      for (const error of validationResult.databaseErrors.getByType('error')) {
        errors.push(error.getFormattedMessage());
      }

      for (const warning of validationResult.databaseErrors.getByType('warning')) {
        warnings.push(warning.getFormattedMessage());
      }
    }

    // Add standard validation errors
    if (validationResult.errors) {
      for (const error of validationResult.errors) {
        errors.push(error.message);
      }
    }

    if (validationResult.warnings) {
      for (const warning of validationResult.warnings) {
        warnings.push(warning.message);
      }
    }

    const isValid = errors.length === 0;
    const summary = this.createValidationSummary(validationResult, isValid, errors, warnings);

    return {
      success: isValid,
      message: isValid ? 'Validation passed' : 'Validation failed',
      validationErrors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
      metadata: {
        filename: options.file,
        databaseId: options.databaseId,
        frontmatterProperties: validationResult.frontmatterValidation?.properties
          ? Object.keys(validationResult.frontmatterValidation.properties).length
          : 0,
        contentBlocks: 0, // Not available in validation
      },
      dryRunPreview: options.dryRun
        ? {
            properties: validationResult.frontmatterValidation?.properties || {},
            blocksCount: 0,
            validationSummary: summary,
          }
        : undefined,
    };
  }

  /**
   * Format upload result
   */
  private formatUploadResult(
    uploadResult: any,
    options: UploadToDatabaseOptions,
    duration: number
  ): UploadToDatabaseResult {
    if (!uploadResult.success) {
      const errors: string[] = [];

      // Extract error messages
      if (uploadResult.validationErrors) {
        for (const error of uploadResult.validationErrors.getAll()) {
          errors.push(error.getFormattedMessage());
        }
      }

      return {
        success: false,
        message: 'Upload failed',
        validationErrors: errors.length > 0 ? errors : ['Unknown error occurred'],
        metadata: uploadResult.metadata,
      };
    }

    // Success result
    const warnings: string[] = [];
    if (uploadResult.validationErrors) {
      for (const warning of uploadResult.validationErrors.getBySeverity('warning')) {
        warnings.push(warning.getFormattedMessage());
      }
    }

    const result: UploadToDatabaseResult = {
      success: true,
      message: options.dryRun ? 'Dry run completed successfully' : 'Upload completed successfully',
      metadata: {
        ...uploadResult.metadata,
        uploadedAt: new Date(),
      },
    };

    if (uploadResult.page) {
      result.pageId = uploadResult.page.getId();
      result.pageUrl = uploadResult.page.getUrl();
    }

    if (warnings.length > 0) {
      result.warnings = warnings;
    }

    if (options.dryRun && uploadResult.dryRunPreview) {
      result.dryRunPreview = {
        properties: uploadResult.dryRunPreview.properties,
        blocksCount: uploadResult.dryRunPreview.blocks.length,
        validationSummary: this.createValidationSummary(
          uploadResult.dryRunPreview.validation,
          true,
          [],
          warnings
        ),
      };
    }

    this.logger.info('Upload completed', {
      success: true,
      pageId: result.pageId,
      duration,
      warnings: warnings.length,
    });

    return result;
  }

  /**
   * Create validation summary
   */
  private createValidationSummary(
    validationResult: any,
    isValid: boolean,
    errors: string[],
    warnings: string[]
  ): string {
    const parts: string[] = [];

    if (isValid) {
      parts.push('✅ All validations passed');
    } else {
      parts.push(`❌ ${errors.length} validation error${errors.length !== 1 ? 's' : ''}`);
    }

    if (warnings.length > 0) {
      parts.push(`⚠️ ${warnings.length} warning${warnings.length !== 1 ? 's' : ''}`);
    }

    // Add property summary
    if (validationResult.frontmatterValidation?.properties) {
      const propCount = Object.keys(validationResult.frontmatterValidation.properties).length;
      parts.push(`📝 ${propCount} frontmatter propert${propCount !== 1 ? 'ies' : 'y'}`);
    }

    // Add schema summary
    if (validationResult.schemaValidation) {
      if (validationResult.schemaValidation.missingProperties?.length > 0) {
        parts.push(
          `🚫 ${validationResult.schemaValidation.missingProperties.length} missing required propert${validationResult.schemaValidation.missingProperties.length !== 1 ? 'ies' : 'y'}`
        );
      }

      if (validationResult.schemaValidation.extraProperties?.length > 0) {
        parts.push(
          `❓ ${validationResult.schemaValidation.extraProperties.length} unknown propert${validationResult.schemaValidation.extraProperties.length !== 1 ? 'ies' : 'y'}`
        );
      }
    }

    return parts.join(' | ');
  }

  /**
   * Display formatted result
   */
  public displayResult(result: UploadToDatabaseResult, options: UploadToDatabaseOptions): void {
    const format = options.format || 'simple';

    switch (format) {
      case 'json':
        console.log(JSON.stringify(result, null, 2));
        break;

      case 'structured':
        this.displayStructuredResult(result, options);
        break;

      case 'compact':
        this.displayCompactResult(result, options);
        break;

      default:
        this.displaySimpleResult(result, options);
        break;
    }
  }

  /**
   * Display simple result format
   */
  private displaySimpleResult(result: UploadToDatabaseResult, options: UploadToDatabaseOptions): void {
    if (result.success) {
      console.log(`✅ ${result.message}`);

      if (result.pageId) {
        console.log(`📄 Page ID: ${result.pageId}`);
        console.log(`🔗 Page URL: ${result.pageUrl}`);
      }

      if (result.dryRunPreview) {
        console.log(`📝 Would create ${result.dryRunPreview.blocksCount} blocks`);
        console.log(`🏷️ Properties: ${Object.keys(result.dryRunPreview.properties).length}`);
      }

      if (result.metadata) {
        console.log(`📊 Properties: ${result.metadata.frontmatterProperties}`);
        console.log(`📄 Content blocks: ${result.metadata.contentBlocks}`);
      }
    } else {
      console.log(`❌ ${result.message}`);
    }

    // Show warnings
    if (result.warnings && result.warnings.length > 0) {
      console.log('\n⚠️ Warnings:');
      result.warnings.forEach(warning => {
        console.log(`  ${warning}`);
      });
    }

    // Show errors
    if (result.validationErrors && result.validationErrors.length > 0) {
      console.log('\n❌ Validation Errors:');
      result.validationErrors.forEach(error => {
        console.log(`  ${error}`);
      });
    }
  }

  /**
   * Display structured result format
   */
  private displayStructuredResult(result: UploadToDatabaseResult, options: UploadToDatabaseOptions): void {
    console.log('📋 Upload Result Summary');
    console.log('========================');

    console.log(`Status: ${result.success ? '✅ Success' : '❌ Failed'}`);
    console.log(`Message: ${result.message}`);

    if (result.metadata) {
      console.log('\n📊 Metadata:');
      console.log(`  File: ${result.metadata.filename}`);
      console.log(`  Database: ${result.metadata.databaseId}`);
      console.log(`  Frontmatter Properties: ${result.metadata.frontmatterProperties}`);
      console.log(`  Content Blocks: ${result.metadata.contentBlocks}`);
      if (result.metadata.uploadedAt) {
        console.log(`  Uploaded At: ${result.metadata.uploadedAt.toISOString()}`);
      }
    }

    if (result.pageId) {
      console.log('\n📄 Page Details:');
      console.log(`  Page ID: ${result.pageId}`);
      console.log(`  Page URL: ${result.pageUrl}`);
    }

    if (result.dryRunPreview) {
      console.log('\n🔍 Dry Run Preview:');
      console.log(`  Content Blocks: ${result.dryRunPreview.blocksCount}`);
      console.log(`  Properties: ${Object.keys(result.dryRunPreview.properties).length}`);
      console.log(`  Validation: ${result.dryRunPreview.validationSummary}`);

      if (options.verbose && Object.keys(result.dryRunPreview.properties).length > 0) {
        console.log('\n  📝 Properties Preview:');
        for (const [key, value] of Object.entries(result.dryRunPreview.properties)) {
          const displayValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
          console.log(`    ${key}: ${displayValue}`);
        }
      }
    }

    if (result.warnings && result.warnings.length > 0) {
      console.log('\n⚠️ Warnings:');
      result.warnings.forEach((warning, index) => {
        console.log(`  ${index + 1}. ${warning}`);
      });
    }

    if (result.validationErrors && result.validationErrors.length > 0) {
      console.log('\n❌ Validation Errors:');
      result.validationErrors.forEach((error, index) => {
        console.log(`  ${index + 1}. ${error}`);
      });
    }
  }

  /**
   * Display compact result format
   */
  private displayCompactResult(result: UploadToDatabaseResult, options: UploadToDatabaseOptions): void {
    const statusIcon = result.success ? '✅' : '❌';
    const warningCount = result.warnings?.length || 0;
    const errorCount = result.validationErrors?.length || 0;

    let summary = `${statusIcon} ${result.message}`;

    if (result.metadata) {
      summary += ` | 📝 ${result.metadata.frontmatterProperties} props`;
      summary += ` | 📄 ${result.metadata.contentBlocks} blocks`;
    }

    if (warningCount > 0) {
      summary += ` | ⚠️ ${warningCount}`;
    }

    if (errorCount > 0) {
      summary += ` | ❌ ${errorCount}`;
    }

    if (result.pageId) {
      summary += ` | 🆔 ${result.pageId}`;
    }

    console.log(summary);

    // Show errors even in compact mode
    if (result.validationErrors && result.validationErrors.length > 0) {
      result.validationErrors.forEach(error => {
        console.log(`  ❌ ${error}`);
      });
    }
  }

  /**
   * Create command with API key
   */
  public static create(apiKey: string, options: { debug?: boolean; verbose?: boolean } = {}): UploadToDatabaseCommand {
    return new UploadToDatabaseCommand(apiKey, options);
  }
}

export default UploadToDatabaseCommand;