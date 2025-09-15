/**
 * DatabaseSchema Model
 *
 * Represents a Notion database schema with properties and validation rules
 */

import { PropertyValue } from './PropertyValue.js';

export interface DatabasePropertyConfig {
  options?: Array<{ id: string; name: string; color?: string }>;
  format?: string;
  formula?: { expression: string };
  relation?: { database_id: string; synced_property_name?: string };
  rollup?: {
    relation_property_name: string;
    rollup_property_name: string;
    function: string;
  };
  number_format?: 'number' | 'number_with_commas' | 'percent' | 'dollar' | 'canadian_dollar' | 'euro' | 'pound' | 'yen' | 'ruble' | 'rupee' | 'won' | 'yuan' | 'real' | 'lira' | 'rupiah' | 'franc' | 'hong_kong_dollar' | 'new_zealand_dollar' | 'krona' | 'norwegian_krone' | 'mexican_peso' | 'rand' | 'new_taiwan_dollar' | 'danish_krone' | 'zloty' | 'baht' | 'forint' | 'koruna' | 'shekel' | 'chilean_peso' | 'philippine_peso' | 'dirham' | 'colombian_peso' | 'riyal' | 'ringgit' | 'leu' | 'argentine_peso' | 'uruguayan_peso';
}

export interface DatabaseProperty {
  id: string;
  name: string;
  type: 'title' | 'rich_text' | 'number' | 'select' | 'multi_select' | 'date' | 'checkbox' | 'url' | 'email' | 'phone_number' | 'files' | 'relation' | 'formula' | 'rollup' | 'created_time' | 'created_by' | 'last_edited_time' | 'last_edited_by' | 'people' | 'status';
  config?: DatabasePropertyConfig;
  description?: string;
  required?: boolean;
}

export interface DatabaseSchemaValidation {
  isValid: boolean;
  errors: string[];
  warnings?: string[];
  missingProperties?: string[];
  extraProperties?: string[];
}

export class DatabaseSchema {
  public readonly id: string;
  public readonly title: string;
  public readonly description: string;
  private properties: Map<string, DatabaseProperty> = new Map();
  public readonly createdTime: Date;
  public readonly lastEditedTime: Date;
  public readonly url?: string;
  public readonly isInline?: boolean;

  constructor(
    id: string,
    title: string,
    description: string = '',
    properties: DatabaseProperty[] = [],
    createdTime?: Date,
    lastEditedTime?: Date,
    url?: string,
    isInline?: boolean
  ) {
    this.id = id;
    this.title = title;
    this.description = description;
    this.createdTime = createdTime || new Date();
    this.lastEditedTime = lastEditedTime || new Date();
    this.url = url;
    this.isInline = isInline;

    // Add properties to map
    for (const property of properties) {
      this.properties.set(property.name, property);
    }
  }

  /**
   * Get all properties
   */
  public getProperties(): DatabaseProperty[] {
    return Array.from(this.properties.values());
  }

  /**
   * Get property by name
   */
  public getProperty(name: string): DatabaseProperty | undefined {
    return this.properties.get(name);
  }

  /**
   * Get property by ID
   */
  public getPropertyById(id: string): DatabaseProperty | undefined {
    return Array.from(this.properties.values()).find(prop => prop.id === id);
  }

  /**
   * Add or update property
   */
  public setProperty(property: DatabaseProperty): void {
    this.properties.set(property.name, property);
  }

  /**
   * Remove property
   */
  public removeProperty(name: string): boolean {
    return this.properties.delete(name);
  }

  /**
   * Get property names
   */
  public getPropertyNames(): string[] {
    return Array.from(this.properties.keys());
  }

  /**
   * Get property by name
   */
  public getPropertyByName(name: string): DatabaseProperty | undefined {
    return this.properties.get(name);
  }

  /**
   * Get properties by type
   */
  public getPropertiesByType(type: string): DatabaseProperty[] {
    return this.getProperties().filter(prop => prop.type === type);
  }

  /**
   * Get title property (every database has exactly one)
   */
  public getTitleProperty(): DatabaseProperty | undefined {
    return this.getPropertiesByType('title')[0];
  }

  /**
   * Check if property exists
   */
  public hasProperty(name: string): boolean {
    return this.properties.has(name);
  }

  /**
   * Get select/multi-select options for a property
   */
  public getPropertyOptions(propertyName: string): Array<{ id: string; name: string; color?: string }> {
    const property = this.getProperty(propertyName);
    if (!property || !property.config?.options) {
      return [];
    }

    return property.config.options;
  }

  /**
   * Check if a select option exists for a property
   */
  public hasSelectOption(propertyName: string, optionName: string): boolean {
    const options = this.getPropertyOptions(propertyName);
    return options.some(option => option.name === optionName);
  }

  /**
   * Get database statistics
   */
  public getStats(): {
    totalProperties: number;
    propertyTypeCount: Record<string, number>;
    hasTitle: boolean;
    selectProperties: number;
    relationProperties: number;
    formulaProperties: number;
  } {
    const properties = this.getProperties();
    const propertyTypeCount: Record<string, number> = {};

    for (const property of properties) {
      propertyTypeCount[property.type] = (propertyTypeCount[property.type] || 0) + 1;
    }

    return {
      totalProperties: properties.length,
      propertyTypeCount,
      hasTitle: propertyTypeCount.title > 0,
      selectProperties: (propertyTypeCount.select || 0) + (propertyTypeCount.multi_select || 0),
      relationProperties: propertyTypeCount.relation || 0,
      formulaProperties: propertyTypeCount.formula || 0,
    };
  }

  /**
   * Validate database schema
   */
  public validateSchema(): DatabaseSchemaValidation {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check for title property
    const titleProperties = this.getPropertiesByType('title');
    if (titleProperties.length === 0) {
      errors.push('Database must have exactly one title property');
    } else if (titleProperties.length > 1) {
      errors.push('Database cannot have multiple title properties');
    }

    // Validate individual properties
    for (const property of this.getProperties()) {
      const propertyValidation = this.validateProperty(property);
      if (!propertyValidation.isValid) {
        errors.push(...propertyValidation.errors.map(err => `Property '${property.name}': ${err}`));
      }
      if (propertyValidation.warnings) {
        warnings.push(...propertyValidation.warnings.map(warn => `Property '${property.name}': ${warn}`));
      }
    }

    // Check for duplicate property names
    const propertyNames = this.getPropertyNames();
    const duplicates = propertyNames.filter((name, index) => propertyNames.indexOf(name) !== index);
    if (duplicates.length > 0) {
      errors.push(`Duplicate property names: ${duplicates.join(', ')}`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }

  /**
   * Validate a single property
   */
  public validateProperty(property: DatabaseProperty): DatabaseSchemaValidation {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate property name
    if (!property.name || property.name.trim() === '') {
      errors.push('Property name cannot be empty');
    }

    // Validate property ID format
    if (!property.id || property.id.trim() === '') {
      errors.push('Property ID cannot be empty');
    }

    // Type-specific validation
    switch (property.type) {
      case 'select':
      case 'multi_select':
        if (!property.config?.options || property.config.options.length === 0) {
          warnings.push(`${property.type} property has no options defined`);
        } else {
          // Check for duplicate option names
          const optionNames = property.config.options.map(opt => opt.name);
          const duplicateOptions = optionNames.filter((name, index) => optionNames.indexOf(name) !== index);
          if (duplicateOptions.length > 0) {
            errors.push(`Duplicate option names: ${duplicateOptions.join(', ')}`);
          }
        }
        break;

      case 'formula':
        if (!property.config?.formula?.expression) {
          errors.push('Formula property must have an expression');
        }
        break;

      case 'relation':
        if (!property.config?.relation?.database_id) {
          errors.push('Relation property must specify a database_id');
        }
        break;

      case 'rollup':
        if (!property.config?.rollup) {
          errors.push('Rollup property must have rollup configuration');
        } else {
          const rollup = property.config.rollup;
          if (!rollup.relation_property_name) {
            errors.push('Rollup must specify relation_property_name');
          }
          if (!rollup.rollup_property_name) {
            errors.push('Rollup must specify rollup_property_name');
          }
          if (!rollup.function) {
            errors.push('Rollup must specify aggregation function');
          }
        }
        break;
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }

  /**
   * Validate property values against schema
   */
  public validatePropertyValues(propertyValues: Record<string, any>): DatabaseSchemaValidation {
    const errors: string[] = [];
    const warnings: string[] = [];
    const missingProperties: string[] = [];
    const extraProperties: string[] = [];

    // Check for required properties (title is always required)
    const titleProperty = this.getTitleProperty();
    if (titleProperty && (!propertyValues[titleProperty.name] || propertyValues[titleProperty.name] === '')) {
      missingProperties.push(titleProperty.name);
    }

    // Check all provided properties
    for (const [propName, propValue] of Object.entries(propertyValues)) {
      const property = this.getProperty(propName);

      if (!property) {
        extraProperties.push(propName);
        continue;
      }

      // Validate property value
      try {
        const propertyValueObj = PropertyValue.fromRawValue(propValue, property.type);
        const validation = propertyValueObj.validate(property);

        if (!validation.isValid) {
          errors.push(...validation.errors.map(err => `Property '${propName}': ${err}`));
        }

        if (validation.warnings) {
          warnings.push(...validation.warnings.map(warn => `Property '${propName}': ${warn}`));
        }
      } catch (error) {
        errors.push(`Property '${propName}': ${error instanceof Error ? error.message : 'Invalid value'}`);
      }
    }

    return {
      isValid: errors.length === 0 && missingProperties.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined,
      missingProperties: missingProperties.length > 0 ? missingProperties : undefined,
      extraProperties: extraProperties.length > 0 ? extraProperties : undefined,
    };
  }

  /**
   * Generate property mapping suggestions based on input keys
   */
  public suggestPropertyMappings(inputKeys: string[]): Record<string, string[]> {
    const suggestions: Record<string, string[]> = {};

    for (const inputKey of inputKeys) {
      const matches: string[] = [];
      const inputLower = inputKey.toLowerCase().replace(/[_\s-]/g, '');

      for (const propertyName of this.getPropertyNames()) {
        const propertyLower = propertyName.toLowerCase().replace(/[_\s-]/g, '');

        // Exact match
        if (inputLower === propertyLower) {
          matches.unshift(propertyName); // Add at beginning
          continue;
        }

        // Contains match
        if (propertyLower.includes(inputLower) || inputLower.includes(propertyLower)) {
          matches.push(propertyName);
          continue;
        }

        // Fuzzy match (simple Levenshtein-like)
        const similarity = this.calculateStringSimilarity(inputLower, propertyLower);
        if (similarity > 0.6) {
          matches.push(propertyName);
        }
      }

      if (matches.length > 0) {
        suggestions[inputKey] = matches;
      }
    }

    return suggestions;
  }

  /**
   * Simple string similarity calculation
   */
  private calculateStringSimilarity(str1: string, str2: string): number {
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;

    if (longer.length === 0) {
      return 1.0;
    }

    const editDistance = this.calculateEditDistance(longer, shorter);
    return (longer.length - editDistance) / longer.length;
  }

  /**
   * Calculate edit distance between two strings
   */
  private calculateEditDistance(str1: string, str2: string): number {
    const matrix: number[][] = [];

    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,  // substitution
            matrix[i][j - 1] + 1,      // insertion
            matrix[i - 1][j] + 1       // deletion
          );
        }
      }
    }

    return matrix[str2.length][str1.length];
  }

  /**
   * Convert to JSON representation
   */
  public toJSON(): object {
    return {
      id: this.id,
      title: this.title,
      description: this.description,
      properties: this.getProperties(),
      createdTime: this.createdTime.toISOString(),
      lastEditedTime: this.lastEditedTime.toISOString(),
      url: this.url,
      isInline: this.isInline,
      stats: this.getStats(),
      validation: this.validateSchema(),
    };
  }

  /**
   * Create DatabaseSchema from Notion API response
   */
  public static fromNotionResponse(response: any): DatabaseSchema {
    const properties: DatabaseProperty[] = [];

    // Convert properties from API format
    for (const [propName, propData] of Object.entries(response.properties || {})) {
      const prop = propData as any;

      const property: DatabaseProperty = {
        id: prop.id,
        name: propName,
        type: prop.type,
        config: this.convertPropertyConfig(prop),
      };

      properties.push(property);
    }

    const title = response.title?.[0]?.text?.content || 'Untitled Database';
    const description = response.description?.[0]?.text?.content || '';

    return new DatabaseSchema(
      response.id,
      title,
      description,
      properties,
      new Date(response.created_time),
      new Date(response.last_edited_time),
      response.url,
      response.is_inline
    );
  }

  /**
   * Convert Notion property config to our format
   */
  private static convertPropertyConfig(propData: any): DatabasePropertyConfig | undefined {
    const config: DatabasePropertyConfig = {};

    switch (propData.type) {
      case 'select':
      case 'multi_select':
        if (propData[propData.type]?.options) {
          config.options = propData[propData.type].options;
        }
        break;

      case 'number':
        if (propData.number?.format) {
          config.number_format = propData.number.format;
        }
        break;

      case 'formula':
        if (propData.formula?.expression) {
          config.formula = { expression: propData.formula.expression };
        }
        break;

      case 'relation':
        if (propData.relation?.database_id) {
          config.relation = {
            database_id: propData.relation.database_id,
            synced_property_name: propData.relation.synced_property_name,
          };
        }
        break;

      case 'rollup':
        if (propData.rollup) {
          config.rollup = {
            relation_property_name: propData.rollup.relation_property_name,
            rollup_property_name: propData.rollup.rollup_property_name,
            function: propData.rollup.function,
          };
        }
        break;
    }

    return Object.keys(config).length > 0 ? config : undefined;
  }

  /**
   * Create a simple test schema
   */
  public static createTestSchema(): DatabaseSchema {
    const properties: DatabaseProperty[] = [
      {
        id: 'title-1',
        name: 'Title',
        type: 'title',
      },
      {
        id: 'status-1',
        name: 'Status',
        type: 'select',
        config: {
          options: [
            { id: 'in-progress', name: 'In Progress', color: 'yellow' },
            { id: 'done', name: 'Done', color: 'green' },
            { id: 'not-started', name: 'Not Started', color: 'red' },
          ],
        },
      },
      {
        id: 'priority-1',
        name: 'Priority',
        type: 'select',
        config: {
          options: [
            { id: 'high', name: 'High', color: 'red' },
            { id: 'medium', name: 'Medium', color: 'yellow' },
            { id: 'low', name: 'Low', color: 'green' },
          ],
        },
      },
      {
        id: 'due-date-1',
        name: 'Due Date',
        type: 'date',
      },
      {
        id: 'completed-1',
        name: 'Completed',
        type: 'checkbox',
      },
    ];

    return new DatabaseSchema(
      'test-database-id',
      'Test Database',
      'A test database schema',
      properties
    );
  }
}

export default DatabaseSchema;