/**
 * FrontmatterParser Service
 *
 * Extends MarkdownParserService with specialized frontmatter parsing for database uploads
 */

import { MarkdownParserService, ParseResult, ParseOptions, MarkdownMetadata } from './parser.js';
import { FrontmatterProperties, PropertyMapping, PropertyTypeMapping } from '../../core/models/FrontmatterProperties.js';
import { DatabaseSchema } from '../../core/models/DatabaseSchema.js';
import { DatabaseValidationError, DatabaseValidationErrorCollection } from '../../core/models/DatabaseValidationError.js';

export interface FrontmatterParseOptions extends ParseOptions {
  strictYamlParsing?: boolean;
  validateAgainstSchema?: boolean;
  autoTypeInference?: boolean;
  customMappings?: PropertyMapping;
  customTypes?: PropertyTypeMapping;
  allowUnknownProperties?: boolean;
}

export interface FrontmatterParseResult extends ParseResult {
  frontmatter: FrontmatterProperties;
  databaseProperties: Record<string, any>;
  schemaValidation?: DatabaseValidationErrorCollection;
  propertyMappings: PropertyMapping;
  inferredTypes: PropertyTypeMapping;
}

export class FrontmatterParser extends MarkdownParserService {
  private static readonly DEFAULT_FRONTMATTER_OPTIONS: Required<FrontmatterParseOptions> = {
    ...MarkdownParserService['DEFAULT_OPTIONS'],
    strictYamlParsing: true,
    validateAgainstSchema: true,
    autoTypeInference: true,
    customMappings: {},
    customTypes: {},
    allowUnknownProperties: false,
  };

  private frontmatterOptions: Required<FrontmatterParseOptions>;
  private databaseSchema?: DatabaseSchema;

  constructor(options: Partial<FrontmatterParseOptions> = {}, databaseSchema?: DatabaseSchema) {
    super(options);
    this.frontmatterOptions = {
      ...FrontmatterParser.DEFAULT_FRONTMATTER_OPTIONS,
      ...options
    };
    this.databaseSchema = databaseSchema;
  }

  /**
   * Parse markdown with enhanced frontmatter processing
   */
  public parseFrontmatterContent(content: string, filename?: string): FrontmatterParseResult {
    const baseResult = this.parseContent(content, { fileName: filename });

    const result: FrontmatterParseResult = {
      ...baseResult,
      frontmatter: new FrontmatterProperties(),
      databaseProperties: {},
      propertyMappings: {},
      inferredTypes: {},
    };

    try {
      // Extract and parse frontmatter
      const frontmatterYaml = FrontmatterProperties.extractYamlFromMarkdown(content);

      if (!frontmatterYaml) {
        result.warnings.push({
          type: 'no_frontmatter',
          message: 'No frontmatter found in markdown content',
          severity: 'warning',
          suggestion: 'Add YAML frontmatter at the beginning of the file',
        });
        return result;
      }

      // Create frontmatter with custom mappings and types
      result.frontmatter = new FrontmatterProperties(
        frontmatterYaml,
        this.frontmatterOptions.customMappings,
        this.frontmatterOptions.customTypes
      );

      // Validate frontmatter syntax
      const frontmatterValidation = result.frontmatter.validate();
      if (!frontmatterValidation.isValid) {
        for (const error of frontmatterValidation.errors) {
          result.errors.push({
            type: 'frontmatter_error',
            message: error,
            severity: 'error',
          });
        }
      }

      // Get property mappings and inferred types
      result.propertyMappings = result.frontmatter.getPropertyMappings();
      result.inferredTypes = this.inferPropertyTypes(result.frontmatter);

      // Apply type inference if enabled
      if (this.frontmatterOptions.autoTypeInference) {
        this.applyTypeInference(result.frontmatter, result.inferredTypes);
      }

      // Convert to database properties
      result.databaseProperties = result.frontmatter.toDatabaseProperties();

      // Validate against database schema if provided
      if (this.databaseSchema && this.frontmatterOptions.validateAgainstSchema) {
        result.schemaValidation = this.validateAgainstSchema(
          result.frontmatter,
          result.databaseProperties,
          filename
        );

        // Convert validation errors to parse errors
        for (const validationError of result.schemaValidation.getAll()) {
          if (validationError.severity === 'error') {
            result.errors.push({
              type: 'schema_validation',
              message: validationError.message,
              severity: 'error',
            });
          } else {
            result.warnings.push({
              type: 'schema_validation',
              message: validationError.message,
              severity: 'warning',
              suggestion: validationError.suggestions[0]?.description,
            });
          }
        }
      }

      // Update success status
      result.success = result.errors.length === 0;

      return result;

    } catch (error) {
      result.success = false;
      result.errors.push({
        type: 'parse_error',
        message: `Failed to parse frontmatter: ${error instanceof Error ? error.message : 'Unknown error'}`,
        severity: 'error',
      });

      return result;
    }
  }

  /**
   * Parse and validate frontmatter only (no markdown content)
   */
  public parseFrontmatterOnly(yamlContent: string, filename?: string): {
    success: boolean;
    frontmatter: FrontmatterProperties;
    errors: DatabaseValidationErrorCollection;
    suggestions: Array<{
      type: string;
      message: string;
      example?: string;
    }>;
  } {
    const errors = new DatabaseValidationErrorCollection();
    const suggestions: Array<{ type: string; message: string; example?: string }> = [];

    try {
      // Parse frontmatter
      const frontmatter = new FrontmatterProperties(
        yamlContent,
        this.frontmatterOptions.customMappings,
        this.frontmatterOptions.customTypes
      );

      // Validate syntax
      const validation = frontmatter.validate();
      if (!validation.isValid) {
        for (const error of validation.errors) {
          errors.add(DatabaseValidationError.frontmatterError(error, filename));
        }
      }

      // Type inference
      if (this.frontmatterOptions.autoTypeInference) {
        const inferredTypes = this.inferPropertyTypes(frontmatter);
        this.applyTypeInference(frontmatter, inferredTypes);

        // Add type inference suggestions
        for (const [property, type] of Object.entries(inferredTypes)) {
          suggestions.push({
            type: 'type_inference',
            message: `Inferred type '${type}' for property '${property}'`,
            example: this.getTypeExample(type),
          });
        }
      }

      // Schema validation if available
      if (this.databaseSchema) {
        const databaseProperties = frontmatter.toDatabaseProperties();
        const schemaValidation = this.validateAgainstSchema(frontmatter, databaseProperties, filename);
        errors.getAll().push(...schemaValidation.getAll());

        // Add property mapping suggestions
        if (this.databaseSchema) {
          const mappingSuggestions = this.databaseSchema.suggestPropertyMappings(
            frontmatter.getPropertyKeys()
          );

          for (const [frontmatterKey, suggestedProperties] of Object.entries(mappingSuggestions)) {
            suggestions.push({
              type: 'property_mapping',
              message: `Property '${frontmatterKey}' could map to: ${suggestedProperties.join(', ')}`,
            });
          }
        }
      }

      return {
        success: !errors.hasErrors(),
        frontmatter,
        errors,
        suggestions,
      };

    } catch (error) {
      errors.add(DatabaseValidationError.frontmatterError(
        `Failed to parse YAML: ${error instanceof Error ? error.message : 'Unknown error'}`,
        filename,
        undefined,
        error instanceof Error ? error : undefined
      ));

      return {
        success: false,
        frontmatter: new FrontmatterProperties(),
        errors,
        suggestions: [],
      };
    }
  }

  /**
   * Generate frontmatter template for database schema
   */
  public generateFrontmatterTemplate(includeOptional: boolean = false): string {
    if (!this.databaseSchema) {
      return `---
title: "Page Title"
---`;
    }

    const lines: string[] = ['---'];
    const properties = this.databaseSchema.getProperties();

    // Required properties first
    for (const property of properties) {
      if (property.type === 'title') {
        const key = property.name.toLowerCase().replace(/\s+/g, '_');
        lines.push(`${key}: "Your page title here"`);
      }
    }

    // Optional properties
    if (includeOptional) {
      lines.push('');
      lines.push('# Optional properties:');

      for (const property of properties) {
        if (property.type === 'title') continue;

        const key = property.name.toLowerCase().replace(/\s+/g, '_');
        const example = this.getPropertyExample(property);
        const description = this.getPropertyDescription(property);

        lines.push(`# ${key}: ${example} # ${description}`);
      }
    }

    lines.push('---');
    return lines.join('\n');
  }

  /**
   * Suggest property mappings based on schema
   */
  public suggestPropertyMappings(frontmatterKeys: string[]): Record<string, string[]> {
    if (!this.databaseSchema) {
      return {};
    }

    return this.databaseSchema.suggestPropertyMappings(frontmatterKeys);
  }

  /**
   * Set database schema for validation
   */
  public setDatabaseSchema(schema: DatabaseSchema): void {
    this.databaseSchema = schema;
  }

  /**
   * Get database schema
   */
  public getDatabaseSchema(): DatabaseSchema | undefined {
    return this.databaseSchema;
  }

  /**
   * Infer property types from values
   */
  private inferPropertyTypes(frontmatter: FrontmatterProperties): PropertyTypeMapping {
    const types: PropertyTypeMapping = {};
    const properties = frontmatter.getProperties();

    for (const [key, value] of Object.entries(properties)) {
      const mappedProperty = frontmatter.getPropertyMappings()[key] || key;

      // Check if schema provides the type
      if (this.databaseSchema) {
        const schemaProperty = this.databaseSchema.getProperty(mappedProperty);
        if (schemaProperty) {
          types[mappedProperty] = schemaProperty.type;
          continue;
        }
      }

      // Infer type from value
      types[mappedProperty] = frontmatter.inferPropertyType(value);
    }

    return types;
  }

  /**
   * Apply type inference to frontmatter
   */
  private applyTypeInference(frontmatter: FrontmatterProperties, inferredTypes: PropertyTypeMapping): void {
    for (const [property, type] of Object.entries(inferredTypes)) {
      frontmatter.setPropertyType(property, type);
    }
  }

  /**
   * Validate frontmatter against database schema
   */
  private validateAgainstSchema(
    frontmatter: FrontmatterProperties,
    databaseProperties: Record<string, any>,
    filename?: string
  ): DatabaseValidationErrorCollection {
    const errors = new DatabaseValidationErrorCollection();

    if (!this.databaseSchema) {
      return errors;
    }

    try {
      // Use schema validation
      const validation = this.databaseSchema.validatePropertyValues(databaseProperties);

      if (!validation.isValid) {
        for (const error of validation.errors) {
          errors.add(DatabaseValidationError.propertyError(
            '',
            error,
            { filename },
            []
          ));
        }
      }

      // Handle extra properties
      if (validation.extraProperties && !this.frontmatterOptions.allowUnknownProperties) {
        for (const propName of validation.extraProperties) {
          errors.add(DatabaseValidationError.unknownPropertyWarning(
            propName,
            this.databaseSchema.getPropertyNames(),
            { filename }
          ));
        }
      }

      // Handle missing properties
      if (validation.missingProperties) {
        for (const propName of validation.missingProperties) {
          errors.add(DatabaseValidationError.propertyError(
            propName,
            'Required property is missing',
            { filename },
            [{
              title: 'Add Missing Property',
              description: `Add '${propName}' to your frontmatter`,
              action: 'add_property',
              example: `${propName.toLowerCase().replace(/\s+/g, '_')}: "value"`,
            }]
          ));
        }
      }

      return errors;

    } catch (error) {
      errors.add(DatabaseValidationError.schemaError(
        `Schema validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        { filename }
      ));

      return errors;
    }
  }

  /**
   * Get example value for property type
   */
  private getTypeExample(type: string): string {
    const examples: Record<string, string> = {
      'title': '"My Page Title"',
      'rich_text': '"Some text content"',
      'number': '42',
      'checkbox': 'true',
      'select': '"Option Name"',
      'multi_select': '["Option 1", "Option 2"]',
      'date': '"2025-12-31"',
      'url': '"https://example.com"',
      'email': '"user@example.com"',
      'phone_number': '"+1-555-123-4567"',
    };

    return examples[type] || '"value"';
  }

  /**
   * Get property example from schema
   */
  private getPropertyExample(property: any): string {
    switch (property.type) {
      case 'select': {
        const selectOptions = property.config?.options;
        return selectOptions && selectOptions.length > 0
          ? `"${selectOptions[0].name}"`
          : '"Option Name"';
      }

      case 'multi_select': {
        const multiOptions = property.config?.options;
        return multiOptions && multiOptions.length > 0
          ? `["${multiOptions[0].name}"]`
          : '["Tag1", "Tag2"]';
      }

      default:
        return this.getTypeExample(property.type);
    }
  }

  /**
   * Get property description
   */
  private getPropertyDescription(property: any): string {
    const descriptions: Record<string, string> = {
      'title': 'Page title (required)',
      'rich_text': 'Text content',
      'number': 'Numeric value',
      'checkbox': 'Boolean (true/false)',
      'select': 'Single selection',
      'multi_select': 'Multiple selections',
      'date': 'Date in YYYY-MM-DD format',
      'url': 'Web URL',
      'email': 'Email address',
      'phone_number': 'Phone number',
      'created_time': 'Creation time (read-only)',
      'last_edited_time': 'Last edit time (read-only)',
      'created_by': 'Created by user (read-only)',
      'last_edited_by': 'Last edited by user (read-only)',
    };

    let description = descriptions[property.type] || property.type;

    if (property.config?.options) {
      const optionNames = property.config.options.slice(0, 3).map((opt: any) => opt.name);
      const more = property.config.options.length > 3 ? `, +${property.config.options.length - 3} more` : '';
      description += ` (${optionNames.join(', ')}${more})`;
    }

    return description;
  }

  /**
   * Create parser for specific database
   */
  public static forDatabase(
    databaseSchema: DatabaseSchema,
    options: Partial<FrontmatterParseOptions> = {}
  ): FrontmatterParser {
    return new FrontmatterParser(options, databaseSchema);
  }

  /**
   * Create strict parser with validation
   */
  public static createStrict(databaseSchema?: DatabaseSchema): FrontmatterParser {
    return new FrontmatterParser({
      strictYamlParsing: true,
      validateAgainstSchema: true,
      allowUnknownProperties: false,
      strictMode: true,
    }, databaseSchema);
  }

  /**
   * Create lenient parser
   */
  public static createLenient(): FrontmatterParser {
    return new FrontmatterParser({
      strictYamlParsing: false,
      validateAgainstSchema: false,
      allowUnknownProperties: true,
      strictMode: false,
    });
  }
}

export default FrontmatterParser;