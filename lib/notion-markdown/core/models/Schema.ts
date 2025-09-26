/**
 * Schema model for database schema synchronization and backup
 */

import { SchemaProperty, CompositeKey } from '../types/index.js';

export interface SchemaMetadata {
  version: string;
  lastModified: Date;
  propertyCount: number;
  checksum: string;
}

export class Schema {
  public readonly compositeKey: CompositeKey;
  public readonly properties: SchemaProperty[];
  public readonly metadata: SchemaMetadata;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(
    compositeKey: CompositeKey,
    properties: SchemaProperty[],
    metadata?: Partial<SchemaMetadata>
  ) {
    this.validateCompositeKey(compositeKey);
    this.validateProperties(properties);

    this.compositeKey = compositeKey;
    this.properties = properties;
    this.createdAt = new Date();
    this.updatedAt = new Date();

    this.metadata = {
      version: '1.0.0',
      lastModified: new Date(),
      propertyCount: properties.length,
      checksum: this.generateChecksum(),
      ...metadata
    };
  }

  /**
   * Generate unique identifier for this schema
   */
  public getId(): string {
    return `${this.compositeKey.schemaId}-${this.compositeKey.dataSourceId}`;
  }

  /**
   * Get property by ID
   */
  public getProperty(propertyId: string): SchemaProperty | undefined {
    return this.properties.find(prop => prop.id === propertyId);
  }

  /**
   * Get properties by type
   */
  public getPropertiesByType(type: string): SchemaProperty[] {
    return this.properties.filter(prop => prop.type === type);
  }

  /**
   * Check if schema has property
   */
  public hasProperty(propertyId: string): boolean {
    return this.properties.some(prop => prop.id === propertyId);
  }

  /**
   * Get title property (required for Notion databases)
   */
  public getTitleProperty(): SchemaProperty | undefined {
    return this.properties.find(prop => prop.type === 'title');
  }

  /**
   * Validate schema integrity
   */
  public validate(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Must have at least one title property
    const titleProperties = this.getPropertiesByType('title');
    if (titleProperties.length === 0) {
      errors.push('Schema must have at least one title property');
    } else if (titleProperties.length > 1) {
      errors.push('Schema cannot have multiple title properties');
    }

    // Validate individual properties
    this.properties.forEach((prop, index) => {
      if (!prop.id || prop.id.trim() === '') {
        errors.push(`Property at index ${index} has empty or missing ID`);
      }

      if (!prop.name || prop.name.trim() === '') {
        errors.push(`Property ${prop.id} has empty or missing name`);
      }

      if (!prop.type || prop.type.trim() === '') {
        errors.push(`Property ${prop.id} has empty or missing type`);
      }
    });

    // Check for duplicate property IDs
    const propertyIds = this.properties.map(prop => prop.id);
    const duplicateIds = propertyIds.filter((id, index) => propertyIds.indexOf(id) !== index);
    if (duplicateIds.length > 0) {
      errors.push(`Duplicate property IDs found: ${duplicateIds.join(', ')}`);
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Compare with another schema for changes
   */
  public compareWith(other: Schema): {
    identical: boolean;
    changes: {
      added: SchemaProperty[];
      removed: SchemaProperty[];
      modified: SchemaProperty[];
    };
  } {
    const added: SchemaProperty[] = [];
    const removed: SchemaProperty[] = [];
    const modified: SchemaProperty[] = [];

    // Find added properties
    other.properties.forEach(otherProp => {
      if (!this.hasProperty(otherProp.id)) {
        added.push(otherProp);
      }
    });

    // Find removed and modified properties
    this.properties.forEach(thisProp => {
      const otherProp = other.getProperty(thisProp.id);
      if (!otherProp) {
        removed.push(thisProp);
      } else if (JSON.stringify(thisProp) !== JSON.stringify(otherProp)) {
        modified.push(otherProp);
      }
    });

    return {
      identical: added.length === 0 && removed.length === 0 && modified.length === 0,
      changes: { added, removed, modified }
    };
  }

  /**
   * Create a copy of this schema with updated properties
   */
  public withProperties(properties: SchemaProperty[]): Schema {
    return new Schema(this.compositeKey, properties, {
      ...this.metadata,
      lastModified: new Date(),
      propertyCount: properties.length
    });
  }

  /**
   * Serialize schema to JSON
   */
  public toJSON(): Record<string, any> {
    return {
      compositeKey: this.compositeKey,
      properties: this.properties,
      metadata: this.metadata,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString()
    };
  }

  /**
   * Create schema from JSON
   */
  public static fromJSON(data: Record<string, any>): Schema {
    const schema = new Schema(
      data.compositeKey,
      data.properties,
      data.metadata
    );

    // Restore timestamps
    (schema as any).createdAt = new Date(data.createdAt);
    (schema as any).updatedAt = new Date(data.updatedAt);

    return schema;
  }

  private validateCompositeKey(compositeKey: CompositeKey): void {
    if (!compositeKey.schemaId || compositeKey.schemaId.trim() === '') {
      throw new Error('Invalid composite key: schemaId cannot be empty');
    }

    if (!compositeKey.dataSourceId || compositeKey.dataSourceId.trim() === '') {
      throw new Error('Invalid composite key: dataSourceId cannot be empty');
    }
  }

  private validateProperties(properties: SchemaProperty[]): void {
    if (!Array.isArray(properties)) {
      throw new Error('Properties must be an array');
    }

    if (properties.length === 0) {
      throw new Error('Schema must have at least one property');
    }
  }

  private generateChecksum(): string {
    const data = JSON.stringify({
      compositeKey: this.compositeKey,
      properties: this.properties.map(p => ({ id: p.id, name: p.name, type: p.type }))
    });

    // Simple checksum implementation (in production, use crypto.createHash)
    let hash = 0;
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    return Math.abs(hash).toString(16).padStart(8, '0');
  }
}

export default Schema;