/**
 * ValidateDatabaseCommand
 *
 * CLI command for validating markdown files against Notion database schemas
 */

import { readFile } from 'fs/promises';
import { DatabaseValidator } from '../services/database/DatabaseValidator.js';
import { FrontmatterParser } from '../services/markdown/frontmatter-parser.js';
import { DatabaseService } from '../services/database/DatabaseService.js';
import { APIConfig } from '../core/models/api-config.js';
import { Logger } from '../core/utils/logger.js';

export interface ValidateDatabaseOptions {
  file: string;
  databaseId: string;
  apiKey?: string;
  strictMode?: boolean;
  checkSchema?: boolean;
  checkFrontmatter?: boolean;
  checkProperties?: boolean;
  format?: 'simple' | 'json' | 'structured' | 'compact';
  verbose?: boolean;
  debug?: boolean;
}

export interface ValidateDatabaseResult {
  success: boolean;
  isValid: boolean;
  message: string;
  validationErrors?: string[];
  validationWarnings?: string[];
  schemaValidation?: {
    isValid: boolean;
    missingProperties?: string[];
    extraProperties?: string[];
    typeErrors?: string[];
  };
  frontmatterValidation?: {
    isValid: boolean;
    syntaxErrors?: string[];
    propertyCount: number;
    inferredTypes: Record<string, string>;
  };
  databaseInfo?: {
    id: string;
    title: string;
    propertyCount: number;
    requiredProperties: string[];
  };
  suggestions?: Array<{
    type: string;
    message: string;
    example?: string;
  }>;
  metadata?: {
    filename: string;
    databaseId: string;
    validationDuration: number;
    validatedAt: Date;
  };
}

export class ValidateDatabaseCommand {
  private databaseService: DatabaseService;
  private validator: DatabaseValidator;
  private frontmatterParser: FrontmatterParser;
  private logger: Logger;

  constructor(apiKey: string, options: { debug?: boolean; verbose?: boolean } = {}) {
    const config = APIConfig.fromEnvironment();
    config.setNotionApiKey(apiKey);

    this.databaseService = new DatabaseService({
      apiKey,
      enableLogging: options.debug || options.verbose,
    });

    this.validator = new DatabaseValidator(config);

    this.frontmatterParser = new FrontmatterParser({
      strictYamlParsing: true,
      validateAgainstSchema: true,
      autoTypeInference: true,
      allowUnknownProperties: false,
    });

    this.logger = Logger.configure({
      level: options.debug ? 'debug' : options.verbose ? 'info' : 'warn',
      format: options.debug ? 'structured' : 'simple',
      enableColors: true,
    });
  }

  /**
   * Execute the validation command
   */
  public async execute(options: ValidateDatabaseOptions): Promise<ValidateDatabaseResult> {
    const startTime = Date.now();

    try {
      this.logger.info('Starting database validation', {
        file: options.file,
        databaseId: options.databaseId,
        strictMode: options.strictMode,
      });

      // Step 1: Read markdown file
      const markdownContent = await this.readMarkdownFile(options.file);

      // Step 2: Get database schema if needed
      let databaseSchema;
      let databaseInfo;
      if (options.checkSchema !== false) {
        try {
          databaseSchema = await this.databaseService.getDatabaseSchema(options.databaseId);
          databaseInfo = {
            id: databaseSchema.id,
            title: databaseSchema.title,
            propertyCount: databaseSchema.getPropertyNames().length,
            requiredProperties: databaseSchema.getRequiredPropertyNames(),
          };
          this.frontmatterParser.setDatabaseSchema(databaseSchema);
        } catch (error) {
          this.logger.warn('Could not fetch database schema', {
            databaseId: options.databaseId,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }

      // Step 3: Parse frontmatter if requested
      let frontmatterValidation;
      if (options.checkFrontmatter !== false) {
        const parseResult = this.frontmatterParser.parseFrontmatterContent(markdownContent, options.file);

        frontmatterValidation = {
          isValid: parseResult.success,
          syntaxErrors: parseResult.errors.map(e => e.message),
          propertyCount: Object.keys(parseResult.databaseProperties).length,
          inferredTypes: parseResult.inferredTypes,
        };
      }

      // Step 4: Perform comprehensive validation
      const validationResult = await this.validator.validateDatabaseUpload(
        markdownContent,
        options.databaseId,
        {
          validateFrontmatter: options.checkFrontmatter !== false,
          validateSchema: options.checkSchema !== false,
          validatePropertyTypes: options.checkProperties !== false,
          validateRequiredProperties: options.strictMode === true,
          allowUnknownProperties: options.strictMode !== true,
        },
        {
          filename: options.file,
          databaseId: options.databaseId,
          strictMode: options.strictMode,
        }
      );

      // Step 5: Extract validation details
      const errors: string[] = [];
      const warnings: string[] = [];
      const suggestions: Array<{ type: string; message: string; example?: string }> = [];

      // Process database validation errors
      if (validationResult.databaseErrors) {
        for (const error of validationResult.databaseErrors.getBySeverity('error')) {
          errors.push(error.getFormattedMessage());
        }

        for (const warning of validationResult.databaseErrors.getBySeverity('warning')) {
          warnings.push(warning.getFormattedMessage());
        }

        // Extract suggestions from errors
        for (const error of validationResult.databaseErrors.getAll()) {
          if (error.suggestions && error.suggestions.length > 0) {
            for (const suggestion of error.suggestions) {
              suggestions.push({
                type: suggestion.action || 'suggestion',
                message: suggestion.description,
                example: suggestion.example,
              });
            }
          }
        }
      }

      // Process standard validation errors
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

      // Step 6: Extract schema validation details
      let schemaValidation;
      if (validationResult.schemaValidation) {
        schemaValidation = {
          isValid: validationResult.schemaValidation.isValid,
          errors: validationResult.schemaValidation.errors,
          warnings: validationResult.schemaValidation.warnings,
          missingProperties: validationResult.schemaValidation.missingProperties,
          extraProperties: validationResult.schemaValidation.extraProperties,
        };
      }

      // Step 7: Determine overall validity
      const isValid = errors.length === 0;
      const duration = Date.now() - startTime;

      const result: ValidateDatabaseResult = {
        success: true,
        isValid,
        message: isValid ? 'Validation passed successfully' : 'Validation failed with errors',
        validationErrors: errors.length > 0 ? errors : undefined,
        validationWarnings: warnings.length > 0 ? warnings : undefined,
        schemaValidation,
        frontmatterValidation,
        databaseInfo,
        suggestions: suggestions.length > 0 ? suggestions : undefined,
        metadata: {
          filename: options.file,
          databaseId: options.databaseId,
          validationDuration: duration,
          validatedAt: new Date(),
        },
      };

      this.logger.info('Validation completed', {
        isValid,
        errors: errors.length,
        warnings: warnings.length,
        duration,
      });

      return result;

    } catch (error) {
      this.logger.error('Validation command failed', {
        file: options.file,
        databaseId: options.databaseId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      return {
        success: false,
        isValid: false,
        message: `Validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        metadata: {
          filename: options.file,
          databaseId: options.databaseId,
          validationDuration: Date.now() - startTime,
          validatedAt: new Date(),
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
   * Display formatted result
   */
  public displayResult(result: ValidateDatabaseResult, options: ValidateDatabaseOptions): void {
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
  private displaySimpleResult(result: ValidateDatabaseResult, options: ValidateDatabaseOptions): void {
    if (result.isValid) {
      console.log('✅ Validation passed');
    } else {
      console.log('❌ Validation failed');
    }

    if (result.databaseInfo) {
      console.log(`📊 Database: ${result.databaseInfo.title} (${result.databaseInfo.propertyCount} properties)`);
    }

    if (result.frontmatterValidation) {
      console.log(`📝 Frontmatter: ${result.frontmatterValidation.propertyCount} properties found`);
    }

    if (result.schemaValidation) {
      if (result.schemaValidation.missingProperties?.length > 0) {
        console.log(`🚫 Missing required: ${result.schemaValidation.missingProperties.join(', ')}`);
      }
      if (result.schemaValidation.extraProperties?.length > 0) {
        console.log(`❓ Unknown properties: ${result.schemaValidation.extraProperties.join(', ')}`);
      }
    }

    // Show warnings
    if (result.validationWarnings && result.validationWarnings.length > 0) {
      console.log('\n⚠️ Warnings:');
      result.validationWarnings.forEach(warning => {
        console.log(`  ${warning}`);
      });
    }

    // Show errors
    if (result.validationErrors && result.validationErrors.length > 0) {
      console.log('\n❌ Errors:');
      result.validationErrors.forEach(error => {
        console.log(`  ${error}`);
      });
    }

    // Show suggestions
    if (result.suggestions && result.suggestions.length > 0) {
      console.log('\n💡 Suggestions:');
      result.suggestions.forEach(suggestion => {
        console.log(`  ${suggestion.message}`);
        if (suggestion.example) {
          console.log(`    Example: ${suggestion.example}`);
        }
      });
    }
  }

  /**
   * Display structured result format
   */
  private displayStructuredResult(result: ValidateDatabaseResult, options: ValidateDatabaseOptions): void {
    console.log('📋 Database Validation Report');
    console.log('=============================');

    console.log(`Status: ${result.isValid ? '✅ Valid' : '❌ Invalid'}`);
    console.log(`File: ${result.metadata?.filename}`);
    console.log(`Database: ${result.metadata?.databaseId}`);
    console.log(`Duration: ${result.metadata?.validationDuration}ms`);

    if (result.databaseInfo) {
      console.log('\n📊 Database Information:');
      console.log(`  Title: ${result.databaseInfo.title}`);
      console.log(`  Properties: ${result.databaseInfo.propertyCount}`);
      console.log(`  Required: ${result.databaseInfo.requiredProperties.join(', ')}`);
    }

    if (result.frontmatterValidation) {
      console.log('\n📝 Frontmatter Analysis:');
      console.log(`  Valid: ${result.frontmatterValidation.isValid ? '✅' : '❌'}`);
      console.log(`  Properties Found: ${result.frontmatterValidation.propertyCount}`);

      if (options.verbose && Object.keys(result.frontmatterValidation.inferredTypes).length > 0) {
        console.log('  Type Inference:');
        for (const [prop, type] of Object.entries(result.frontmatterValidation.inferredTypes)) {
          console.log(`    ${prop}: ${type}`);
        }
      }
    }

    if (result.schemaValidation) {
      console.log('\n🔍 Schema Validation:');
      console.log(`  Valid: ${result.schemaValidation.isValid ? '✅' : '❌'}`);

      if (result.schemaValidation.missingProperties?.length > 0) {
        console.log(`  Missing Required: ${result.schemaValidation.missingProperties.join(', ')}`);
      }

      if (result.schemaValidation.extraProperties?.length > 0) {
        console.log(`  Unknown Properties: ${result.schemaValidation.extraProperties.join(', ')}`);
      }

      if (result.schemaValidation.typeErrors?.length > 0) {
        console.log(`  Type Errors: ${result.schemaValidation.typeErrors.length}`);
      }
    }

    if (result.validationWarnings && result.validationWarnings.length > 0) {
      console.log('\n⚠️ Warnings:');
      result.validationWarnings.forEach((warning, index) => {
        console.log(`  ${index + 1}. ${warning}`);
      });
    }

    if (result.validationErrors && result.validationErrors.length > 0) {
      console.log('\n❌ Errors:');
      result.validationErrors.forEach((error, index) => {
        console.log(`  ${index + 1}. ${error}`);
      });
    }

    if (result.suggestions && result.suggestions.length > 0) {
      console.log('\n💡 Suggestions:');
      result.suggestions.forEach((suggestion, index) => {
        console.log(`  ${index + 1}. ${suggestion.message}`);
        if (suggestion.example) {
          console.log(`     Example: ${suggestion.example}`);
        }
      });
    }
  }

  /**
   * Display compact result format
   */
  private displayCompactResult(result: ValidateDatabaseResult, options: ValidateDatabaseOptions): void {
    const statusIcon = result.isValid ? '✅' : '❌';
    const warningCount = result.validationWarnings?.length || 0;
    const errorCount = result.validationErrors?.length || 0;
    const suggestionCount = result.suggestions?.length || 0;

    let summary = `${statusIcon} ${result.message}`;

    if (result.frontmatterValidation) {
      summary += ` | 📝 ${result.frontmatterValidation.propertyCount} props`;
    }

    if (result.databaseInfo) {
      summary += ` | 📊 ${result.databaseInfo.propertyCount} schema`;
    }

    if (warningCount > 0) {
      summary += ` | ⚠️ ${warningCount}`;
    }

    if (errorCount > 0) {
      summary += ` | ❌ ${errorCount}`;
    }

    if (suggestionCount > 0) {
      summary += ` | 💡 ${suggestionCount}`;
    }

    if (result.metadata) {
      summary += ` | ⏱️ ${result.metadata.validationDuration}ms`;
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
  public static create(apiKey: string, options: { debug?: boolean; verbose?: boolean } = {}): ValidateDatabaseCommand {
    return new ValidateDatabaseCommand(apiKey, options);
  }
}

export default ValidateDatabaseCommand;