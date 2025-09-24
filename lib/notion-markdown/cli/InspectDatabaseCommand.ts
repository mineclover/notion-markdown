/**
 * InspectDatabaseCommand
 *
 * CLI command for inspecting Notion database schemas and properties
 */

import { DatabaseService } from '../services/database/DatabaseService.js';
import { DatabaseSchema } from '../core/models/DatabaseSchema.js';
import { APIConfig } from '../core/models/api-config.js';
import { Logger } from '../core/utils/logger.js';

export interface InspectDatabaseOptions {
  databaseId: string;
  apiKey?: string;
  showProperties?: boolean;
  showStats?: boolean;
  showMappings?: boolean;
  format?: 'simple' | 'json' | 'structured' | 'compact' | 'template';
  frontmatterKeys?: string[];
  verbose?: boolean;
  debug?: boolean;
}

export interface InspectDatabaseResult {
  success: boolean;
  message: string;
  database?: {
    id: string;
    title: string;
    url: string;
    description?: string;
    created: Date;
    lastEdited: Date;
  };
  properties?: Array<{
    name: string;
    type: string;
    id: string;
    required?: boolean;
    options?: any[];
    config?: any;
    description?: string;
  }>;
  statistics?: {
    totalProperties: number;
    requiredProperties: number;
    readOnlyProperties: number;
    propertyTypes: Record<string, number>;
  };
  suggestions?: {
    mappings?: Record<string, string[]>;
    template?: string;
    examples?: Array<{
      property: string;
      type: string;
      example: string;
    }>;
  };
  metadata?: {
    databaseId: string;
    inspectedAt: Date;
    inspectionDuration: number;
  };
}

export class InspectDatabaseCommand {
  private databaseService: DatabaseService;
  private logger: Logger;

  constructor(apiKey: string, options: { debug?: boolean; verbose?: boolean } = {}) {
    const config = APIConfig.fromEnvironment();
    config.setNotionApiKey(apiKey);

    this.databaseService = new DatabaseService({
      apiKey,
      enableLogging: options.debug || options.verbose,
    });

    this.logger = Logger.configure({
      level: options.debug ? 'debug' : options.verbose ? 'info' : 'warn',
      format: options.debug ? 'structured' : 'simple',
      enableColors: true,
    });
  }

  /**
   * Execute the inspection command
   */
  public async execute(options: InspectDatabaseOptions): Promise<InspectDatabaseResult> {
    const startTime = Date.now();

    try {
      this.logger.info('Starting database inspection', {
        databaseId: options.databaseId,
        showProperties: options.showProperties,
        showStats: options.showStats,
      });

      // Step 1: Fetch database schema
      const schemaResponse = await this.databaseService.getDatabaseSchema(options.databaseId);

      if (!schemaResponse.success) {
        throw new Error(`Failed to fetch database schema: ${schemaResponse.error}`);
      }

      const schema = schemaResponse.data;

      // Step 2: Extract basic database information
      const database = {
        id: schema.id,
        title: schema.title,
        url: schema.url || `https://notion.so/${schema.id}`,
        description: schema.description,
        created: schema.createdTime,
        lastEdited: schema.lastEditedTime,
      };

      // Step 3: Extract properties if requested
      let properties;
      if (options.showProperties !== false) {
        properties = schema.getProperties().map(prop => ({
          name: prop.name,
          type: prop.type,
          id: prop.id,
          required: prop.required,
          options: prop.config?.options,
          config: prop.config,
          description: prop.description,
        }));
      }

      // Step 4: Calculate statistics if requested
      let statistics;
      if (options.showStats !== false) {
        const stats = schema.getStats();
        statistics = {
          totalProperties: stats.totalProperties,
          requiredProperties: 0, // Calculate required properties later
          readOnlyProperties: 0, // Calculate read-only properties later
          propertyTypes: stats.propertyTypeCount,
        };
      }

      // Step 5: Generate suggestions if requested
      let suggestions;
      if (options.showMappings !== false || options.frontmatterKeys) {
        suggestions = {};

        // Property mappings
        if (options.frontmatterKeys && options.frontmatterKeys.length > 0) {
          suggestions.mappings = schema.suggestPropertyMappings(options.frontmatterKeys);
        }

        // Frontmatter template
        if (options.format === 'template') {
          suggestions.template = this.generateFrontmatterTemplate(schema, options.verbose);
        }

        // Property examples
        suggestions.examples = this.generatePropertyExamples(schema);
      }

      const duration = Date.now() - startTime;

      const result: InspectDatabaseResult = {
        success: true,
        message: 'Database inspection completed successfully',
        database,
        properties,
        statistics,
        suggestions,
        metadata: {
          databaseId: options.databaseId,
          inspectedAt: new Date(),
          inspectionDuration: duration,
        },
      };

      this.logger.info('Inspection completed', {
        databaseTitle: database.title,
        propertyCount: statistics?.totalProperties,
        duration,
      });

      return result;

    } catch (error) {
      this.logger.error('Inspection command failed', {
        databaseId: options.databaseId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      return {
        success: false,
        message: `Database inspection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        metadata: {
          databaseId: options.databaseId,
          inspectedAt: new Date(),
          inspectionDuration: Date.now() - startTime,
        },
      };
    }
  }

  /**
   * Generate frontmatter template from schema
   */
  private generateFrontmatterTemplate(schema: DatabaseSchema, includeOptional: boolean = false): string {
    const lines: string[] = ['---'];
    const properties = schema.getProperties();

    // Required properties first
    for (const property of properties) {
      if (property.type === 'title' || property.required) {
        const key = property.name.toLowerCase().replace(/\s+/g, '_');
        const example = this.getPropertyExample(property);
        lines.push(`${key}: ${example}`);
      }
    }

    // Optional properties
    if (includeOptional) {
      lines.push('');
      lines.push('# Optional properties:');

      for (const property of properties) {
        if (property.type === 'title' || property.required) continue;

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
   * Generate property examples
   */
  private generatePropertyExamples(schema: DatabaseSchema): Array<{
    property: string;
    type: string;
    example: string;
  }> {
    return schema.getProperties().map(property => ({
      property: property.name,
      type: property.type,
      example: this.getPropertyExample(property),
    }));
  }

  /**
   * Get example value for property
   */
  private getPropertyExample(property: any): string {
    switch (property.type) {
      case 'title':
        return '"Page Title"';

      case 'rich_text':
        return '"Some text content"';

      case 'number':
        return '42';

      case 'checkbox':
        return 'true';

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

      case 'date':
        return '"2025-12-31"';

      case 'url':
        return '"https://example.com"';

      case 'email':
        return '"user@example.com"';

      case 'phone_number':
        return '"+1-555-123-4567"';

      case 'people':
        return '["User Name"]';

      case 'files':
        return '["file.pdf"]';

      case 'relation':
        return '["Related Page"]';

      case 'rollup':
        return '"Calculated Value"';

      case 'formula':
        return '"Formula Result"';

      default:
        return '"value"';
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
      'people': 'User references',
      'files': 'File attachments',
      'relation': 'Related pages',
      'rollup': 'Aggregated values',
      'formula': 'Calculated values',
      'created_time': 'Creation time (read-only)',
      'last_edited_time': 'Last edit time (read-only)',
      'created_by': 'Created by user (read-only)',
      'last_edited_by': 'Last edited by user (read-only)',
    };

    let description = descriptions[property.type] || property.type;

    if (property.config?.options && property.config.options.length > 0) {
      const optionNames = property.config.options.slice(0, 3).map((opt: any) => opt.name);
      const more = property.config.options.length > 3 ? `, +${property.config.options.length - 3} more` : '';
      description += ` (${optionNames.join(', ')}${more})`;
    }

    return description;
  }

  /**
   * Display formatted result
   */
  public displayResult(result: InspectDatabaseResult, options: InspectDatabaseOptions): void {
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

      case 'template':
        this.displayTemplateResult(result, options);
        break;

      default:
        this.displaySimpleResult(result, options);
        break;
    }
  }

  /**
   * Display simple result format
   */
  private displaySimpleResult(result: InspectDatabaseResult, options: InspectDatabaseOptions): void {
    if (!result.success) {
      console.log(`❌ ${result.message}`);
      return;
    }

    if (result.database) {
      console.log(`📊 Database: ${result.database.title}`);
      console.log(`🆔 ID: ${result.database.id}`);
    }

    if (result.statistics) {
      console.log(`📝 Properties: ${result.statistics.totalProperties} total`);
      if (result.statistics.requiredProperties > 0) {
        console.log(`🔴 Required: ${result.statistics.requiredProperties}`);
      }
    }

    if (result.properties && options.verbose) {
      console.log('\n📋 Properties:');
      result.properties.forEach(prop => {
        const required = prop.required ? ' (required)' : '';
        console.log(`  • ${prop.name}: ${prop.type}${required}`);
      });
    }

    if (result.suggestions?.mappings && Object.keys(result.suggestions.mappings).length > 0) {
      console.log('\n💡 Property Mappings:');
      for (const [key, suggestions] of Object.entries(result.suggestions.mappings)) {
        console.log(`  ${key} → ${suggestions.join(', ')}`);
      }
    }
  }

  /**
   * Display structured result format
   */
  private displayStructuredResult(result: InspectDatabaseResult, options: InspectDatabaseOptions): void {
    console.log('📊 Database Schema Inspection');
    console.log('=============================');

    if (result.database) {
      console.log('\n🏢 Database Information:');
      console.log(`  Title: ${result.database.title}`);
      console.log(`  ID: ${result.database.id}`);
      console.log(`  URL: ${result.database.url}`);
      console.log(`  Created: ${result.database.created.toISOString()}`);
      console.log(`  Last Edited: ${result.database.lastEdited.toISOString()}`);
    }

    if (result.statistics) {
      console.log('\n📊 Statistics:');
      console.log(`  Total Properties: ${result.statistics.totalProperties}`);
      console.log(`  Required Properties: ${result.statistics.requiredProperties}`);
      console.log(`  Read-Only Properties: ${result.statistics.readOnlyProperties}`);

      if (Object.keys(result.statistics.propertyTypes).length > 0) {
        console.log('\n  📋 Property Types:');
        for (const [type, count] of Object.entries(result.statistics.propertyTypes)) {
          console.log(`    ${type}: ${count}`);
        }
      }
    }

    if (result.properties && result.properties.length > 0) {
      console.log('\n📝 Properties:');
      result.properties.forEach((prop, index) => {
        const required = prop.required ? ' ⚠️ REQUIRED' : '';
        console.log(`  ${index + 1}. ${prop.name} (${prop.type})${required}`);

        if (options.verbose && prop.options && prop.options.length > 0) {
          console.log(`     Options: ${prop.options.map((opt: any) => opt.name).join(', ')}`);
        }

        if (prop.description) {
          console.log(`     Description: ${prop.description}`);
        }
      });
    }

    if (result.suggestions?.mappings && Object.keys(result.suggestions.mappings).length > 0) {
      console.log('\n💡 Property Mappings:');
      for (const [key, suggestions] of Object.entries(result.suggestions.mappings)) {
        console.log(`  ${key}:`);
        suggestions.forEach(suggestion => {
          console.log(`    → ${suggestion}`);
        });
      }
    }

    if (result.suggestions?.examples && result.suggestions.examples.length > 0) {
      console.log('\n📋 Property Examples:');
      result.suggestions.examples.forEach(example => {
        console.log(`  ${example.property} (${example.type}): ${example.example}`);
      });
    }
  }

  /**
   * Display compact result format
   */
  private displayCompactResult(result: InspectDatabaseResult, options: InspectDatabaseOptions): void {
    if (!result.success) {
      console.log(`❌ ${result.message}`);
      return;
    }

    let summary = `📊 ${result.database?.title || 'Database'}`;

    if (result.statistics) {
      summary += ` | 📝 ${result.statistics.totalProperties} props`;
      if (result.statistics.requiredProperties > 0) {
        summary += ` | 🔴 ${result.statistics.requiredProperties} req`;
      }
    }

    if (result.metadata) {
      summary += ` | ⏱️ ${result.metadata.inspectionDuration}ms`;
    }

    console.log(summary);

    if (result.properties && result.properties.length > 0) {
      const requiredProps = result.properties.filter(p => p.required).map(p => p.name);
      if (requiredProps.length > 0) {
        console.log(`  🔴 Required: ${requiredProps.join(', ')}`);
      }
    }
  }

  /**
   * Display template result format
   */
  private displayTemplateResult(result: InspectDatabaseResult, options: InspectDatabaseOptions): void {
    if (!result.success) {
      console.log(`❌ ${result.message}`);
      return;
    }

    if (result.suggestions?.template) {
      console.log('📝 Frontmatter Template:');
      console.log('');
      console.log(result.suggestions.template);
      console.log('');
    }

    if (result.suggestions?.examples && result.suggestions.examples.length > 0) {
      console.log('💡 Property Examples:');
      result.suggestions.examples.forEach(example => {
        console.log(`# ${example.property}: ${example.example} # ${this.getPropertyDescription({ type: example.type })}`);
      });
    }
  }

  /**
   * Create command with API key
   */
  public static create(apiKey: string, options: { debug?: boolean; verbose?: boolean } = {}): InspectDatabaseCommand {
    return new InspectDatabaseCommand(apiKey, options);
  }
}

export default InspectDatabaseCommand;