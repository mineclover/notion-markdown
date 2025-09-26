/**
 * PropertyMapping model for Notion property dependency analysis
 */

import { DependencyCategoryEnum } from '../types/index.js';

export interface PropertyDependency {
  propertyId: string;
  dependsOn: string[];
  dependencyType: 'direct' | 'indirect' | 'circular';
  reason: string;
}

export interface PropertyMappingMetadata {
  mappedAt: Date;
  version: string;
  totalProperties: number;
  dependencyCount: number;
  circularDependencies: string[];
}

export class PropertyMapping {
  public readonly propertyId: string;
  public readonly name: string;
  public readonly type: string;
  public readonly config: Record<string, any>;
  public readonly category: DependencyCategoryEnum;
  public readonly dependencies: string[];
  public readonly dependents: string[];
  public readonly metadata: PropertyMappingMetadata;

  constructor(
    propertyId: string,
    name: string,
    type: string,
    config: Record<string, any>,
    category: DependencyCategoryEnum,
    dependencies: string[] = [],
    dependents: string[] = [],
    metadata?: Partial<PropertyMappingMetadata>
  ) {
    this.validateInputs(propertyId, name, type, category);

    this.propertyId = propertyId;
    this.name = name;
    this.type = type;
    this.config = { ...config };
    this.category = category;
    this.dependencies = [...dependencies];
    this.dependents = [...dependents];

    this.metadata = {
      mappedAt: new Date(),
      version: '1.0.0',
      totalProperties: 1,
      dependencyCount: dependencies.length,
      circularDependencies: [],
      ...metadata
    };
  }

  /**
   * Check if property is independent (no dependencies)
   */
  public isIndependent(): boolean {
    return this.category === DependencyCategoryEnum.INDEPENDENT;
  }

  /**
   * Check if property has dependencies
   */
  public isDependent(): boolean {
    return this.category === DependencyCategoryEnum.DEPENDENT;
  }

  /**
   * Check if property has circular dependencies
   */
  public hasCircularDependencies(): boolean {
    return this.category === DependencyCategoryEnum.CIRCULAR;
  }

  /**
   * Check if property depends on another property
   */
  public dependsOn(propertyId: string): boolean {
    return this.dependencies.includes(propertyId);
  }

  /**
   * Check if another property depends on this one
   */
  public isDependentOf(propertyId: string): boolean {
    return this.dependents.includes(propertyId);
  }

  /**
   * Get all direct dependencies
   */
  public getDirectDependencies(): string[] {
    return [...this.dependencies];
  }

  /**
   * Get all properties that depend on this one
   */
  public getDependents(): string[] {
    return [...this.dependents];
  }

  /**
   * Get dependency depth (how many levels of dependencies)
   */
  public getDependencyDepth(allMappings: Map<string, PropertyMapping>): number {
    const visited = new Set<string>();
    return this.calculateDepth(allMappings, visited);
  }

  /**
   * Get dependency chain showing full path
   */
  public getDependencyChain(allMappings: Map<string, PropertyMapping>): string[][] {
    const chains: string[][] = [];
    const visited = new Set<string>();

    this.buildDependencyChains(allMappings, [this.propertyId], visited, chains);
    return chains;
  }

  /**
   * Check if property can be safely deleted (no dependents)
   */
  public canBeDeleted(): boolean {
    return this.dependents.length === 0;
  }

  /**
   * Get impact of deleting this property
   */
  public getDeletionImpact(allMappings: Map<string, PropertyMapping>): {
    directlyAffected: string[];
    indirectlyAffected: string[];
    totalImpact: number;
  } {
    const directlyAffected = [...this.dependents];
    const indirectlyAffected: string[] = [];

    // Find all properties that would be indirectly affected
    const visited = new Set<string>();
    for (const dependent of this.dependents) {
      this.findIndirectDependents(dependent, allMappings, visited, indirectlyAffected);
    }

    return {
      directlyAffected,
      indirectlyAffected: [...new Set(indirectlyAffected)],
      totalImpact: directlyAffected.length + indirectlyAffected.length
    };
  }

  /**
   * Get property complexity score
   */
  public getComplexityScore(): number {
    let score = 0;

    // Base score by type
    const typeScores: Record<string, number> = {
      title: 1,
      rich_text: 1,
      number: 1,
      select: 2,
      multi_select: 2,
      date: 1,
      people: 2,
      checkbox: 1,
      url: 1,
      email: 1,
      phone_number: 1,
      relation: 4,
      rollup: 5,
      formula: 6,
      created_time: 1,
      created_by: 1,
      last_edited_time: 1,
      last_edited_by: 1
    };

    score += typeScores[this.type] || 3;

    // Add complexity for dependencies
    score += this.dependencies.length * 2;

    // Add complexity for being depended upon
    score += this.dependents.length;

    // Penalty for circular dependencies
    if (this.hasCircularDependencies()) {
      score += 10;
    }

    // Configuration complexity
    if (this.config && Object.keys(this.config).length > 0) {
      score += Math.min(Object.keys(this.config).length, 5);
    }

    return score;
  }

  /**
   * Validate property configuration
   */
  public validate(): { valid: boolean; errors: string[]; warnings: string[] } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Basic validation
    if (!this.propertyId || this.propertyId.trim() === '') {
      errors.push('Property ID cannot be empty');
    }

    if (!this.name || this.name.trim() === '') {
      errors.push('Property name cannot be empty');
    }

    if (!this.type || this.type.trim() === '') {
      errors.push('Property type cannot be empty');
    }

    // Type-specific validation
    switch (this.type) {
      case 'select':
      case 'multi_select':
        if (!this.config.options || !Array.isArray(this.config.options)) {
          errors.push(`${this.type} property must have options array`);
        } else if (this.config.options.length === 0) {
          warnings.push(`${this.type} property has no options defined`);
        }
        break;

      case 'relation':
        if (!this.config.database_id) {
          errors.push('Relation property must have database_id');
        }
        break;

      case 'rollup':
        if (!this.config.relation_property_name && !this.config.relation_property_id) {
          errors.push('Rollup property must reference a relation property');
        }
        if (!this.config.rollup_property_name && !this.config.rollup_property_id) {
          errors.push('Rollup property must specify which property to rollup');
        }
        if (!this.config.function) {
          errors.push('Rollup property must specify aggregation function');
        }
        break;

      case 'formula':
        if (!this.config.expression) {
          errors.push('Formula property must have expression');
        }
        break;
    }

    // Dependency validation
    if (this.hasCircularDependencies() && this.dependencies.length > 0) {
      warnings.push('Property has circular dependencies - may cause sync issues');
    }

    if (this.dependencies.length > 10) {
      warnings.push('Property has many dependencies - consider simplifying');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Create a copy with updated dependencies
   */
  public withDependencies(
    dependencies: string[],
    dependents: string[] = this.dependents
  ): PropertyMapping {
    const newCategory = this.determineCategoryFromDependencies(dependencies);

    return new PropertyMapping(
      this.propertyId,
      this.name,
      this.type,
      this.config,
      newCategory,
      dependencies,
      dependents,
      {
        ...this.metadata,
        dependencyCount: dependencies.length
      }
    );
  }

  /**
   * Serialize property mapping to JSON
   */
  public toJSON(): Record<string, any> {
    return {
      propertyId: this.propertyId,
      name: this.name,
      type: this.type,
      config: this.config,
      category: this.category,
      dependencies: this.dependencies,
      dependents: this.dependents,
      metadata: {
        ...this.metadata,
        mappedAt: this.metadata.mappedAt.toISOString()
      }
    };
  }

  /**
   * Create property mapping from JSON
   */
  public static fromJSON(data: Record<string, any>): PropertyMapping {
    const metadata = {
      ...data.metadata,
      mappedAt: new Date(data.metadata.mappedAt)
    };

    return new PropertyMapping(
      data.propertyId,
      data.name,
      data.type,
      data.config,
      data.category,
      data.dependencies,
      data.dependents,
      metadata
    );
  }

  private validateInputs(
    propertyId: string,
    name: string,
    type: string,
    category: DependencyCategoryEnum
  ): void {
    if (!propertyId || propertyId.trim() === '') {
      throw new Error('Property ID cannot be empty');
    }

    if (!name || name.trim() === '') {
      throw new Error('Property name cannot be empty');
    }

    if (!type || type.trim() === '') {
      throw new Error('Property type cannot be empty');
    }

    if (!Object.values(DependencyCategoryEnum).includes(category)) {
      throw new Error('Invalid dependency category');
    }
  }

  private calculateDepth(
    allMappings: Map<string, PropertyMapping>,
    visited: Set<string>
  ): number {
    if (visited.has(this.propertyId) || this.dependencies.length === 0) {
      return 0;
    }

    visited.add(this.propertyId);
    let maxDepth = 0;

    for (const depId of this.dependencies) {
      const depMapping = allMappings.get(depId);
      if (depMapping) {
        const depth = 1 + depMapping.calculateDepth(allMappings, new Set(visited));
        maxDepth = Math.max(maxDepth, depth);
      }
    }

    return maxDepth;
  }

  private buildDependencyChains(
    allMappings: Map<string, PropertyMapping>,
    currentChain: string[],
    visited: Set<string>,
    chains: string[][]
  ): void {
    const currentId = currentChain[currentChain.length - 1];

    if (visited.has(currentId)) {
      // Circular dependency found
      chains.push([...currentChain, currentId]);
      return;
    }

    visited.add(currentId);
    const mapping = allMappings.get(currentId);

    if (!mapping || mapping.dependencies.length === 0) {
      chains.push([...currentChain]);
      return;
    }

    for (const depId of mapping.dependencies) {
      this.buildDependencyChains(
        allMappings,
        [...currentChain, depId],
        new Set(visited),
        chains
      );
    }
  }

  private findIndirectDependents(
    propertyId: string,
    allMappings: Map<string, PropertyMapping>,
    visited: Set<string>,
    result: string[]
  ): void {
    if (visited.has(propertyId)) {
      return;
    }

    visited.add(propertyId);
    const mapping = allMappings.get(propertyId);

    if (mapping) {
      for (const dependent of mapping.dependents) {
        if (!result.includes(dependent)) {
          result.push(dependent);
        }
        this.findIndirectDependents(dependent, allMappings, visited, result);
      }
    }
  }

  private determineCategoryFromDependencies(dependencies: string[]): DependencyCategoryEnum {
    if (dependencies.length === 0) {
      return DependencyCategoryEnum.INDEPENDENT;
    }

    // Simple heuristic - in a real implementation, this would check for actual circular dependencies
    if (dependencies.includes(this.propertyId)) {
      return DependencyCategoryEnum.CIRCULAR;
    }

    return DependencyCategoryEnum.DEPENDENT;
  }
}

export default PropertyMapping;