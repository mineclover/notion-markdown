import { Logger } from '../../core/utils/logger.js';
import { PropertyMapping, DependencyCategoryEnum } from '../../core/types/index.js';

export interface NotionProperty {
  id: string;
  name: string;
  type: string;
  [key: string]: any;
}

export interface PropertyMappingRequest {
  properties: NotionProperty[];
  includeSystemProperties?: boolean;
  analyzeDependencies?: boolean;
  options?: Record<string, any>;
}

export interface PropertyMappingResult {
  success: boolean;
  mappings: PropertyMapping[];
  dependencyGraph?: PropertyDependency[];
  categories: CategoryStats;
  warnings?: string[];
  error?: string;
}

export interface PropertyDependency {
  propertyId: string;
  dependsOn: string[];
  category: DependencyCategoryEnum;
  criticalityScore: number; // 0-100
}

export interface CategoryStats {
  [DependencyCategoryEnum.STRUCTURAL]: number;
  [DependencyCategoryEnum.FUNCTIONAL]: number;
  [DependencyCategoryEnum.COSMETIC]: number;
  [DependencyCategoryEnum.COMPUTED]: number;
  total: number;
}

export interface PropertyValidationRule {
  propertyType: string;
  required: boolean;
  validations: Array<{
    field: string;
    rule: string;
    message: string;
  }>;
}

export class PropertyMapper {
  private logger: Logger;
  private validationRules: Map<string, PropertyValidationRule>;

  constructor(logger?: Logger) {
    this.logger = logger || Logger.getInstance();
    this.validationRules = new Map();
    this.initializeValidationRules();
  }

  /**
   * Map properties with direct Notion API property handling
   * T039: PropertyMapper.mapProperties method implementation
   */
  public async mapProperties(request: PropertyMappingRequest): Promise<PropertyMappingResult> {
    this.logger.info('Starting property mapping', {
      propertyCount: request.properties.length,
      includeSystemProperties: request.includeSystemProperties,
      analyzeDependencies: request.analyzeDependencies
    });

    try {
      const mappings: PropertyMapping[] = [];
      const warnings: string[] = [];
      const categories: CategoryStats = {
        [DependencyCategoryEnum.STRUCTURAL]: 0,
        [DependencyCategoryEnum.FUNCTIONAL]: 0,
        [DependencyCategoryEnum.COSMETIC]: 0,
        [DependencyCategoryEnum.COMPUTED]: 0,
        total: 0
      };

      // Process each property
      for (const property of request.properties) {
        // Skip system properties if not requested
        if (!request.includeSystemProperties && this.isSystemProperty(property)) {
          continue;
        }

        try {
          const mapping = await this.mapSingleProperty(property);
          mappings.push(mapping);

          // Update category stats
          categories[mapping.dependencyCategory]++;
          categories.total++;

        } catch (error) {
          const warningMsg = `Failed to map property ${property.name} (${property.id}): ${error instanceof Error ? error.message : 'Unknown error'}`;
          warnings.push(warningMsg);

          this.logger.warn('Property mapping failed for individual property', {
            error: (error as Error).message,
            propertyId: property.id,
            propertyName: property.name,
            propertyType: property.type
          });
        }
      }

      // Analyze dependencies if requested
      let dependencyGraph: PropertyDependency[] | undefined;
      if (request.analyzeDependencies) {
        const depResult = await this.analyzeDependencies(mappings);
        dependencyGraph = depResult.success ? depResult.data : [];
      }

      const result: PropertyMappingResult = {
        success: true,
        mappings,
        dependencyGraph,
        categories,
        warnings: warnings.length > 0 ? warnings : undefined
      };

      this.logger.info('Property mapping completed successfully', {
        totalMappings: mappings.length,
        categoryCounts: categories,
        warningCount: warnings.length,
        hasDependencyGraph: !!dependencyGraph
      });

      return result;

    } catch (error) {
      this.logger.error('Property mapping failed completely', error as Error);

      return {
        success: false,
        mappings: [],
        categories: {
          [DependencyCategoryEnum.STRUCTURAL]: 0,
          [DependencyCategoryEnum.FUNCTIONAL]: 0,
          [DependencyCategoryEnum.COSMETIC]: 0,
          [DependencyCategoryEnum.COMPUTED]: 0,
          total: 0
        },
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Map single property with direct Notion API property handling
   * T040: PropertyMapper direct Notion API property handling
   */
  private async mapSingleProperty(property: NotionProperty): Promise<PropertyMapping> {
    this.logger.debug('Mapping single property', {
      propertyId: property.id,
      propertyName: property.name,
      propertyType: property.type
    });

    // Extract Notion API configuration based on property type
    const notionConfig = this.extractNotionApiConfig(property);

    // Determine dependency category
    const dependencyCategory = this.categorizeDependency(property);

    // Calculate criticality score
    const criticalityResult = this.calculateCriticalityScore(property, []);
    const criticalityScore = criticalityResult.data.score;

    // Validate property configuration
    const validation = this.validatePropertyConfig(property);

    const mapping: PropertyMapping = {
      propertyId: property.id,
      propertyName: property.name,
      propertyType: property.type,
      notionConfig: notionConfig,
      notionApiConfig: notionConfig,
      dependsOn: [],
      dependencies: [],
      dependencyCategory,
      criticalityScore,
      validationRules: validation.rules,
      isSystemProperty: this.isSystemProperty(property),
      lastValidated: new Date(),
      metadata: {
        configurationHash: this.calculateConfigHash(notionConfig),
        extractedAt: new Date(),
        sourceVersion: '1.0'
      }
    };

    this.logger.debug('Single property mapped successfully', {
      propertyId: property.id,
      dependencyCategory,
      criticalityScore
    });

    return mapping;
  }

  /**
   * Extract Notion API configuration from property
   */
  private extractNotionApiConfig(property: NotionProperty): Record<string, any> {
    const config: Record<string, any> = {
      id: property.id,
      name: property.name,
      type: property.type
    };

    // Extract type-specific configuration
    switch (property.type) {
      case 'title':
        // Title properties have minimal configuration
        config.title = {};
        break;

      case 'rich_text':
        // Rich text properties
        config.rich_text = {};
        break;

      case 'number':
        // Number properties may have format
        config.number = {
          format: property.number?.format || 'number'
        };
        break;

      case 'select':
        // Select properties have options
        config.select = {
          options: property.select?.options || []
        };
        break;

      case 'multi_select':
        // Multi-select properties have options
        config.multi_select = {
          options: property.multi_select?.options || []
        };
        break;

      case 'date':
        // Date properties
        config.date = {};
        break;

      case 'people':
        // People properties
        config.people = {};
        break;

      case 'files':
        // File properties
        config.files = {};
        break;

      case 'checkbox':
        // Checkbox properties
        config.checkbox = {};
        break;

      case 'url':
        // URL properties
        config.url = {};
        break;

      case 'email':
        // Email properties
        config.email = {};
        break;

      case 'phone_number':
        // Phone number properties
        config.phone_number = {};
        break;

      case 'formula':
        // Formula properties have expression
        config.formula = {
          expression: property.formula?.expression || ''
        };
        break;

      case 'relation':
        // Relation properties have database reference
        config.relation = {
          database_id: property.relation?.database_id,
          type: property.relation?.type || 'single_property'
        };
        break;

      case 'rollup':
        // Rollup properties have relation and property references
        config.rollup = {
          relation_property_id: property.rollup?.relation_property_id,
          rollup_property_id: property.rollup?.rollup_property_id,
          relation_property_name: property.rollup?.relation_property_name,
          rollup_property_name: property.rollup?.rollup_property_name,
          function: property.rollup?.function || 'count'
        };
        break;

      case 'created_time':
      case 'created_by':
      case 'last_edited_time':
      case 'last_edited_by':
        // System properties
        config[property.type] = {};
        break;

      default:
        // Unknown property type - store as-is
        this.logger.warn('Unknown property type encountered', {
          propertyType: property.type,
          propertyId: property.id
        });
        config[property.type] = property[property.type] || {};
    }

    return config;
  }

  /**
   * Categorize property dependency
   * T041: PropertyMapper dependency categorization logic
   */
  private categorizeDependency(property: NotionProperty): DependencyCategoryEnum {
    // System properties are structural
    if (this.isSystemProperty(property)) {
      return DependencyCategoryEnum.STRUCTURAL;
    }

    // Title properties are always structural
    if (property.type === 'title') {
      return DependencyCategoryEnum.STRUCTURAL;
    }

    // Computed properties (formula, rollup) are computed category
    if (property.type === 'formula' || property.type === 'rollup') {
      return DependencyCategoryEnum.COMPUTED;
    }

    // Relation properties are functional (they define relationships)
    if (property.type === 'relation') {
      return DependencyCategoryEnum.FUNCTIONAL;
    }

    // Properties that affect data structure
    if (['select', 'multi_select', 'people', 'date'].includes(property.type)) {
      return DependencyCategoryEnum.FUNCTIONAL;
    }

    // Properties that are primarily cosmetic
    if (['rich_text', 'url', 'email', 'phone_number', 'files'].includes(property.type)) {
      return DependencyCategoryEnum.COSMETIC;
    }

    // Default to functional for other types
    return DependencyCategoryEnum.FUNCTIONAL;
  }

  /**
   * Calculate criticality score for property
   */
  public calculateCriticalityScore(
    property: NotionProperty,
    dependencies: any[]
  ): { success: boolean; data: { score: number; factors: string[] } } {
    let baseScore = 0;
    const factors: string[] = [];

    // Base score by property type
    if (property.type === 'title') {
      baseScore = 100;
      factors.push('Title property (required)');
    } else if (property.type === 'relation') {
      baseScore = 80;
      factors.push('Relation property (data integrity)');
    } else if (property.type === 'formula' || property.type === 'rollup') {
      baseScore = 60;
      factors.push('Computed property');
    } else if (['created_time', 'last_edited_time', 'created_by', 'last_edited_by'].includes(property.type)) {
      baseScore = 60;
      factors.push('System property');
    } else {
      baseScore = 50;
      factors.push('Standard property');
    }

    // Boost score based on dependencies
    if (dependencies && dependencies.length > 0) {
      const dependencyBoost = Math.min(dependencies.length * 5, 20);
      baseScore += dependencyBoost;
      factors.push(`Referenced by ${dependencies.length} other properties`);
    }

    const finalScore = Math.max(0, Math.min(100, baseScore));

    return {
      success: true,
      data: {
        score: finalScore,
        factors
      }
    };
  }

  /**
   * Check if property is a system property
   */
  private isSystemProperty(property: NotionProperty): boolean {
    const systemTypes = [
      'created_time',
      'created_by',
      'last_edited_time',
      'last_edited_by'
    ];

    return systemTypes.includes(property.type);
  }

  /**
   * Analyze dependencies between properties
   */
  public async analyzeDependencies(mappings: PropertyMapping[]): Promise<{ success: boolean; data: PropertyDependency[] }> {
    this.logger.debug('Analyzing property dependencies', {
      propertyCount: mappings.length
    });

    const dependencies: PropertyDependency[] = [];

    for (const mapping of mappings) {
      const deps: string[] = [];

      // Analyze based on property type
      if (mapping.propertyType === 'formula') {
        // Formula properties may reference other properties
        const expression = mapping.notionApiConfig.formula?.expression;
        if (expression) {
          // Extract property references from formula (simplified)
          const propertyRefs = this.extractPropertyReferencesFromFormula(expression, mappings);
          deps.push(...propertyRefs);
        }
      } else if (mapping.propertyType === 'rollup') {
        // Rollup properties depend on relation and rollup properties
        const rollupConfig = mapping.notionApiConfig.rollup;
        if (rollupConfig) {
          // Handle both ID and name-based references
          const relationId = rollupConfig.relation_property_id;
          const rollupId = rollupConfig.rollup_property_id;
          const relationName = rollupConfig.relation_property_name;
          const rollupName = rollupConfig.rollup_property_name;

          if (relationId) {
            deps.push(relationId);
          } else if (relationName) {
            // Find property by name
            const referencedProperty = mappings.find(m => m.propertyName === relationName);
            if (referencedProperty) {
              deps.push(referencedProperty.propertyId);
            }
          }

          if (rollupId) {
            deps.push(rollupId);
          } else if (rollupName) {
            // Find property by name
            const referencedProperty = mappings.find(m => m.propertyName === rollupName);
            if (referencedProperty) {
              deps.push(referencedProperty.propertyId);
            }
          }
        }
      }

      if (deps.length > 0 || mapping.dependencyCategory === DependencyCategoryEnum.STRUCTURAL) {
        // Update the mapping with dependencies
        mapping.dependsOn = deps;
        mapping.dependencies = deps.map(depId => ({
          targetProperty: depId,
          category: mapping.dependencyCategory,
          criticality: 1.0
        }));

        dependencies.push({
          propertyId: mapping.propertyId,
          dependsOn: deps,
          category: mapping.dependencyCategory,
          criticalityScore: mapping.criticalityScore
        });
      }
    }

    this.logger.debug('Dependency analysis completed', {
      dependencyCount: dependencies.length
    });

    return {
      success: true,
      data: dependencies
    };
  }

  /**
   * Extract property references from formula expression
   */
  private extractPropertyReferencesFromFormula(expression: string, mappings: PropertyMapping[]): string[] {
    const references: string[] = [];

    // Simple regex to find property references (prop("Property Name"))
    const propertyRegex = /prop\(["']([^"']+)["']\)/g;
    let match;

    while ((match = propertyRegex.exec(expression)) !== null) {
      const propertyName = match[1];

      // Find property by name
      const referencedProperty = mappings.find(m => m.propertyName === propertyName);
      if (referencedProperty) {
        references.push(referencedProperty.propertyId);
      }
    }

    return references;
  }

  /**
   * Validate property configuration
   */
  private validatePropertyConfig(property: NotionProperty): { valid: boolean; rules: string[] } {
    const rules: string[] = [];
    const validationRule = this.validationRules.get(property.type);

    if (!validationRule) {
      rules.push('Unknown property type - using default validation');
      return { valid: false, rules };
    }

    // Apply validation rules
    for (const validation of validationRule.validations) {
      const fieldValue = property[validation.field];

      switch (validation.rule) {
        case 'required':
          if (!fieldValue) {
            rules.push(validation.message);
          }
          break;
        case 'non_empty':
          if (fieldValue && Array.isArray(fieldValue) && fieldValue.length === 0) {
            rules.push(validation.message);
          }
          break;
        case 'valid_format':
          // Format-specific validation would go here
          break;
      }
    }

    return { valid: rules.length === 0, rules };
  }

  /**
   * Calculate configuration hash
   */
  private calculateConfigHash(config: Record<string, any>): string {
    const configStr = JSON.stringify(config, Object.keys(config).sort());
    let hash = 0;

    for (let i = 0; i < configStr.length; i++) {
      const char = configStr.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    return Math.abs(hash).toString(16).padStart(8, '0');
  }

  /**
   * Initialize validation rules for different property types
   */
  private initializeValidationRules(): void {
    // Title property validation
    this.validationRules.set('title', {
      propertyType: 'title',
      required: true,
      validations: [
        { field: 'title', rule: 'required', message: 'Title configuration is required' }
      ]
    });

    // Select property validation
    this.validationRules.set('select', {
      propertyType: 'select',
      required: true,
      validations: [
        { field: 'select', rule: 'required', message: 'Select configuration is required' },
        { field: 'select.options', rule: 'non_empty', message: 'Select options cannot be empty' }
      ]
    });

    // Multi-select property validation
    this.validationRules.set('multi_select', {
      propertyType: 'multi_select',
      required: true,
      validations: [
        { field: 'multi_select', rule: 'required', message: 'Multi-select configuration is required' },
        { field: 'multi_select.options', rule: 'non_empty', message: 'Multi-select options cannot be empty' }
      ]
    });

    // Formula property validation
    this.validationRules.set('formula', {
      propertyType: 'formula',
      required: true,
      validations: [
        { field: 'formula', rule: 'required', message: 'Formula configuration is required' },
        { field: 'formula.expression', rule: 'required', message: 'Formula expression is required' }
      ]
    });

    // Relation property validation
    this.validationRules.set('relation', {
      propertyType: 'relation',
      required: true,
      validations: [
        { field: 'relation', rule: 'required', message: 'Relation configuration is required' },
        { field: 'relation.database_id', rule: 'required', message: 'Relation database ID is required' }
      ]
    });

    // Rollup property validation
    this.validationRules.set('rollup', {
      propertyType: 'rollup',
      required: true,
      validations: [
        { field: 'rollup', rule: 'required', message: 'Rollup configuration is required' },
        { field: 'rollup.relation_property_id', rule: 'required', message: 'Rollup relation property is required' },
        { field: 'rollup.rollup_property_id', rule: 'required', message: 'Rollup target property is required' },
        { field: 'rollup.function', rule: 'required', message: 'Rollup function is required' }
      ]
    });

    // Add simple validation rules for other common types
    const simpleTypes = ['rich_text', 'number', 'date', 'people', 'files', 'checkbox', 'url', 'email', 'phone_number'];

    for (const type of simpleTypes) {
      this.validationRules.set(type, {
        propertyType: type,
        required: true,
        validations: [
          { field: type, rule: 'required', message: `${type} configuration is required` }
        ]
      });
    }
  }

  /**
   * Map schema properties - alias for mapProperties for backward compatibility
   * Used by tests that expect mapSchemaProperties method
   */
  public async mapSchemaProperties(request: PropertyMappingRequest | any): Promise<any> {
    try {
      // Handle test data format that has properties object
      let actualRequest: PropertyMappingRequest;

      if (request && typeof request === 'object' && 'properties' in request && !Array.isArray(request.properties)) {
        // Convert test format { properties: { Name: {...}, Status: {...} } }
        // to PropertyMappingRequest format { properties: [{...}, {...}] }
        const propertiesObject = request.properties;
        const propertiesArray: NotionProperty[] = [];

        for (const [name, propertyConfig] of Object.entries(propertiesObject)) {
          const prop = propertyConfig as any;
          propertiesArray.push({
            id: prop.id,
            name: name,
            type: prop.type,
            ...prop
          });
        }

        actualRequest = {
          properties: propertiesArray,
          includeSystemProperties: request.includeSystemProperties ?? true,
          analyzeDependencies: request.analyzeDependencies ?? true, // Enable by default for tests
          options: request.options
        };
      } else {
        actualRequest = request as PropertyMappingRequest;
      }

      const result = await this.mapProperties(actualRequest);


      // Return in test-expected format with data wrapper
      return {
        success: result.success,
        data: {
          mappings: result.mappings,
          categories: result.categories,
          dependencyGraph: result.dependencyGraph
        },
        warnings: result.warnings,
        error: result.error
      };

    } catch (error) {
      return {
        success: false,
        data: {
          mappings: [],
          categories: {
            [DependencyCategoryEnum.STRUCTURAL]: 0,
            [DependencyCategoryEnum.FUNCTIONAL]: 0,
            [DependencyCategoryEnum.COSMETIC]: 0,
            [DependencyCategoryEnum.COMPUTED]: 0,
            total: 0
          }
        },
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Map Notion property types - extract property type information
   */
  public mapNotionPropertyTypes(properties: NotionProperty[]): Array<{ type: string; config: any }> {
    return properties.map(property => ({
      type: property.type,
      config: this.extractNotionApiConfig(property)
    }));
  }

  /**
   * Get validation statistics
   */
  public getValidationStats(mappings: PropertyMapping[]): {
    totalProperties: number;
    validProperties: number;
    invalidProperties: number;
    validationErrors: string[];
  } {
    let validProperties = 0;
    let invalidProperties = 0;
    const validationErrors: string[] = [];

    for (const mapping of mappings) {
      if (mapping.validationRules.length === 0) {
        validProperties++;
      } else {
        invalidProperties++;
        validationErrors.push(...mapping.validationRules);
      }
    }

    return {
      totalProperties: mappings.length,
      validProperties,
      invalidProperties,
      validationErrors
    };
  }
}