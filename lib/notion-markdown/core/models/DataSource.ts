/**
 * DataSource model for representing Notion database data sources/views
 */

import { CompositeKey } from '../types/index.js';

export interface DataSourceConfiguration {
  viewType: 'table' | 'board' | 'timeline' | 'calendar' | 'gallery' | 'list';
  visibleProperties: string[];
  filterConfiguration?: Record<string, any>;
  sortConfiguration?: Array<{
    property: string;
    direction: 'ascending' | 'descending';
  }>;
  groupBy?: string;
}

export interface DataSourceMetadata {
  title: string;
  description?: string;
  createdBy: string;
  createdTime: Date;
  lastEditedBy: string;
  lastEditedTime: Date;
  url?: string;
  isArchived: boolean;
  parentDatabaseId: string;
}

export class DataSource {
  public readonly id: string;
  public readonly schemaId: string;
  public readonly metadata: DataSourceMetadata;
  public readonly configuration: DataSourceConfiguration;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(
    schemaId: string,
    dataSourceId: string,
    metadata: DataSourceMetadata,
    configuration: DataSourceConfiguration
  ) {
    this.validateInputs(schemaId, dataSourceId, metadata, configuration);

    this.id = dataSourceId;
    this.schemaId = schemaId;
    this.metadata = metadata;
    this.configuration = configuration;
    this.createdAt = new Date();
    this.updatedAt = new Date();
  }

  /**
   * Get composite key for this data source
   */
  public getCompositeKey(): CompositeKey {
    return {
      schemaId: this.schemaId,
      dataSourceId: this.id
    };
  }

  /**
   * Get unique identifier combining schema and data source
   */
  public getFullId(): string {
    return `${this.schemaId}-${this.id}`;
  }

  /**
   * Check if this data source is active (not archived)
   */
  public isActive(): boolean {
    return !this.metadata.isArchived;
  }

  /**
   * Get visible property IDs for this data source
   */
  public getVisibleProperties(): string[] {
    return [...this.configuration.visibleProperties];
  }

  /**
   * Check if a property is visible in this data source
   */
  public isPropertyVisible(propertyId: string): boolean {
    return this.configuration.visibleProperties.includes(propertyId);
  }

  /**
   * Get view type of this data source
   */
  public getViewType(): string {
    return this.configuration.viewType;
  }

  /**
   * Check if this data source has filters applied
   */
  public hasFilters(): boolean {
    return !!(this.configuration.filterConfiguration &&
             Object.keys(this.configuration.filterConfiguration).length > 0);
  }

  /**
   * Check if this data source has sorting configured
   */
  public hasSorting(): boolean {
    return !!(this.configuration.sortConfiguration &&
             this.configuration.sortConfiguration.length > 0);
  }

  /**
   * Check if this data source has grouping configured
   */
  public hasGrouping(): boolean {
    return !!this.configuration.groupBy;
  }

  /**
   * Update visible properties
   */
  public withVisibleProperties(propertyIds: string[]): DataSource {
    const newConfiguration = {
      ...this.configuration,
      visibleProperties: [...propertyIds]
    };

    return new DataSource(
      this.schemaId,
      this.id,
      this.metadata,
      newConfiguration
    );
  }

  /**
   * Update view configuration
   */
  public withConfiguration(configuration: Partial<DataSourceConfiguration>): DataSource {
    const newConfiguration = {
      ...this.configuration,
      ...configuration
    };

    return new DataSource(
      this.schemaId,
      this.id,
      this.metadata,
      newConfiguration
    );
  }

  /**
   * Compare with another data source for differences
   */
  public compareWith(other: DataSource): {
    identical: boolean;
    differences: {
      metadata: boolean;
      visibleProperties: boolean;
      viewType: boolean;
      filters: boolean;
      sorting: boolean;
      grouping: boolean;
    };
  } {
    const differences = {
      metadata: JSON.stringify(this.metadata) !== JSON.stringify(other.metadata),
      visibleProperties: JSON.stringify(this.configuration.visibleProperties.sort()) !==
                        JSON.stringify(other.configuration.visibleProperties.sort()),
      viewType: this.configuration.viewType !== other.configuration.viewType,
      filters: JSON.stringify(this.configuration.filterConfiguration) !==
               JSON.stringify(other.configuration.filterConfiguration),
      sorting: JSON.stringify(this.configuration.sortConfiguration) !==
               JSON.stringify(other.configuration.sortConfiguration),
      grouping: this.configuration.groupBy !== other.configuration.groupBy
    };

    const identical = !Object.values(differences).some(diff => diff);

    return { identical, differences };
  }

  /**
   * Validate data source configuration
   */
  public validate(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Validate view type
    const validViewTypes = ['table', 'board', 'timeline', 'calendar', 'gallery', 'list'];
    if (!validViewTypes.includes(this.configuration.viewType)) {
      errors.push(`Invalid view type: ${this.configuration.viewType}`);
    }

    // Validate visible properties
    if (!Array.isArray(this.configuration.visibleProperties)) {
      errors.push('Visible properties must be an array');
    } else if (this.configuration.visibleProperties.length === 0) {
      errors.push('Data source must have at least one visible property');
    }

    // Validate sorting configuration
    if (this.configuration.sortConfiguration) {
      this.configuration.sortConfiguration.forEach((sort, index) => {
        if (!sort.property || sort.property.trim() === '') {
          errors.push(`Sort configuration at index ${index} has empty property`);
        }
        if (!['ascending', 'descending'].includes(sort.direction)) {
          errors.push(`Sort configuration at index ${index} has invalid direction`);
        }
      });
    }

    // Validate metadata
    if (!this.metadata.title || this.metadata.title.trim() === '') {
      errors.push('Data source title cannot be empty');
    }

    if (!this.metadata.parentDatabaseId || this.metadata.parentDatabaseId.trim() === '') {
      errors.push('Parent database ID cannot be empty');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Serialize data source to JSON
   */
  public toJSON(): Record<string, any> {
    return {
      id: this.id,
      schemaId: this.schemaId,
      metadata: {
        ...this.metadata,
        createdTime: this.metadata.createdTime.toISOString(),
        lastEditedTime: this.metadata.lastEditedTime.toISOString()
      },
      configuration: this.configuration,
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString()
    };
  }

  /**
   * Create data source from JSON
   */
  public static fromJSON(data: Record<string, any>): DataSource {
    const metadata = {
      ...data.metadata,
      createdTime: new Date(data.metadata.createdTime),
      lastEditedTime: new Date(data.metadata.lastEditedTime)
    };

    const dataSource = new DataSource(
      data.schemaId,
      data.id,
      metadata,
      data.configuration
    );

    // Restore timestamps
    (dataSource as any).createdAt = new Date(data.createdAt);
    (dataSource as any).updatedAt = new Date(data.updatedAt);

    return dataSource;
  }

  private validateInputs(
    schemaId: string,
    dataSourceId: string,
    metadata: DataSourceMetadata,
    configuration: DataSourceConfiguration
  ): void {
    if (!schemaId || schemaId.trim() === '') {
      throw new Error('Schema ID cannot be empty');
    }

    if (!dataSourceId || dataSourceId.trim() === '') {
      throw new Error('Data source ID cannot be empty');
    }

    if (!metadata) {
      throw new Error('Metadata is required');
    }

    if (!configuration) {
      throw new Error('Configuration is required');
    }

    if (!Array.isArray(configuration.visibleProperties)) {
      throw new Error('Visible properties must be an array');
    }
  }
}

export default DataSource;