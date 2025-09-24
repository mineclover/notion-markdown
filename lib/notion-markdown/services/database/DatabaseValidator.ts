/**
 * DatabaseValidator Service
 *
 * Extends the existing Validator with database-specific validation for frontmatter and schema compliance
 */

import { Validator, ValidationResult, ValidationError, ValidationWarning, ValidationContext } from '../sync/validator.js';
import { APIConfig } from '../../core/models/api-config.js';
import { DatabaseSchema } from '../../core/models/DatabaseSchema.js';
import { FrontmatterProperties } from '../../core/models/FrontmatterProperties.js';
import { DatabaseValidationError, DatabaseValidationErrorCollection } from '../../core/models/DatabaseValidationError.js';
import { DatabaseService } from './DatabaseService.js';
import { PropertyValue } from '../../core/models/PropertyValue.js';

export interface DatabaseValidationOptions {
  validateFrontmatter?: boolean;
  validateSchema?: boolean;
  validatePropertyTypes?: boolean;
  validateRequiredProperties?: boolean;
  validateSelectOptions?: boolean;
  allowUnknownProperties?: boolean;
  strictTypeChecking?: boolean;
  validatePropertyValues?: boolean;
  checkPropertyConstraints?: boolean;
}

export interface DatabaseValidationContext extends ValidationContext {
  databaseId?: string;
  databaseSchema?: DatabaseSchema;
  filename?: string;
  propertyMappings?: Record<string, string>;
}

export interface DatabaseValidationResult extends ValidationResult {
  databaseErrors: DatabaseValidationErrorCollection;
  frontmatterValidation?: {
    isValid: boolean;
    errors: string[];
    properties: Record<string, any>;
  };
  schemaValidation?: {
    isValid: boolean;
    errors: string[];
    warnings: string[];
    missingProperties: string[];
    extraProperties: string[];
  };
  propertyValidations: Record<string, {
    isValid: boolean;
    errors: string[];
    warnings: string[];
    inferredType?: string;
    actualType?: string;
  }>;
  suggestions: Array<{
    type: 'mapping' | 'type' | 'value' | 'schema';
    property?: string;
    message: string;
    example?: string;
    autoFixable?: boolean;
  }>;
}

export class DatabaseValidator extends Validator {
  private databaseService?: DatabaseService;
  private schemaCache: Map<string, DatabaseSchema> = new Map();

  constructor(config: APIConfig) {
    super(config);
    this.databaseService = new DatabaseService({
      apiKey: config.getNotionConfig().apiKey,
      apiVersion: config.getNotionConfig().apiVersion,
      timeout: config.getNotionConfig().timeout,
      retryAttempts: config.getNotionConfig().retryAttempts,
      retryDelay: config.getNotionConfig().retryDelay,
    });
  }

  /**
   * Comprehensive database validation
   */
  public async validateDatabaseUpload(
    markdownContent: string,
    databaseId: string,
    options: DatabaseValidationOptions = {},
    context: DatabaseValidationContext = {}
  ): Promise<DatabaseValidationResult> {
    const startTime = Date.now();

    const result: DatabaseValidationResult = {
      ...this.createEmptyValidationResult(),
      databaseErrors: new DatabaseValidationErrorCollection(),
      propertyValidations: {},
      suggestions: [],
    };

    const opts: Required<DatabaseValidationOptions> = {
      validateFrontmatter: true,
      validateSchema: true,
      validatePropertyTypes: true,
      validateRequiredProperties: true,
      validateSelectOptions: true,
      allowUnknownProperties: false,
      strictTypeChecking: false,
      validatePropertyValues: true,
      checkPropertyConstraints: true,
      ...options,
    };

    const ctx: DatabaseValidationContext = {
      strictMode: false,
      validateNotion: true,
      validateContent: true,
      validateConfiguration: true,
      maxValidationTime: 30000,
      databaseId,
      filename: 'unknown',
      ...context,
    };

    try {
      // 1. Get database schema
      const schema = await this.getOrFetchSchema(databaseId);
      if (!schema) {
        result.databaseErrors.add(DatabaseValidationError.schemaError(
          `Failed to fetch database schema for ${databaseId}`,
          { databaseId, filename: ctx.filename }
        ));
        return this.finalizeResult(result, startTime, ctx.maxValidationTime);
      }

      ctx.databaseSchema = schema;

      // 2. Validate frontmatter syntax and parsing
      if (opts.validateFrontmatter) {
        await this.validateFrontmatterSyntax(markdownContent, result, ctx);
      }

      // 3. Extract and validate frontmatter properties
      const frontmatter = FrontmatterProperties.fromMarkdown(markdownContent);
      if (frontmatter.hasProperties()) {
        // Apply custom property mappings if provided
        if (ctx.propertyMappings) {
          for (const [frontmatterKey, databaseProperty] of Object.entries(ctx.propertyMappings)) {
            frontmatter.setPropertyMapping(frontmatterKey, databaseProperty);
          }
        }

        // 4. Validate against database schema
        if (opts.validateSchema) {
          await this.validateAgainstDatabaseSchema(frontmatter, schema, result, ctx, opts);
        }

        // 5. Validate individual properties
        if (opts.validatePropertyTypes || opts.validatePropertyValues) {
          await this.validateProperties(frontmatter, schema, result, ctx, opts);
        }

        // 6. Generate suggestions
        this.generateValidationSuggestions(frontmatter, schema, result, ctx);
      } else {
        result.databaseErrors.add(DatabaseValidationError.frontmatterError(
          'No frontmatter properties found',
          ctx.filename
        ));
      }

      // 7. Validate overall content
      if (ctx.validateContent) {
        await this.validateMarkdownContentForDatabase(markdownContent, result, ctx);
      }

      return this.finalizeResult(result, startTime, ctx.maxValidationTime);

    } catch (error) {
      result.databaseErrors.add(DatabaseValidationError.apiError(
        `Database validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'validate_database_upload',
        { databaseId, filename: ctx.filename },
        error instanceof Error ? error : undefined
      ));

      return this.finalizeResult(result, startTime, ctx.maxValidationTime);
    }
  }

  /**
   * Validate frontmatter syntax only
   */
  public async validateFrontmatterSyntax(
    markdownContent: string,
    result: DatabaseValidationResult,
    context: DatabaseValidationContext
  ): Promise<void> {
    try {
      const frontmatterYaml = FrontmatterProperties.extractYamlFromMarkdown(markdownContent);

      if (!frontmatterYaml) {
        result.databaseErrors.add(DatabaseValidationError.frontmatterError(
          'No frontmatter found in markdown content',
          context.filename
        ));
        return;
      }

      const frontmatter = new FrontmatterProperties(frontmatterYaml);
      const validation = frontmatter.validate();

      result.frontmatterValidation = {
        isValid: validation.isValid,
        errors: validation.errors,
        properties: frontmatter.getProperties(),
      };

      if (!validation.isValid) {
        for (const error of validation.errors) {
          result.databaseErrors.add(DatabaseValidationError.frontmatterError(
            error,
            context.filename
          ));
        }
      }

    } catch (error) {
      result.databaseErrors.add(DatabaseValidationError.frontmatterError(
        `Frontmatter syntax validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        context.filename,
        undefined,
        error instanceof Error ? error : undefined
      ));
    }
  }

  /**
   * Validate frontmatter against database schema
   */
  public async validateAgainstDatabaseSchema(
    frontmatter: FrontmatterProperties,
    schema: DatabaseSchema,
    result: DatabaseValidationResult,
    context: DatabaseValidationContext,
    options: Required<DatabaseValidationOptions>
  ): Promise<void> {
    try {
      const databaseProperties = frontmatter.toDatabaseProperties();
      const schemaValidation = schema.validatePropertyValues(databaseProperties);

      result.schemaValidation = {
        isValid: schemaValidation.isValid,
        errors: schemaValidation.errors || [],
        warnings: schemaValidation.warnings || [],
        missingProperties: schemaValidation.missingProperties || [],
        extraProperties: schemaValidation.extraProperties || [],
      };

      // Handle validation errors
      if (!schemaValidation.isValid) {
        for (const error of schemaValidation.errors) {
          result.databaseErrors.add(DatabaseValidationError.propertyError(
            '',
            error,
            { databaseId: context.databaseId, filename: context.filename }
          ));
        }
      }

      // Handle missing properties
      if (schemaValidation.missingProperties && options.validateRequiredProperties) {
        for (const propName of schemaValidation.missingProperties) {
          const property = schema.getProperty(propName);
          result.databaseErrors.add(DatabaseValidationError.propertyError(
            propName,
            'Required property is missing',
            { databaseId: context.databaseId, filename: context.filename },
            [{
              title: 'Add Missing Property',
              description: `Add '${propName}' to your frontmatter`,
              action: 'add_property',
              example: `${propName.toLowerCase().replace(/\s+/g, '_')}: ${this.getPropertyExample(property)}`,
            }]
          ));
        }
      }

      // Handle extra properties
      if (schemaValidation.extraProperties && !options.allowUnknownProperties) {
        for (const propName of schemaValidation.extraProperties) {
          result.databaseErrors.add(DatabaseValidationError.unknownPropertyWarning(
            propName,
            schema.getPropertyNames(),
            { databaseId: context.databaseId, filename: context.filename }
          ));
        }
      }

      // Handle warnings
      if (schemaValidation.warnings) {
        for (const warning of schemaValidation.warnings) {
          result.warnings.push({
            category: 'notion',
            message: warning,
            severity: 'warning',
            code: 'SCHEMA_WARNING',
          });
        }
      }

    } catch (error) {
      result.databaseErrors.add(DatabaseValidationError.schemaError(
        `Schema validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        { databaseId: context.databaseId, filename: context.filename }
      ));
    }
  }

  /**
   * Validate individual properties
   */
  public async validateProperties(
    frontmatter: FrontmatterProperties,
    schema: DatabaseSchema,
    result: DatabaseValidationResult,
    context: DatabaseValidationContext,
    options: Required<DatabaseValidationOptions>
  ): Promise<void> {
    const properties = frontmatter.getProperties();
    const mappings = frontmatter.getPropertyMappings();

    for (const [frontmatterKey, value] of Object.entries(properties)) {
      const databaseProperty = mappings[frontmatterKey] || frontmatterKey;
      const schemaProperty = schema.getProperty(databaseProperty);

      const propertyValidation = {
        isValid: true,
        errors: [] as string[],
        warnings: [] as string[],
        inferredType: frontmatter.inferPropertyType(value),
        actualType: schemaProperty?.type,
      };

      try {
        if (schemaProperty) {
          // Validate property value against schema
          const propertyValue = PropertyValue.fromRawValue(value, schemaProperty.type);
          const validation = propertyValue.validate(schemaProperty);

          if (!validation.isValid) {
            propertyValidation.isValid = false;
            propertyValidation.errors.push(...validation.errors);

            for (const error of validation.errors) {
              result.databaseErrors.add(DatabaseValidationError.valueError(
                databaseProperty,
                value,
                schemaProperty.type,
                { databaseId: context.databaseId, filename: context.filename }
              ));
            }
          }

          if (validation.warnings) {
            propertyValidation.warnings.push(...validation.warnings);
          }

          // Validate select options
          if (options.validateSelectOptions && (schemaProperty.type === 'select' || schemaProperty.type === 'multi_select')) {
            this.validateSelectOptions(databaseProperty, value, schemaProperty, result, context);
          }

          // Type mismatch warning
          if (options.strictTypeChecking && propertyValidation.inferredType !== schemaProperty.type) {
            propertyValidation.warnings.push(
              `Inferred type '${propertyValidation.inferredType}' doesn't match schema type '${schemaProperty.type}'`
            );
          }

        } else {
          // Unknown property
          propertyValidation.isValid = false;
          propertyValidation.errors.push(`Property '${databaseProperty}' not found in database schema`);
        }

      } catch (error) {
        propertyValidation.isValid = false;
        propertyValidation.errors.push(`Property validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }

      result.propertyValidations[frontmatterKey] = propertyValidation;
    }
  }

  /**
   * Validate select/multi-select options
   */
  private validateSelectOptions(
    propertyName: string,
    value: any,
    schemaProperty: any,
    result: DatabaseValidationResult,
    context: DatabaseValidationContext
  ): void {
    const availableOptions = schemaProperty.config?.options || [];
    const optionNames = availableOptions.map((opt: any) => opt.name);

    if (schemaProperty.type === 'select') {
      const valueName = typeof value === 'string' ? value : value?.name;
      if (valueName && !optionNames.includes(valueName)) {
        result.databaseErrors.add(DatabaseValidationError.valueError(
          propertyName,
          valueName,
          'select option',
          { databaseId: context.databaseId, filename: context.filename }
        ));

        result.suggestions.push({
          type: 'value',
          property: propertyName,
          message: `Available options: ${optionNames.join(', ')}`,
          example: optionNames[0] || 'Option 1',
        });
      }
    } else if (schemaProperty.type === 'multi_select') {
      const values = Array.isArray(value) ? value : [value];
      const invalidOptions = values.filter(v => {
        const optionName = typeof v === 'string' ? v : v?.name;
        return optionName && !optionNames.includes(optionName);
      });

      if (invalidOptions.length > 0) {
        result.databaseErrors.add(DatabaseValidationError.valueError(
          propertyName,
          invalidOptions.join(', '),
          'multi-select options',
          { databaseId: context.databaseId, filename: context.filename }
        ));

        result.suggestions.push({
          type: 'value',
          property: propertyName,
          message: `Available options: ${optionNames.join(', ')}`,
          example: `["${optionNames[0] || 'Option 1'}"]`,
        });
      }
    }
  }

  /**
   * Validate markdown content for database compatibility
   */
  private async validateMarkdownContentForDatabase(
    markdownContent: string,
    result: DatabaseValidationResult,
    context: DatabaseValidationContext
  ): Promise<void> {
    // Remove frontmatter for content validation
    const content = FrontmatterProperties.removeFrontmatterFromMarkdown(markdownContent);

    // Check content length
    if (content.trim().length === 0) {
      result.warnings.push({
        category: 'content',
        message: 'No content found after frontmatter',
        severity: 'warning',
        code: 'EMPTY_CONTENT',
        suggestion: 'Add some content after the frontmatter',
      });
    }

    // Check for overly long content
    if (content.length > 100000) { // 100KB
      result.warnings.push({
        category: 'content',
        message: 'Content is very large and may affect Notion performance',
        severity: 'warning',
        code: 'LARGE_CONTENT',
        suggestion: 'Consider splitting large content into multiple pages',
      });
    }

    // Check for unsupported Notion features in database pages
    const unsupportedPatterns = [
      { pattern: /!\[.*?\]\(.*?\)/g, message: 'Images in database pages may not display as expected' },
      { pattern: /```[\s\S]*?```/g, message: 'Large code blocks may affect page layout in database view' },
      { pattern: /\|.*\|/g, message: 'Tables in database pages may have formatting issues' },
    ];

    for (const { pattern, message } of unsupportedPatterns) {
      if (pattern.test(content)) {
        result.warnings.push({
          category: 'compatibility',
          message,
          severity: 'warning',
          code: 'DATABASE_COMPATIBILITY',
          suggestion: 'Test the appearance in Notion database view',
        });
      }
    }
  }

  /**
   * Generate validation suggestions
   */
  private generateValidationSuggestions(
    frontmatter: FrontmatterProperties,
    schema: DatabaseSchema,
    result: DatabaseValidationResult,
    context: DatabaseValidationContext
  ): void {
    // Property mapping suggestions
    const mappingSuggestions = schema.suggestPropertyMappings(frontmatter.getPropertyKeys());
    for (const [frontmatterKey, suggestedProperties] of Object.entries(mappingSuggestions)) {
      if (suggestedProperties.length > 0) {
        result.suggestions.push({
          type: 'mapping',
          property: frontmatterKey,
          message: `Consider mapping '${frontmatterKey}' to: ${suggestedProperties.join(', ')}`,
          example: `${frontmatterKey} → ${suggestedProperties[0]}`,
        });
      }
    }

    // Type suggestions
    const properties = frontmatter.getProperties();
    for (const [key, value] of Object.entries(properties)) {
      const inferredType = frontmatter.inferPropertyType(value);
      const mappedProperty = frontmatter.getPropertyMappings()[key] || key;
      const schemaProperty = schema.getProperty(mappedProperty);

      if (schemaProperty && inferredType !== schemaProperty.type) {
        result.suggestions.push({
          type: 'type',
          property: key,
          message: `Consider formatting '${key}' as ${schemaProperty.type} instead of ${inferredType}`,
          example: this.getPropertyExample(schemaProperty),
        });
      }
    }

    // Schema improvement suggestions
    const stats = schema.getStats();
    if (stats.selectProperties === 0 && properties) {
      const textProperties = Object.entries(properties).filter(([_, value]) =>
        typeof value === 'string' && value.length < 50
      );

      if (textProperties.length > 0) {
        result.suggestions.push({
          type: 'schema',
          message: 'Consider using select properties for short text values to improve data consistency',
          example: 'Convert short text fields to select dropdowns',
        });
      }
    }
  }

  /**
   * Get example value for property
   */
  private getPropertyExample(property: any): string {
    if (!property) return '"value"';

    switch (property.type) {
      case 'title':
        return '"Page Title"';
      case 'rich_text':
        return '"Text content"';
      case 'number':
        return '42';
      case 'checkbox':
        return 'true';
      case 'select': {
        const options = property.config?.options;
        return options && options.length > 0 ? `"${options[0].name}"` : '"Option Name"';
      }
      case 'multi_select': {
        const multiOptions = property.config?.options;
        return multiOptions && multiOptions.length > 0 ? `["${multiOptions[0].name}"]` : '["Tag1", "Tag2"]';
      }
      case 'date':
        return '"2025-12-31"';
      case 'url':
        return '"https://example.com"';
      case 'email':
        return '"user@example.com"';
      case 'phone_number':
        return '"+1-555-123-4567"';
      default:
        return '"value"';
    }
  }

  /**
   * Get or fetch database schema
   */
  private async getOrFetchSchema(databaseId: string): Promise<DatabaseSchema | null> {
    // Check cache
    if (this.schemaCache.has(databaseId)) {
      return this.schemaCache.get(databaseId)!;
    }

    // Fetch from API
    if (!this.databaseService) {
      return null;
    }

    try {
      const response = await this.databaseService.getDatabaseSchema(databaseId);
      if (!response.success) {
        return null;
      }

      const schema = DatabaseSchema.fromNotionResponse(response.data);
      this.schemaCache.set(databaseId, schema);
      return schema;

    } catch (error) {
      return null;
    }
  }

  /**
   * Create empty validation result
   */
  private createEmptyValidationResult(): ValidationResult {
    return {
      isValid: true,
      errors: [],
      warnings: [],
      score: 100,
      recommendations: [],
    };
  }

  /**
   * Finalize validation result
   */
  private finalizeResult(
    result: DatabaseValidationResult,
    startTime: number,
    maxValidationTime: number
  ): DatabaseValidationResult {
    // Convert database errors to standard validation errors
    for (const dbError of result.databaseErrors.getAll()) {
      if (dbError.severity === 'error') {
        result.errors.push({
          category: 'notion',
          message: dbError.message,
          severity: 'error',
          code: dbError.code,
          suggestion: dbError.suggestions[0]?.description,
        });
      } else {
        result.warnings.push({
          category: 'notion',
          message: dbError.message,
          severity: 'warning',
          code: dbError.code,
          suggestion: dbError.suggestions[0]?.description,
        });
      }
    }

    // Calculate final score and validity
    result.score = this.calculateDatabaseValidationScore(result);
    result.isValid = result.errors.length === 0 && !result.databaseErrors.hasErrors();

    // Generate recommendations
    result.recommendations.push(...this.generateDatabaseRecommendations(result));

    // Check validation timeout
    const elapsed = Date.now() - startTime;
    if (elapsed > maxValidationTime) {
      result.warnings.push({
        category: 'configuration',
        message: `Database validation took ${elapsed}ms`,
        severity: 'warning',
        code: 'VALIDATION_TIMEOUT',
        suggestion: 'Consider simplifying validation or increasing timeout',
      });
    }

    return result;
  }

  /**
   * Calculate database-specific validation score
   */
  private calculateDatabaseValidationScore(result: DatabaseValidationResult): number {
    const baseScore = 100;
    const errorPenalty = result.errors.length * 15;
    const warningPenalty = result.warnings.length * 3;
    const databaseErrorPenalty = result.databaseErrors.getCount('error') * 20;
    const databaseWarningPenalty = result.databaseErrors.getCount('warning') * 5;

    return Math.max(0, baseScore - errorPenalty - warningPenalty - databaseErrorPenalty - databaseWarningPenalty);
  }

  /**
   * Generate database-specific recommendations
   */
  private generateDatabaseRecommendations(result: DatabaseValidationResult): string[] {
    const recommendations: string[] = [];

    if (result.databaseErrors.hasErrors()) {
      recommendations.push('Fix database validation errors before uploading');
    }

    if (result.schemaValidation && result.schemaValidation.missingProperties.length > 0) {
      recommendations.push('Add missing required properties to frontmatter');
    }

    if (result.suggestions.length > 0) {
      recommendations.push('Review property mapping and type suggestions');
    }

    if (Object.values(result.propertyValidations).some(v => !v.isValid)) {
      recommendations.push('Fix property validation errors');
    }

    if (result.score < 70) {
      recommendations.push('Database validation score is low - review all issues');
    }

    return recommendations;
  }

  /**
   * Clear cached schemas
   */
  public clearSchemaCache(): void {
    this.schemaCache.clear();
  }

  /**
   * Get validation statistics
   */
  public getValidationStats(): {
    cachedSchemas: number;
    totalValidations: number;
  } {
    return {
      cachedSchemas: this.schemaCache.size,
      totalValidations: 0, // Could track this with a counter
    };
  }

  /**
   * Create validator for database
   */
  public static forDatabase(apiKey: string, databaseId?: string): DatabaseValidator {
    const config = APIConfig.fromEnvironment();
    config.setNotionApiKey(apiKey);
    return new DatabaseValidator(config);
  }

  /**
   * Create test validator
   */
  public static createForTesting(): DatabaseValidator {
    const config = APIConfig.createTestConfig();
    return new DatabaseValidator(config);
  }
}

export default DatabaseValidator;