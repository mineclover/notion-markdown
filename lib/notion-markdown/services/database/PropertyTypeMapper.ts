/**
 * PropertyTypeMapper Service
 *
 * Maps frontmatter values to appropriate Notion property types
 * and provides property type inference and conversion logic.
 */

import { PropertyValue, PropertyValidationResult } from '../../core/models/PropertyValue.js';
import { DatabaseSchema, DatabaseProperty } from '../../core/models/DatabaseSchema.js';

export interface TypeMappingResult {
  type: string;
  confidence: number;
  alternativeTypes: string[];
  warnings?: string[];
}

export interface PropertyConversionResult {
  success: boolean;
  propertyValue?: PropertyValue;
  error?: string;
  warnings?: string[];
}

export interface TypeInferenceOptions {
  strictMode?: boolean;
  allowAlternativeTypes?: boolean;
  includeMetadata?: boolean;
}

export class PropertyTypeMapper {
  private static readonly NOTION_PROPERTY_TYPES = [
    'title',
    'rich_text',
    'number',
    'select',
    'multi_select',
    'date',
    'people',
    'files',
    'checkbox',
    'url',
    'email',
    'phone_number',
    'formula',
    'relation',
    'rollup',
    'created_time',
    'created_by',
    'last_edited_time',
    'last_edited_by'
  ];

  /**
   * Infer the most likely Notion property type from a raw value
   */
  public static inferPropertyType(
    value: any,
    propertyName: string = '',
    options: TypeInferenceOptions = {}
  ): TypeMappingResult {
    const { strictMode = false, allowAlternativeTypes = true } = options;

    if (value === null || value === undefined) {
      return {
        type: 'rich_text',
        confidence: 0.3,
        alternativeTypes: ['title', 'select', 'date', 'number'],
        warnings: ['Cannot infer type from null/undefined value']
      };
    }

    // Type inference based on value characteristics
    const result = this.performTypeInference(value, propertyName, strictMode);

    if (allowAlternativeTypes) {
      result.alternativeTypes = this.getAlternativeTypes(result.type, value);
    }

    return result;
  }

  /**
   * Map raw frontmatter value to Notion property using schema
   */
  public static mapToNotionProperty(
    rawValue: any,
    propertyName: string,
    databaseSchema: DatabaseSchema
  ): PropertyConversionResult {
    try {
      const property = databaseSchema.getProperty(propertyName);

      if (!property) {
        return {
          success: false,
          error: `Property '${propertyName}' not found in database schema`,
          warnings: [`Available properties: ${databaseSchema.getProperties().map(p => p.name).join(', ')}`]
        };
      }

      // Convert raw value to PropertyValue using schema type
      const propertyValue = PropertyValue.fromRawValue(rawValue, property.type);

      // Validate against schema
      const validation = propertyValue.validate(property);

      return {
        success: validation.isValid,
        propertyValue,
        error: validation.errors.length > 0 ? validation.errors.join('; ') : undefined,
        warnings: validation.warnings
      };

    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown conversion error'
      };
    }
  }

  /**
   * Map multiple properties from frontmatter object
   */
  public static mapPropertiesFromFrontmatter(
    frontmatter: Record<string, any>,
    databaseSchema: DatabaseSchema,
    propertyMappings?: Record<string, string>
  ): Record<string, PropertyConversionResult> {
    const results: Record<string, PropertyConversionResult> = {};

    // First, create automatic mappings for title-like properties
    const autoMappings = this.createAutoPropertyMappings(frontmatter, databaseSchema);
    const effectiveMappings = { ...autoMappings, ...propertyMappings };

    for (const [frontmatterKey, value] of Object.entries(frontmatter)) {
      // Apply property mapping if provided
      const schemaPropertyName = effectiveMappings[frontmatterKey] || frontmatterKey;

      results[frontmatterKey] = this.mapToNotionProperty(
        value,
        schemaPropertyName,
        databaseSchema
      );
    }

    return results;
  }

  /**
   * Create automatic property mappings for common patterns
   */
  private static createAutoPropertyMappings(
    frontmatter: Record<string, any>,
    databaseSchema: DatabaseSchema
  ): Record<string, string> {
    const autoMappings: Record<string, string> = {};
    const schemaProperties = databaseSchema.getProperties();
    const titleProperty = schemaProperties.find(prop => prop.type === 'title');

    if (!titleProperty) {
      return autoMappings;
    }

    // Look for frontmatter keys that should map to the title property
    for (const frontmatterKey of Object.keys(frontmatter)) {
      if (this.isTitleLikeProperty(frontmatterKey)) {
        // Map this frontmatter key to the actual title property name in the schema
        autoMappings[frontmatterKey] = titleProperty.name;
      }
    }

    return autoMappings;
  }

  /**
   * Check if a property name indicates it should be mapped to title
   */
  private static isTitleLikeProperty(propertyName: string): boolean {
    const name = propertyName.toLowerCase();

    // English patterns
    if (name === 'title' || name === 'name' || name.includes('title') || name.includes('name')) {
      return true;
    }

    // Korean patterns
    if (name === '이름' || name === '제목' || name === '타이틀') {
      return true;
    }

    // Chinese patterns (traditional and simplified)
    if (name === '標題' || name === '标题' || name === '名稱' || name === '名称') {
      return true;
    }

    // Japanese patterns
    if (name === 'タイトル' || name === '名前' || name === '題名') {
      return true;
    }

    return false;
  }

  /**
   * Validate property mappings against schema
   */
  public static validatePropertyMappings(
    frontmatter: Record<string, any>,
    databaseSchema: DatabaseSchema,
    propertyMappings?: Record<string, string>
  ): PropertyValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    const schemaProperties = databaseSchema.getProperties();
    const schemaPropertyNames = schemaProperties.map(p => p.name);

    // Check for missing required properties
    const titleProperty = schemaProperties.find(p => p.type === 'title');
    if (titleProperty && !frontmatter[titleProperty.name]) {
      const mappedKey = propertyMappings
        ? Object.keys(propertyMappings).find(k => propertyMappings[k] === titleProperty.name)
        : null;

      if (!mappedKey || !frontmatter[mappedKey]) {
        errors.push(`Title property '${titleProperty.name}' is required but not provided in frontmatter`);
      }
    }

    // Check property mappings
    if (propertyMappings) {
      for (const [frontmatterKey, schemaProperty] of Object.entries(propertyMappings)) {
        if (!Object.prototype.hasOwnProperty.call(frontmatter, frontmatterKey)) {
          warnings.push(`Mapped property '${frontmatterKey}' not found in frontmatter`);
        }

        if (!schemaPropertyNames.includes(schemaProperty)) {
          errors.push(`Mapped target property '${schemaProperty}' not found in database schema`);
        }
      }
    }

    // Check for unmapped properties
    for (const frontmatterKey of Object.keys(frontmatter)) {
      const targetProperty = propertyMappings?.[frontmatterKey] || frontmatterKey;

      if (!schemaPropertyNames.includes(targetProperty)) {
        warnings.push(`Frontmatter property '${frontmatterKey}' does not match any database property`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Get suggested property mappings based on name similarity
   */
  public static suggestPropertyMappings(
    frontmatterKeys: string[],
    databaseSchema: DatabaseSchema
  ): Record<string, string[]> {
    const suggestions: Record<string, string[]> = {};
    const schemaProperties = databaseSchema.getProperties();

    for (const frontmatterKey of frontmatterKeys) {
      const matches = schemaProperties
        .map(prop => ({
          name: prop.name,
          similarity: this.calculateStringSimilarity(
            frontmatterKey.toLowerCase(),
            prop.name.toLowerCase()
          )
        }))
        .filter(match => match.similarity > 0.3)
        .sort((a, b) => b.similarity - a.similarity)
        .map(match => match.name);

      if (matches.length > 0) {
        suggestions[frontmatterKey] = matches.slice(0, 3); // Top 3 suggestions
      }
    }

    return suggestions;
  }

  /**
   * Get property conversion statistics
   */
  public static getConversionStatistics(
    conversionResults: Record<string, PropertyConversionResult>
  ): {
    total: number;
    successful: number;
    failed: number;
    warnings: number;
    successRate: number;
  } {
    const total = Object.keys(conversionResults).length;
    const successful = Object.values(conversionResults).filter(r => r.success).length;
    const failed = total - successful;
    const warnings = Object.values(conversionResults).filter(r => r.warnings && r.warnings.length > 0).length;

    return {
      total,
      successful,
      failed,
      warnings,
      successRate: total > 0 ? successful / total : 0
    };
  }

  /**
   * Core type inference logic
   */
  private static performTypeInference(
    value: any,
    propertyName: string,
    strictMode: boolean
  ): TypeMappingResult {
    // Property name-based hints
    const nameHints = this.getNameBasedHints(propertyName);

    // Type inference by value
    if (typeof value === 'boolean') {
      return {
        type: 'checkbox',
        confidence: 0.9,
        alternativeTypes: []
      };
    }

    if (typeof value === 'number') {
      return {
        type: 'number',
        confidence: 0.9,
        alternativeTypes: []
      };
    }

    if (Array.isArray(value)) {
      return {
        type: 'multi_select',
        confidence: 0.8,
        alternativeTypes: ['files', 'relation']
      };
    }

    if (typeof value === 'string') {
      // Date detection
      if (this.looksLikeDate(value)) {
        return {
          type: 'date',
          confidence: 0.8,
          alternativeTypes: ['rich_text']
        };
      }

      // URL detection
      if (this.looksLikeUrl(value)) {
        return {
          type: 'url',
          confidence: 0.7,
          alternativeTypes: ['rich_text']
        };
      }

      // Email detection
      if (this.looksLikeEmail(value)) {
        return {
          type: 'email',
          confidence: 0.8,
          alternativeTypes: ['rich_text']
        };
      }

      // Phone number detection
      if (this.looksLikePhoneNumber(value)) {
        return {
          type: 'phone_number',
          confidence: 0.6,
          alternativeTypes: ['rich_text']
        };
      }

      // Title vs rich_text based on name and length
      if (nameHints.includes('title') || propertyName.toLowerCase().includes('title')) {
        return {
          type: 'title',
          confidence: 0.7,
          alternativeTypes: ['rich_text']
        };
      }

      // Short strings might be select options
      if (value.length < 50 && !value.includes('\n')) {
        return {
          type: 'select',
          confidence: 0.5,
          alternativeTypes: ['rich_text', 'title']
        };
      }

      return {
        type: 'rich_text',
        confidence: 0.6,
        alternativeTypes: ['select', 'title']
      };
    }

    // Default fallback
    return {
      type: 'rich_text',
      confidence: 0.3,
      alternativeTypes: ['select', 'title'],
      warnings: [`Could not infer type for value: ${typeof value}`]
    };
  }

  /**
   * Get property name-based type hints
   */
  private static getNameBasedHints(propertyName: string): string[] {
    const name = propertyName.toLowerCase();
    const hints: string[] = [];

    // English title/name words
    if (name.includes('title') || name.includes('name')) {
      hints.push('title');
    }

    // Korean title/name words
    if (name.includes('이름') || name.includes('제목') || name.includes('타이틀')) {
      hints.push('title');
    }
    if (name.includes('date') || name.includes('time') || name.includes('due') || name.includes('created') || name.includes('updated')) {
      hints.push('date');
    }
    if (name.includes('url') || name.includes('link')) {
      hints.push('url');
    }
    if (name.includes('email') || name.includes('mail')) {
      hints.push('email');
    }
    if (name.includes('phone') || name.includes('mobile')) {
      hints.push('phone_number');
    }
    if (name.includes('status') || name.includes('type') || name.includes('category')) {
      hints.push('select');
    }
    if (name.includes('tags') || name.includes('labels')) {
      hints.push('multi_select');
    }
    if (name.includes('done') || name.includes('completed') || name.includes('active')) {
      hints.push('checkbox');
    }
    if (name.includes('count') || name.includes('number') || name.includes('amount') || name.includes('price')) {
      hints.push('number');
    }

    return hints;
  }

  /**
   * Get alternative types for a given primary type
   */
  private static getAlternativeTypes(primaryType: string, value: any): string[] {
    const alternatives: Record<string, string[]> = {
      'title': ['rich_text', 'select'],
      'rich_text': ['title', 'select'],
      'select': ['rich_text', 'title', 'multi_select'],
      'multi_select': ['select', 'rich_text'],
      'date': ['rich_text'],
      'url': ['rich_text'],
      'email': ['rich_text'],
      'phone_number': ['rich_text'],
      'number': ['rich_text'],
      'checkbox': ['select']
    };

    return alternatives[primaryType] || [];
  }

  /**
   * Check if string looks like a date
   */
  private static looksLikeDate(value: string): boolean {
    if (value.length < 8) return false;

    const date = new Date(value);
    return !isNaN(date.getTime()) && (
      value.includes('-') ||
      value.includes('/') ||
      value.includes('T') ||
      value.match(/^\d{4}-\d{2}-\d{2}$/) !== null
    );
  }

  /**
   * Check if string looks like a URL
   */
  private static looksLikeUrl(value: string): boolean {
    try {
      new URL(value);
      return true;
    } catch {
      return value.startsWith('http://') || value.startsWith('https://') || value.startsWith('www.');
    }
  }

  /**
   * Check if string looks like an email
   */
  private static looksLikeEmail(value: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(value);
  }

  /**
   * Check if string looks like a phone number
   */
  private static looksLikePhoneNumber(value: string): boolean {
    const phoneRegex = /^[+]?[\d\s\-()]{10,}$/;
    return phoneRegex.test(value) && value.replace(/\D/g, '').length >= 10;
  }

  /**
   * Calculate string similarity using Levenshtein distance
   */
  private static calculateStringSimilarity(str1: string, str2: string): number {
    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i++) {
      matrix[0][i] = i;
    }

    for (let j = 0; j <= str2.length; j++) {
      matrix[j][0] = j;
    }

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,
          matrix[j - 1][i] + 1,
          matrix[j - 1][i - 1] + indicator
        );
      }
    }

    const maxLength = Math.max(str1.length, str2.length);
    return maxLength === 0 ? 1 : 1 - matrix[str2.length][str1.length] / maxLength;
  }

  /**
   * Get supported Notion property types
   */
  public static getSupportedPropertyTypes(): string[] {
    return [...this.NOTION_PROPERTY_TYPES];
  }

  /**
   * Check if property type is read-only
   */
  public static isReadOnlyType(type: string): boolean {
    const readOnlyTypes = [
      'created_time',
      'created_by',
      'last_edited_time',
      'last_edited_by',
      'formula',
      'rollup'
    ];
    return readOnlyTypes.includes(type);
  }

  /**
   * Get property type description for documentation
   */
  public static getPropertyTypeDescription(type: string): string {
    const descriptions: Record<string, string> = {
      'title': 'Main title of the page (required for all pages)',
      'rich_text': 'Multi-line text with formatting support',
      'number': 'Numeric values with optional formatting',
      'select': 'Single choice from predefined options',
      'multi_select': 'Multiple choices from predefined options',
      'date': 'Date with optional time and end date',
      'people': 'References to Notion users',
      'files': 'File attachments and media',
      'checkbox': 'Boolean true/false values',
      'url': 'Web links and URLs',
      'email': 'Email addresses',
      'phone_number': 'Phone numbers',
      'formula': 'Calculated values (read-only)',
      'relation': 'Links to pages in other databases',
      'rollup': 'Aggregated values from relations (read-only)',
      'created_time': 'Page creation timestamp (read-only)',
      'created_by': 'Page creator (read-only)',
      'last_edited_time': 'Last edit timestamp (read-only)',
      'last_edited_by': 'Last editor (read-only)'
    };

    return descriptions[type] || 'Unknown property type';
  }
}

export default PropertyTypeMapper;