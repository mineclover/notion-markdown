/**
 * DatabasePage Model
 *
 * Extends NotionPage with database-specific properties and functionality
 */

import { NotionPage, NotionPageProperties, NotionPageMetadata } from './notion-page.js';
import { FrontmatterProperties } from './FrontmatterProperties.js';
import { PropertyValue } from './PropertyValue.js';
import { DatabaseSchema } from './DatabaseSchema.js';

export interface DatabasePageProperties extends NotionPageProperties {
  // Database-specific properties will be dynamically typed based on schema
  [key: string]: PropertyValue | any;
}

export interface DatabasePageMetadata extends NotionPageMetadata {
  parent: {
    type: 'database_id';
    database_id: string;
  };
  databaseSchema?: DatabaseSchema;
}


export class DatabasePage extends NotionPage {
  public readonly databaseMetadata: DatabasePageMetadata;
  public readonly databaseProperties: DatabasePageProperties;
  private _frontmatterProperties: FrontmatterProperties | null = null;

  constructor(
    metadata: DatabasePageMetadata,
    properties: DatabasePageProperties = {},
    blocks: any[] = []
  ) {
    super(metadata, properties, blocks);
    this.databaseMetadata = metadata;
    this.databaseProperties = properties;
  }

  /**
   * Get the database ID this page belongs to
   */
  public getDatabaseId(): string {
    return this.databaseMetadata.parent.database_id;
  }

  /**
   * Get the database schema if available
   */
  public getDatabaseSchema(): DatabaseSchema | undefined {
    return this.databaseMetadata.databaseSchema;
  }

  /**
   * Set the database schema
   */
  public setDatabaseSchema(schema: DatabaseSchema): void {
    this.databaseMetadata.databaseSchema = schema;
  }

  /**
   * Get a property value by name
   */
  public getProperty(propertyName: string): PropertyValue | null {
    const property = this.databaseProperties[propertyName];
    if (!property) {
      return null;
    }

    return PropertyValue.fromNotionProperty(property, this.getPropertyType(propertyName));
  }

  /**
   * Set a property value
   */
  public setProperty(propertyName: string, value: PropertyValue): void {
    this.databaseProperties[propertyName] = value.toNotionProperty();
  }

  /**
   * Set property from raw value (auto-converts based on schema)
   */
  public setPropertyValue(propertyName: string, rawValue: any): void {
    const propertyType = this.getPropertyType(propertyName);
    if (!propertyType) {
      throw new Error(`Unknown property: ${propertyName}`);
    }

    const propertyValue = PropertyValue.fromRawValue(rawValue, propertyType);
    this.setProperty(propertyName, propertyValue);
  }

  /**
   * Get all property names from the schema
   */
  public getPropertyNames(): string[] {
    const schema = this.getDatabaseSchema();
    return schema ? schema.getPropertyNames() : Object.keys(this.databaseProperties);
  }

  /**
   * Get property type from schema
   */
  public getPropertyType(propertyName: string): string | null {
    const schema = this.getDatabaseSchema();
    if (!schema) {
      return null;
    }

    const property = schema.getProperty(propertyName);
    return property ? property.type : null;
  }

  /**
   * Check if property is required (title properties are always required)
   */
  public isPropertyRequired(propertyName: string): boolean {
    const propertyType = this.getPropertyType(propertyName);
    return propertyType === 'title';
  }

  /**
   * Get frontmatter properties if parsed
   */
  public getFrontmatterProperties(): FrontmatterProperties | null {
    return this._frontmatterProperties;
  }

  /**
   * Set frontmatter properties
   */
  public setFrontmatterProperties(frontmatter: FrontmatterProperties): void {
    this._frontmatterProperties = frontmatter;
  }

  /**
   * Apply frontmatter properties to database properties
   */
  public applyFrontmatterProperties(): void {
    if (!this._frontmatterProperties) {
      return;
    }

    const properties = this._frontmatterProperties.getProperties();
    const mappings = this._frontmatterProperties.getPropertyMappings();

    for (const [frontmatterKey, value] of Object.entries(properties)) {
      const databaseProperty = mappings[frontmatterKey];
      if (databaseProperty) {
        try {
          this.setPropertyValue(databaseProperty, value);
        } catch (error) {
          console.warn(`Failed to set property ${databaseProperty} from frontmatter ${frontmatterKey}:`, error);
        }
      }
    }
  }

  /**
   * Validate database page properties against schema
   */
  public validateDatabaseProperties(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    const schema = this.getDatabaseSchema();

    if (!schema) {
      errors.push('No database schema available for validation');
      return { isValid: false, errors };
    }

    // Check required properties
    for (const propSchema of schema.getProperties()) {
      const propName = propSchema.name;
      if (propSchema.type === 'title') {
        const property = this.getProperty(propName);
        if (!property || !property.getValue()) {
          errors.push(`Required title property '${propName}' is missing or empty`);
        }
      }
    }

    // Validate property types and values
    for (const [propName, value] of Object.entries(this.databaseProperties)) {
      const propSchema = schema.getProperty(propName);
      if (!propSchema) {
        errors.push(`Unknown property '${propName}' not in database schema`);
        continue;
      }

      try {
        const propertyValue = PropertyValue.fromNotionProperty(value, propSchema.type);
        const validation = propertyValue.validate(propSchema);
        if (!validation.isValid) {
          errors.push(...validation.errors.map(err => `Property '${propName}': ${err}`));
        }
      } catch (error) {
        errors.push(`Property '${propName}': Invalid value format`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Get property validation errors for a specific property
   */
  public validateProperty(propertyName: string): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    const schema = this.getDatabaseSchema();

    if (!schema) {
      errors.push('No database schema available');
      return { isValid: false, errors };
    }

    const propSchema = schema.getProperty(propertyName);
    if (!propSchema) {
      errors.push(`Property '${propertyName}' not found in schema`);
      return { isValid: false, errors };
    }

    const property = this.getProperty(propertyName);
    if (!property) {
      if (propSchema.type === 'title') {
        errors.push(`Required title property '${propertyName}' is missing`);
      }
      return { isValid: errors.length === 0, errors };
    }

    const validation = property.validate(propSchema);
    return validation;
  }

  /**
   * Create DatabasePage from NotionPage
   */
  public static fromNotionPage(
    notionPage: NotionPage,
    databaseId: string,
    schema?: DatabaseSchema
  ): DatabasePage {
    const databaseMetadata: DatabasePageMetadata = {
      ...notionPage.metadata,
      parent: {
        type: 'database_id',
        database_id: databaseId,
      },
      databaseSchema: schema,
    };

    return new DatabasePage(
      databaseMetadata,
      notionPage.properties as DatabasePageProperties,
      notionPage.getBlocks() as any[]
    );
  }

  /**
   * Create DatabasePage from Notion API response
   */
  public static fromNotionResponse(response: any, schema?: DatabaseSchema): DatabasePage {
    const notionPage = NotionPage.fromNotionResponse(response);

    if (response.parent?.database_id) {
      const databaseMetadata: DatabasePageMetadata = {
        ...notionPage.metadata,
        parent: {
          type: 'database_id',
          database_id: response.parent.database_id,
        },
        databaseSchema: schema,
      };

      return new DatabasePage(
        databaseMetadata,
        response.properties || {},
        notionPage.getBlocks() as any[]
      );
    }

    throw new Error('Response is not a database page');
  }

  /**
   * Convert to JSON with database-specific information
   */
  public toJSON(): object {
    const baseJson = super.toJSON() as any;

    return {
      ...baseJson,
      databaseId: this.getDatabaseId(),
      databaseSchema: this.getDatabaseSchema(),
      frontmatterProperties: this._frontmatterProperties?.toJSON(),
      propertyValidation: this.validateDatabaseProperties(),
    };
  }
}

export default DatabasePage;