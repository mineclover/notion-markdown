/**
 * SchemaIntrospectionService
 *
 * Provides comprehensive database schema inspection, analysis,
 * and documentation generation capabilities.
 */

import { DatabaseSchema, DatabaseProperty } from '../../core/models/DatabaseSchema.js';
import { PropertyTypeMapper } from './PropertyTypeMapper.js';
import { DatabaseService } from './DatabaseService.js';

export interface SchemaAnalysisResult {
  schema: DatabaseSchema;
  statistics: SchemaStatistics;
  recommendations: SchemaRecommendation[];
  compatibility: CompatibilityAnalysis;
}

export interface SchemaStatistics {
  totalProperties: number;
  propertyTypes: Record<string, number>;
  requiredProperties: string[];
  optionalProperties: string[];
  readOnlyProperties: string[];
  configurableProperties: string[];
}

export interface SchemaRecommendation {
  type: 'optimization' | 'compatibility' | 'validation' | 'naming';
  severity: 'info' | 'warning' | 'error';
  property?: string;
  message: string;
  suggestion?: string;
}

export interface CompatibilityAnalysis {
  frontmatterSupported: string[];
  frontmatterUnsupported: string[];
  typeConversionWarnings: string[];
  requiredMappings: Record<string, string>;
}

export interface PropertyDocumentation {
  name: string;
  type: string;
  description: string;
  required: boolean;
  readOnly: boolean;
  configuration?: any;
  examples?: any[];
  validation?: {
    rules: string[];
    examples: {
      valid: any[];
      invalid: any[];
    };
  };
}

export interface SchemaDocumentation {
  database: {
    id: string;
    title: string;
    url: string;
  };
  properties: PropertyDocumentation[];
  frontmatterExample: string;
  mappingGuidance: {
    automatic: Record<string, string>;
    manual: Record<string, string[]>;
  };
  integrationInstructions: string[];
}

export class SchemaIntrospectionService {
  private databaseService: DatabaseService;

  constructor(databaseService: DatabaseService) {
    this.databaseService = databaseService;
  }

  /**
   * Perform comprehensive schema analysis
   */
  public async analyzeSchema(databaseId: string): Promise<SchemaAnalysisResult> {
    try {
      // Get database schema
      const schemaResponse = await this.databaseService.getDatabaseSchema(databaseId);
      if (!schemaResponse.success || !schemaResponse.data) {
        throw new Error(schemaResponse.error || 'Failed to retrieve database schema');
      }

      const schema = schemaResponse.data;

      // Generate statistics
      const statistics = this.generateStatistics(schema);

      // Generate recommendations
      const recommendations = this.generateRecommendations(schema, statistics);

      // Analyze compatibility
      const compatibility = this.analyzeCompatibility(schema);

      return {
        schema,
        statistics,
        recommendations,
        compatibility
      };

    } catch (error) {
      throw new Error(`Schema analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Generate comprehensive documentation for the database schema
   */
  public async generateDocumentation(databaseId: string): Promise<SchemaDocumentation> {
    const analysis = await this.analyzeSchema(databaseId);
    const { schema, statistics, compatibility } = analysis;

    // Generate property documentation
    const properties: PropertyDocumentation[] = schema.getProperties().map(prop =>
      this.generatePropertyDocumentation(prop)
    );

    // Generate frontmatter example
    const frontmatterExample = this.generateFrontmatterExample(schema);

    // Generate mapping guidance
    const mappingGuidance = this.generateMappingGuidance(schema, compatibility);

    // Generate integration instructions
    const integrationInstructions = this.generateIntegrationInstructions(schema, statistics);

    return {
      database: {
        id: databaseId,
        title: schema.title,
        url: `https://notion.so/${databaseId.replace(/-/g, '')}`
      },
      properties,
      frontmatterExample,
      mappingGuidance,
      integrationInstructions
    };
  }

  /**
   * Validate frontmatter structure against schema
   */
  public async validateFrontmatterStructure(
    databaseId: string,
    frontmatter: Record<string, any>
  ): Promise<{
    isValid: boolean;
    analysis: SchemaAnalysisResult;
    mappingSuggestions: Record<string, string[]>;
    validationIssues: SchemaRecommendation[];
  }> {
    const analysis = await this.analyzeSchema(databaseId);
    const { schema } = analysis;

    // Get mapping suggestions
    const mappingSuggestions = PropertyTypeMapper.suggestPropertyMappings(
      Object.keys(frontmatter),
      schema
    );

    // Validate property mappings
    const mappingValidation = PropertyTypeMapper.validatePropertyMappings(
      frontmatter,
      schema
    );

    // Convert validation results to recommendations
    const validationIssues: SchemaRecommendation[] = [
      ...mappingValidation.errors.map(error => ({
        type: 'validation' as const,
        severity: 'error' as const,
        message: error
      })),
      ...mappingValidation.warnings.map(warning => ({
        type: 'compatibility' as const,
        severity: 'warning' as const,
        message: warning
      }))
    ];

    return {
      isValid: mappingValidation.isValid,
      analysis,
      mappingSuggestions,
      validationIssues
    };
  }

  /**
   * Compare schemas to detect changes
   */
  public compareSchemas(
    oldSchema: DatabaseSchema,
    newSchema: DatabaseSchema
  ): {
    added: DatabaseProperty[];
    removed: DatabaseProperty[];
    modified: Array<{
      property: string;
      oldType: string;
      newType: string;
      changes: string[];
    }>;
    unchanged: DatabaseProperty[];
  } {
    const oldProps = oldSchema.getProperties();
    const newProps = newSchema.getProperties();
    const oldPropMap = new Map(oldProps.map(p => [p.name, p]));
    const newPropMap = new Map(newProps.map(p => [p.name, p]));

    const added: DatabaseProperty[] = [];
    const removed: DatabaseProperty[] = [];
    const modified: Array<{
      property: string;
      oldType: string;
      newType: string;
      changes: string[];
    }> = [];
    const unchanged: DatabaseProperty[] = [];

    // Find added properties
    for (const newProp of newProps) {
      if (!oldPropMap.has(newProp.name)) {
        added.push(newProp);
      }
    }

    // Find removed and modified properties
    for (const oldProp of oldProps) {
      const newProp = newPropMap.get(oldProp.name);

      if (!newProp) {
        removed.push(oldProp);
      } else if (oldProp.type !== newProp.type) {
        const changes = this.detectPropertyChanges(oldProp, newProp);
        modified.push({
          property: oldProp.name,
          oldType: oldProp.type,
          newType: newProp.type,
          changes
        });
      } else {
        unchanged.push(oldProp);
      }
    }

    return { added, removed, modified, unchanged };
  }

  /**
   * Generate schema statistics
   */
  private generateStatistics(schema: DatabaseSchema): SchemaStatistics {
    const properties = schema.getProperties();
    const propertyTypes: Record<string, number> = {};
    const requiredProperties: string[] = [];
    const optionalProperties: string[] = [];
    const readOnlyProperties: string[] = [];
    const configurableProperties: string[] = [];

    for (const prop of properties) {
      // Count property types
      propertyTypes[prop.type] = (propertyTypes[prop.type] || 0) + 1;

      // Categorize properties
      if (prop.type === 'title') {
        requiredProperties.push(prop.name);
      } else {
        optionalProperties.push(prop.name);
      }

      if (PropertyTypeMapper.isReadOnlyType(prop.type)) {
        readOnlyProperties.push(prop.name);
      } else {
        configurableProperties.push(prop.name);
      }
    }

    return {
      totalProperties: properties.length,
      propertyTypes,
      requiredProperties,
      optionalProperties,
      readOnlyProperties,
      configurableProperties
    };
  }

  /**
   * Generate schema recommendations
   */
  private generateRecommendations(
    schema: DatabaseSchema,
    statistics: SchemaStatistics
  ): SchemaRecommendation[] {
    const recommendations: SchemaRecommendation[] = [];
    const properties = schema.getProperties();

    // Check for title property
    const titleProperty = properties.find(p => p.type === 'title');
    if (!titleProperty) {
      recommendations.push({
        type: 'validation',
        severity: 'error',
        message: 'Database must have a title property',
        suggestion: 'Add a title property to enable proper page creation'
      });
    }

    // Check for too many select options
    for (const prop of properties) {
      if ((prop.type === 'select' || prop.type === 'multi_select') && prop.config?.options) {
        const optionCount = prop.config.options.length;
        if (optionCount > 100) {
          recommendations.push({
            type: 'optimization',
            severity: 'warning',
            property: prop.name,
            message: `Property '${prop.name}' has ${optionCount} options, which may impact performance`,
            suggestion: 'Consider using rich_text or splitting into multiple properties'
          });
        }
      }
    }

    // Check for naming conventions
    for (const prop of properties) {
      if (prop.name.includes('_') && prop.name.toLowerCase() === prop.name) {
        recommendations.push({
          type: 'naming',
          severity: 'info',
          property: prop.name,
          message: `Property '${prop.name}' uses snake_case naming`,
          suggestion: 'Consider using "Title Case" for better readability in Notion'
        });
      }
    }

    // Check for redundant properties
    const textProperties = properties.filter(p =>
      p.type === 'rich_text' || p.type === 'title'
    );
    if (textProperties.length > 5) {
      recommendations.push({
        type: 'optimization',
        severity: 'info',
        message: `Database has ${textProperties.length} text properties`,
        suggestion: 'Consider consolidating similar text fields or using templates'
      });
    }

    return recommendations;
  }

  /**
   * Analyze frontmatter compatibility
   */
  private analyzeCompatibility(schema: DatabaseSchema): CompatibilityAnalysis {
    const properties = schema.getProperties();
    const frontmatterSupported: string[] = [];
    const frontmatterUnsupported: string[] = [];
    const typeConversionWarnings: string[] = [];
    const requiredMappings: Record<string, string> = {};

    for (const prop of properties) {
      if (PropertyTypeMapper.isReadOnlyType(prop.type)) {
        frontmatterUnsupported.push(prop.name);
      } else {
        frontmatterSupported.push(prop.name);

        // Check for type conversion warnings
        if (prop.type === 'relation') {
          typeConversionWarnings.push(`${prop.name}: Relation properties require valid page IDs`);
        } else if (prop.type === 'people') {
          typeConversionWarnings.push(`${prop.name}: People properties require valid user IDs`);
        } else if (prop.type === 'files') {
          typeConversionWarnings.push(`${prop.name}: File properties require valid file URLs`);
        }

        // Check for required mappings
        if (prop.name.includes(' ') || prop.name.includes('-')) {
          const suggested = prop.name.replace(/[\s-]+/g, '_').toLowerCase();
          requiredMappings[suggested] = prop.name;
        }
      }
    }

    return {
      frontmatterSupported,
      frontmatterUnsupported,
      typeConversionWarnings,
      requiredMappings
    };
  }

  /**
   * Generate property documentation
   */
  private generatePropertyDocumentation(prop: DatabaseProperty): PropertyDocumentation {
    const examples = this.generatePropertyExamples(prop);
    const validation = this.generatePropertyValidation(prop);

    return {
      name: prop.name,
      type: prop.type,
      description: PropertyTypeMapper.getPropertyTypeDescription(prop.type),
      required: prop.type === 'title',
      readOnly: PropertyTypeMapper.isReadOnlyType(prop.type),
      configuration: prop.config,
      examples,
      validation
    };
  }

  /**
   * Generate examples for a property type
   */
  private generatePropertyExamples(prop: DatabaseProperty): any[] {
    switch (prop.type) {
      case 'title':
      case 'rich_text':
        return ['Sample Text', 'Another Example'];

      case 'number':
        return [42, 3.14, 0];

      case 'checkbox':
        return [true, false];

      case 'select':
        if (prop.config?.options) {
          return prop.config.options.slice(0, 3).map((opt: any) => opt.name);
        }
        return ['Option 1', 'Option 2'];

      case 'multi_select':
        if (prop.config?.options) {
          const options = prop.config.options.slice(0, 3).map((opt: any) => opt.name);
          return [options, options.slice(0, 2)];
        }
        return [['Tag1', 'Tag2'], ['Tag3']];

      case 'date':
        return ['2024-01-01', '2024-12-31T23:59:59.999Z'];

      case 'url':
        return ['https://example.com', 'https://notion.so'];

      case 'email':
        return ['user@example.com', 'test@domain.org'];

      case 'phone_number':
        return ['+1-555-123-4567', '(555) 987-6543'];

      default:
        return [];
    }
  }

  /**
   * Generate property validation rules
   */
  private generatePropertyValidation(prop: DatabaseProperty): {
    rules: string[];
    examples: { valid: any[]; invalid: any[] };
  } | undefined {
    const rules: string[] = [];
    const valid: any[] = [];
    const invalid: any[] = [];

    switch (prop.type) {
      case 'title':
        rules.push('Must be a non-empty string');
        valid.push('Valid Title', 'Another Title');
        invalid.push('', null, 123);
        break;

      case 'number':
        rules.push('Must be a numeric value');
        valid.push(42, 3.14, 0, -1);
        invalid.push('text', true, []);
        break;

      case 'checkbox':
        rules.push('Must be a boolean value');
        valid.push(true, false);
        invalid.push('yes', 1, 0);
        break;

      case 'date':
        rules.push('Must be a valid ISO date string');
        valid.push('2024-01-01', '2024-12-31T23:59:59.999Z');
        invalid.push('invalid-date', '2024/01/01', 'tomorrow');
        break;

      case 'url':
        rules.push('Must be a valid URL');
        valid.push('https://example.com', 'http://test.org');
        invalid.push('not-a-url', 'ftp://invalid');
        break;

      case 'email':
        rules.push('Must be a valid email address');
        valid.push('user@example.com', 'test@domain.org');
        invalid.push('invalid-email', 'user@', '@domain.com');
        break;

      case 'select':
        if (prop.config?.options) {
          rules.push('Must be one of the predefined options');
          valid.push(...prop.config.options.slice(0, 2).map((opt: any) => opt.name));
          invalid.push('Non-existent Option');
        }
        break;

      case 'multi_select':
        if (prop.config?.options) {
          rules.push('Must be an array of predefined options');
          valid.push(prop.config.options.slice(0, 2).map((opt: any) => opt.name));
          invalid.push(['Non-existent Option'], 'string-instead-of-array');
        }
        break;

      default:
        return undefined;
    }

    return { rules, examples: { valid, invalid } };
  }

  /**
   * Generate frontmatter example
   */
  private generateFrontmatterExample(schema: DatabaseSchema): string {
    const properties = schema.getProperties().filter(
      p => !PropertyTypeMapper.isReadOnlyType(p.type)
    );

    const frontmatter: Record<string, any> = {};

    for (const prop of properties) {
      const examples = this.generatePropertyExamples(prop);
      if (examples.length > 0) {
        frontmatter[prop.name] = examples[0];
      }
    }

    const yamlLines = ['---'];
    for (const [key, value] of Object.entries(frontmatter)) {
      if (Array.isArray(value)) {
        yamlLines.push(`${key}:`);
        for (const item of value) {
          yamlLines.push(`  - "${item}"`);
        }
      } else if (typeof value === 'string') {
        yamlLines.push(`${key}: "${value}"`);
      } else {
        yamlLines.push(`${key}: ${value}`);
      }
    }
    yamlLines.push('---', '', '# Your markdown content here');

    return yamlLines.join('\n');
  }

  /**
   * Generate mapping guidance
   */
  private generateMappingGuidance(
    schema: DatabaseSchema,
    compatibility: CompatibilityAnalysis
  ): { automatic: Record<string, string>; manual: Record<string, string[]> } {
    const automatic: Record<string, string> = {};
    const manual: Record<string, string[]> = {};

    // Automatic mappings from compatibility analysis
    Object.assign(automatic, compatibility.requiredMappings);

    // Manual mapping suggestions
    const properties = schema.getProperties();
    for (const prop of properties) {
      if (!PropertyTypeMapper.isReadOnlyType(prop.type)) {
        const suggestions = PropertyTypeMapper.suggestPropertyMappings(
          [prop.name.toLowerCase().replace(/\s+/g, '_')],
          schema
        );

        if (Object.keys(suggestions).length > 0) {
          manual[prop.name] = Object.values(suggestions)[0] || [];
        }
      }
    }

    return { automatic, manual };
  }

  /**
   * Generate integration instructions
   */
  private generateIntegrationInstructions(
    schema: DatabaseSchema,
    statistics: SchemaStatistics
  ): string[] {
    const instructions: string[] = [
      '1. Add YAML frontmatter to the top of your markdown file',
      '2. Include all required properties (especially the title)',
      '3. Use the correct data types for each property'
    ];

    if (statistics.readOnlyProperties.length > 0) {
      instructions.push(`4. Read-only properties (${statistics.readOnlyProperties.join(', ')}) will be automatically set by Notion`);
    }

    if (Object.keys(statistics.propertyTypes).includes('select') || Object.keys(statistics.propertyTypes).includes('multi_select')) {
      instructions.push('5. For select/multi-select properties, use values that exactly match the options in your database');
    }

    if (Object.keys(statistics.propertyTypes).includes('relation')) {
      instructions.push('6. For relation properties, use valid page IDs from the related database');
    }

    instructions.push(
      '7. Test your frontmatter using the validate command before uploading',
      '8. Use the inspect command to view your database schema at any time'
    );

    return instructions;
  }

  /**
   * Detect changes between property configurations
   */
  private detectPropertyChanges(oldProp: DatabaseProperty, newProp: DatabaseProperty): string[] {
    const changes: string[] = [];

    if (oldProp.type !== newProp.type) {
      changes.push(`Type changed from ${oldProp.type} to ${newProp.type}`);
    }

    // Check for configuration changes
    if (oldProp.config && newProp.config) {
      if ((oldProp.type === 'select' || oldProp.type === 'multi_select') &&
          (newProp.type === 'select' || newProp.type === 'multi_select')) {

        const oldOptions = oldProp.config.options?.map((opt: any) => opt.name) || [];
        const newOptions = newProp.config.options?.map((opt: any) => opt.name) || [];

        const addedOptions = newOptions.filter(opt => !oldOptions.includes(opt));
        const removedOptions = oldOptions.filter(opt => !newOptions.includes(opt));

        if (addedOptions.length > 0) {
          changes.push(`Added options: ${addedOptions.join(', ')}`);
        }

        if (removedOptions.length > 0) {
          changes.push(`Removed options: ${removedOptions.join(', ')}`);
        }
      }
    }

    return changes;
  }

  /**
   * Create service instance from database service
   */
  public static fromDatabaseService(databaseService: DatabaseService): SchemaIntrospectionService {
    return new SchemaIntrospectionService(databaseService);
  }
}

export default SchemaIntrospectionService;