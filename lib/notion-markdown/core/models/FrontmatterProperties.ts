/**
 * FrontmatterProperties Model
 *
 * Handles YAML frontmatter parsing and property type mapping for database uploads
 */

import * as yaml from 'js-yaml';

export interface PropertyMapping {
  [frontmatterKey: string]: string; // Maps frontmatter key to database property name
}

export interface PropertyTypeMapping {
  [databaseProperty: string]: string; // Maps database property to expected type
}

export class FrontmatterProperties {
  private properties: Record<string, any> = {};
  private propertyMappings: PropertyMapping = {};
  private propertyTypes: PropertyTypeMapping = {};
  private rawYaml: string = '';
  private parseErrors: string[] = [];

  constructor(
    yamlContent: string = '',
    customMappings: PropertyMapping = {},
    customTypes: PropertyTypeMapping = {}
  ) {
    this.rawYaml = yamlContent;
    this.propertyMappings = { ...customMappings };
    this.propertyTypes = { ...customTypes };

    if (yamlContent.trim()) {
      this.parseYaml(yamlContent);
    }
  }

  /**
   * Parse YAML frontmatter content
   */
  private parseYaml(yamlContent: string): void {
    try {
      const parsed = yaml.load(yamlContent);

      if (typeof parsed === 'object' && parsed !== null) {
        this.properties = parsed as Record<string, any>;
        this.generateDefaultMappings();
      } else {
        this.parseErrors.push('Frontmatter must be a YAML object');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown YAML parsing error';
      this.parseErrors.push(`YAML parsing error: ${errorMessage}`);
    }
  }

  /**
   * Generate default property mappings (frontmatter key -> database property)
   */
  private generateDefaultMappings(): void {
    for (const key of Object.keys(this.properties)) {
      if (!this.propertyMappings[key]) {
        // Convert snake_case to Title Case for default mapping
        const titleCase = key
          .replace(/_/g, ' ')
          .replace(/\b\w/g, l => l.toUpperCase());

        this.propertyMappings[key] = titleCase;
      }
    }
  }

  /**
   * Get all frontmatter properties
   */
  public getProperties(): Record<string, any> {
    return { ...this.properties };
  }

  /**
   * Get a specific property value
   */
  public getProperty(key: string): any {
    return this.properties[key];
  }

  /**
   * Set a property value
   */
  public setProperty(key: string, value: any): void {
    this.properties[key] = value;

    // Update default mapping if not exists
    if (!this.propertyMappings[key]) {
      const titleCase = key
        .replace(/_/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase());
      this.propertyMappings[key] = titleCase;
    }
  }

  /**
   * Remove a property
   */
  public removeProperty(key: string): void {
    delete this.properties[key];
    delete this.propertyMappings[key];
  }

  /**
   * Get property mappings
   */
  public getPropertyMappings(): PropertyMapping {
    return { ...this.propertyMappings };
  }

  /**
   * Set custom property mapping
   */
  public setPropertyMapping(frontmatterKey: string, databaseProperty: string): void {
    this.propertyMappings[frontmatterKey] = databaseProperty;
  }

  /**
   * Get property type mappings
   */
  public getPropertyTypes(): PropertyTypeMapping {
    return { ...this.propertyTypes };
  }

  /**
   * Set property type mapping
   */
  public setPropertyType(databaseProperty: string, type: string): void {
    this.propertyTypes[databaseProperty] = type;
  }

  /**
   * Infer property type from value
   */
  public inferPropertyType(value: any): string {
    if (value === null || value === undefined) {
      return 'rich_text';
    }

    if (typeof value === 'boolean') {
      return 'checkbox';
    }

    if (typeof value === 'number') {
      return 'number';
    }

    if (typeof value === 'string') {
      // Check for date patterns
      const datePatterns = [
        /^\d{4}-\d{2}-\d{2}$/,  // YYYY-MM-DD
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/, // ISO datetime
        /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/, // YYYY-MM-DD HH:mm:ss
      ];

      for (const pattern of datePatterns) {
        if (pattern.test(value)) {
          return 'date';
        }
      }

      // Check for URL pattern
      if (value.startsWith('http://') || value.startsWith('https://')) {
        return 'url';
      }

      // Check for email pattern
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        return 'email';
      }

      // Check for phone pattern
      if (/^[+]?[\d\s\-()]{10,}$/.test(value)) {
        return 'phone_number';
      }

      return 'rich_text';
    }

    if (Array.isArray(value)) {
      return 'multi_select';
    }

    if (typeof value === 'object') {
      return 'rich_text'; // Serialize objects as text
    }

    return 'rich_text';
  }

  /**
   * Get all property keys
   */
  public getPropertyKeys(): string[] {
    return Object.keys(this.properties);
  }

  /**
   * Check if frontmatter has properties
   */
  public hasProperties(): boolean {
    return Object.keys(this.properties).length > 0;
  }

  /**
   * Check if parsing had errors
   */
  public hasParseErrors(): boolean {
    return this.parseErrors.length > 0;
  }

  /**
   * Get parsing errors
   */
  public getParseErrors(): string[] {
    return [...this.parseErrors];
  }

  /**
   * Validate frontmatter properties
   */
  public validate(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [...this.parseErrors];

    // Check for required properties
    if (!this.hasProperties()) {
      errors.push('No frontmatter properties found');
    }

    // Validate property values
    for (const [key, value] of Object.entries(this.properties)) {
      if (key.trim() === '') {
        errors.push('Empty property key found');
        continue;
      }

      // Check for reserved Notion property names
      const reservedNames = ['id', 'created_time', 'last_edited_time', 'created_by', 'last_edited_by'];
      if (reservedNames.includes(key.toLowerCase())) {
        errors.push(`Property '${key}' uses reserved Notion property name`);
      }

      // Validate complex values
      if (typeof value === 'object' && value !== null) {
        if (Array.isArray(value)) {
          // Validate array items
          const hasInvalidItems = value.some(item =>
            typeof item !== 'string' && typeof item !== 'number'
          );
          if (hasInvalidItems) {
            errors.push(`Array property '${key}' contains non-primitive values`);
          }
        } else {
          // Objects should be serializable
          try {
            JSON.stringify(value);
          } catch (error) {
            errors.push(`Property '${key}' contains non-serializable object`);
          }
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Convert properties to database format with type inference
   */
  public toDatabaseProperties(): Record<string, any> {
    const databaseProperties: Record<string, any> = {};

    for (const [frontmatterKey, value] of Object.entries(this.properties)) {
      const databaseKey = this.propertyMappings[frontmatterKey] || frontmatterKey;
      const inferredType = this.propertyTypes[databaseKey] || this.inferPropertyType(value);

      // Convert value based on inferred type
      databaseProperties[databaseKey] = this.convertValueForNotionProperty(value, inferredType);
    }

    return databaseProperties;
  }

  /**
   * Convert value for specific Notion property type
   */
  private convertValueForNotionProperty(value: any, propertyType: string): any {
    if (value === null || value === undefined) {
      return null;
    }

    switch (propertyType) {
      case 'title':
        return {
          title: [{
            type: 'text',
            text: { content: String(value) }
          }]
        };

      case 'rich_text':
        return {
          rich_text: [{
            type: 'text',
            text: { content: String(value) }
          }]
        };

      case 'number': {
        const numValue = Number(value);
        return isNaN(numValue) ? null : { number: numValue };
      }

      case 'checkbox':
        return { checkbox: Boolean(value) };

      case 'select':
        return { select: { name: String(value) } };

      case 'multi_select': {
        const options = Array.isArray(value) ? value : [value];
        return {
          multi_select: options.map(option => ({ name: String(option) }))
        };
      }

      case 'date': {
        const dateValue = new Date(value);
        if (isNaN(dateValue.getTime())) {
          return null;
        }
        return {
          date: {
            start: dateValue.toISOString().split('T')[0]
          }
        };
      }

      case 'url':
        return { url: String(value) };

      case 'email':
        return { email: String(value) };

      case 'phone_number':
        return { phone_number: String(value) };

      default:
        return {
          rich_text: [{
            type: 'text',
            text: { content: typeof value === 'object' ? JSON.stringify(value) : String(value) }
          }]
        };
    }
  }

  /**
   * Get raw YAML content
   */
  public getRawYaml(): string {
    return this.rawYaml;
  }

  /**
   * Regenerate YAML from current properties
   */
  public toYaml(): string {
    try {
      return yaml.dump(this.properties, { skipInvalid: true }) as string;
    } catch (error) {
      return this.rawYaml;
    }
  }

  /**
   * Convert to JSON representation
   */
  public toJSON(): object {
    return {
      properties: this.properties,
      propertyMappings: this.propertyMappings,
      propertyTypes: this.propertyTypes,
      rawYaml: this.rawYaml,
      parseErrors: this.parseErrors,
      validation: this.validate(),
      hasProperties: this.hasProperties(),
    };
  }

  /**
   * Create FrontmatterProperties from markdown content
   */
  public static fromMarkdown(markdownContent: string): FrontmatterProperties {
    const frontmatterMatch = markdownContent.match(/^---\n([\s\S]*?)\n---/);

    if (!frontmatterMatch) {
      return new FrontmatterProperties();
    }

    return new FrontmatterProperties(frontmatterMatch[1]);
  }

  /**
   * Extract frontmatter YAML from markdown
   */
  public static extractYamlFromMarkdown(markdownContent: string): string | null {
    const frontmatterMatch = markdownContent.match(/^---\n([\s\S]*?)\n---/);
    return frontmatterMatch ? frontmatterMatch[1] : null;
  }

  /**
   * Remove frontmatter from markdown content
   */
  public static removeFrontmatterFromMarkdown(markdownContent: string): string {
    return markdownContent.replace(/^---\n[\s\S]*?\n---\n?/, '');
  }

  /**
   * Create with custom mapping rules
   */
  public static withMappings(
    yamlContent: string,
    mappings: PropertyMapping,
    types: PropertyTypeMapping = {}
  ): FrontmatterProperties {
    return new FrontmatterProperties(yamlContent, mappings, types);
  }
}

export default FrontmatterProperties;