/**
 * PropertyMapper
 *
 * 속성 매핑 및 변환 전용 서비스
 * - 다국어 속성 매핑
 * - 타입 변환
 * - Notion 형식 변환
 */

import { DatabaseSchema } from '../../core/models/DatabaseSchema.js';
import { FrontmatterProperties } from '../../core/models/FrontmatterProperties.js';

export interface PropertyMappingRule {
  frontmatterKeys: string[];
  databaseProperty: string;
  type?: string;
  priority: number;
  required?: boolean;
}

export interface PropertyMappingConfig {
  autoDetectTitleProperties?: boolean;
  autoDetectMultilingualProperties?: boolean;
  customMappings?: Record<string, string>;
  strictTypeChecking?: boolean;
  allowUnknownProperties?: boolean;
}

export interface PropertyMappingResult {
  mappedProperties: Record<string, any>;
  unmappedProperties: string[];
  errors: string[];
  warnings: string[];
  appliedMappings: Record<string, string>;
}

export class PropertyMapper {
  private config: PropertyMappingConfig;
  private mappingRules: PropertyMappingRule[];

  constructor(config: PropertyMappingConfig = {}) {
    this.config = {
      autoDetectTitleProperties: true,
      autoDetectMultilingualProperties: true,
      customMappings: {},
      strictTypeChecking: false,
      allowUnknownProperties: true,
      ...config
    };

    this.mappingRules = this.initializeDefaultRules();
  }

  /**
   * Frontmatter 속성을 데이터베이스 속성으로 매핑
   */
  public mapProperties(
    frontmatter: FrontmatterProperties,
    schema: DatabaseSchema
  ): PropertyMappingResult {
    const result: PropertyMappingResult = {
      mappedProperties: {},
      unmappedProperties: [],
      errors: [],
      warnings: [],
      appliedMappings: {}
    };

    try {
      // 1. 자동 매핑 수행
      this.performAutoMapping(frontmatter, schema);

      // 2. 사용자 정의 매핑 적용
      this.applyCustomMappings(frontmatter);

      // 3. 속성 변환 및 검증
      this.convertAndValidateProperties(frontmatter, schema, result);

    } catch (error) {
      result.errors.push(`Property mapping failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  /**
   * 자동 매핑 수행
   */
  private performAutoMapping(frontmatter: FrontmatterProperties, schema: DatabaseSchema): void {
    const schemaProperties = schema.getProperties();

    // 제목 속성 자동 매핑
    if (this.config.autoDetectTitleProperties) {
      this.mapTitleProperties(frontmatter, schemaProperties);
    }

    // 다국어 속성 자동 매핑
    if (this.config.autoDetectMultilingualProperties) {
      this.mapMultilingualProperties(frontmatter, schemaProperties);
    }

    // 타입 기반 자동 매핑
    this.mapByType(frontmatter, schemaProperties);
  }

  /**
   * 제목 속성 자동 매핑
   */
  private mapTitleProperties(frontmatter: FrontmatterProperties, schemaProperties: any[]): void {
    const titleProperty = schemaProperties.find(prop => prop.type === 'title');
    if (!titleProperty) return;

    const titleKeys = ['title', '제목', '이름', 'name', 'タイトル', '标题', 'nombre', 'titre'];

    for (const key of titleKeys) {
      if (frontmatter.getProperty(key)) {
        frontmatter.setPropertyMapping(key, titleProperty.name);
        break; // 첫 번째 찾은 것만 매핑
      }
    }
  }

  /**
   * 다국어 속성 자동 매핑
   */
  private mapMultilingualProperties(frontmatter: FrontmatterProperties, schemaProperties: any[]): void {
    const multilingualMappings = [
      // 상태/Status
      {
        frontmatterKeys: ['status', '상태', 'ステータス', '状态', 'estado', 'statut'],
        databasePropertyCandidates: ['Status', 'status', '상태', 'State']
      },
      // 우선순위/Priority
      {
        frontmatterKeys: ['priority', '우선순위', '優先度', '优先级', 'prioridad', 'priorité'],
        databasePropertyCandidates: ['Priority', 'priority', '우선순위', 'Urgency']
      },
      // 태그/Tags
      {
        frontmatterKeys: ['tags', '태그', 'タグ', '标签', 'etiquetas'],
        databasePropertyCandidates: ['Tags', 'tags', '태그', 'Labels', 'Categories']
      },
      // 날짜/Date
      {
        frontmatterKeys: ['date', 'created_at', '날짜', '작성일', '日付', '日期', 'fecha'],
        databasePropertyCandidates: ['Date', 'date', '날짜', 'Created', 'Created At']
      },
      // 완료/Done
      {
        frontmatterKeys: ['done', 'completed', '완료', '完了', '完成', 'terminado'],
        databasePropertyCandidates: ['Done', 'done', '완료', 'Completed', 'Finished']
      }
    ];

    for (const mapping of multilingualMappings) {
      // frontmatter에서 해당 키 찾기
      const foundFrontmatterKey = mapping.frontmatterKeys.find(key =>
        frontmatter.getProperty(key) !== undefined
      );

      if (foundFrontmatterKey) {
        // 스키마에서 해당 속성 찾기
        const foundDatabaseProperty = schemaProperties.find(prop =>
          mapping.databasePropertyCandidates.includes(prop.name)
        );

        if (foundDatabaseProperty) {
          frontmatter.setPropertyMapping(foundFrontmatterKey, foundDatabaseProperty.name);
        }
      }
    }
  }

  /**
   * 타입 기반 자동 매핑
   */
  private mapByType(frontmatter: FrontmatterProperties, schemaProperties: any[]): void {
    const frontmatterProperties = frontmatter.getProperties();

    for (const [frontmatterKey, value] of Object.entries(frontmatterProperties)) {
      // 이미 매핑된 속성은 건너뛰기
      const mappings = frontmatter.getPropertyMappings();
      if (mappings[frontmatterKey]) continue;

      const inferredType = frontmatter.inferPropertyType(value);

      // 같은 타입의 스키마 속성 찾기
      const matchingProperty = schemaProperties.find(prop => {
        return prop.type === inferredType &&
               !Object.values(mappings).includes(prop.name); // 이미 매핑되지 않은 속성
      });

      if (matchingProperty) {
        frontmatter.setPropertyMapping(frontmatterKey, matchingProperty.name);
      }
    }
  }

  /**
   * 사용자 정의 매핑 적용
   */
  private applyCustomMappings(frontmatter: FrontmatterProperties): void {
    if (!this.config.customMappings) return;

    for (const [frontmatterKey, databaseProperty] of Object.entries(this.config.customMappings)) {
      if (frontmatter.getProperty(frontmatterKey)) {
        frontmatter.setPropertyMapping(frontmatterKey, databaseProperty);
      }
    }
  }

  /**
   * 속성 변환 및 검증
   */
  private convertAndValidateProperties(
    frontmatter: FrontmatterProperties,
    schema: DatabaseSchema,
    result: PropertyMappingResult
  ): void {
    const frontmatterProperties = frontmatter.getProperties();
    const mappings = frontmatter.getPropertyMappings();
    const schemaProperties = schema.getProperties();

    for (const [frontmatterKey, value] of Object.entries(frontmatterProperties)) {
      const databaseProperty = mappings[frontmatterKey];

      if (databaseProperty) {
        // 매핑된 속성 처리
        const schemaProperty = schemaProperties.find(prop => prop.name === databaseProperty);

        if (schemaProperty) {
          const convertedValue = this.convertValueForNotionProperty(value, schemaProperty.type);
          result.mappedProperties[databaseProperty] = convertedValue;
          result.appliedMappings[frontmatterKey] = databaseProperty;
        } else {
          result.warnings.push(`Mapped property '${databaseProperty}' not found in schema`);
        }
      } else {
        // 매핑되지 않은 속성
        if (this.config.allowUnknownProperties) {
          result.unmappedProperties.push(frontmatterKey);
        } else {
          result.errors.push(`Property '${frontmatterKey}' has no mapping`);
        }
      }
    }
  }

  /**
   * Notion 속성 타입에 맞게 값 변환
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

      case 'files':
        if (Array.isArray(value)) {
          return {
            files: value.map(file => ({
              name: String(file),
              type: 'external',
              external: { url: String(file) }
            }))
          };
        }
        return {
          files: [{
            name: String(value),
            type: 'external',
            external: { url: String(value) }
          }]
        };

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
   * 기본 매핑 규칙 초기화
   */
  private initializeDefaultRules(): PropertyMappingRule[] {
    return [
      {
        frontmatterKeys: ['title', '제목', '이름'],
        databaseProperty: 'title',
        type: 'title',
        priority: 100,
        required: true
      },
      {
        frontmatterKeys: ['status', '상태'],
        databaseProperty: 'Status',
        type: 'select',
        priority: 80
      },
      {
        frontmatterKeys: ['tags', '태그'],
        databaseProperty: 'Tags',
        type: 'multi_select',
        priority: 70
      },
      {
        frontmatterKeys: ['date', '날짜', 'created_at'],
        databaseProperty: 'Date',
        type: 'date',
        priority: 60
      }
    ];
  }

  /**
   * 매핑 규칙 추가
   */
  public addMappingRule(rule: PropertyMappingRule): void {
    this.mappingRules.push(rule);
    this.mappingRules.sort((a, b) => b.priority - a.priority);
  }

  /**
   * 설정 업데이트
   */
  public updateConfig(newConfig: Partial<PropertyMappingConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * 현재 설정 반환
   */
  public getConfig(): PropertyMappingConfig {
    return { ...this.config };
  }

  /**
   * 매핑 통계 정보
   */
  public getMappingStats(result: PropertyMappingResult): {
    totalProperties: number;
    mappedProperties: number;
    unmappedProperties: number;
    mappingRate: number;
    errorRate: number;
  } {
    const totalProperties = Object.keys(result.mappedProperties).length + result.unmappedProperties.length;
    const mappedProperties = Object.keys(result.mappedProperties).length;

    return {
      totalProperties,
      mappedProperties,
      unmappedProperties: result.unmappedProperties.length,
      mappingRate: totalProperties > 0 ? (mappedProperties / totalProperties) * 100 : 0,
      errorRate: totalProperties > 0 ? (result.errors.length / totalProperties) * 100 : 0
    };
  }
}

export default PropertyMapper;