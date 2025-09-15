/**
 * FrontmatterManager
 *
 * Frontmatter 처리 전용 서비스
 * - YAML 파싱 및 검증
 * - 속성 매핑 관리
 * - 파일 정보 자동 추가
 */

import { FrontmatterProperties } from '../../core/models/FrontmatterProperties.js';

export interface FrontmatterConfig {
  autoAddFilePath?: boolean;
  autoAddPageId?: boolean;
  defaultMappings?: Record<string, string>;
  requiredProperties?: string[];
  allowedProperties?: string[];
}

export interface FrontmatterProcessResult {
  frontmatter: FrontmatterProperties;
  isValid: boolean;
  errors: string[];
  warnings: string[];
  addedProperties: string[];
}

export class FrontmatterManager {
  private config: FrontmatterConfig;

  constructor(config: FrontmatterConfig = {}) {
    this.config = {
      autoAddFilePath: true,
      autoAddPageId: true,
      defaultMappings: {},
      requiredProperties: [],
      allowedProperties: [],
      ...config
    };
  }

  /**
   * 마크다운에서 frontmatter를 추출하고 처리
   */
  public processMarkdown(
    markdownContent: string,
    fileName?: string,
    filePath?: string
  ): FrontmatterProcessResult {
    const result: FrontmatterProcessResult = {
      frontmatter: new FrontmatterProperties(),
      isValid: true,
      errors: [],
      warnings: [],
      addedProperties: []
    };

    try {
      // 1. Frontmatter 추출 및 파싱
      result.frontmatter = FrontmatterProperties.fromMarkdown(markdownContent);

      // 2. 파일 정보 자동 추가
      if (this.config.autoAddFilePath) {
        this.addFileInformation(result, fileName, filePath);
      }

      // 3. 기본 매핑 적용
      this.applyDefaultMappings(result.frontmatter);

      // 4. 검증
      const validation = this.validate(result.frontmatter);
      result.isValid = validation.isValid;
      result.errors = validation.errors;
      result.warnings = validation.warnings;

    } catch (error) {
      result.isValid = false;
      result.errors.push(`Frontmatter processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  /**
   * Frontmatter만 별도로 처리
   */
  public processFrontmatter(
    yamlContent: string,
    fileName?: string,
    filePath?: string
  ): FrontmatterProcessResult {
    const result: FrontmatterProcessResult = {
      frontmatter: new FrontmatterProperties(yamlContent),
      isValid: true,
      errors: [],
      warnings: [],
      addedProperties: []
    };

    try {
      // 파일 정보 자동 추가
      if (this.config.autoAddFilePath) {
        this.addFileInformation(result, fileName, filePath);
      }

      // 기본 매핑 적용
      this.applyDefaultMappings(result.frontmatter);

      // 검증
      const validation = this.validate(result.frontmatter);
      result.isValid = validation.isValid;
      result.errors = validation.errors;
      result.warnings = validation.warnings;

    } catch (error) {
      result.isValid = false;
      result.errors.push(`Frontmatter processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  /**
   * 파일 정보를 frontmatter에 자동 추가
   */
  private addFileInformation(
    result: FrontmatterProcessResult,
    fileName?: string,
    filePath?: string
  ): void {
    const { frontmatter, addedProperties } = result;

    // file_path 속성 추가
    if (filePath && !frontmatter.getProperty('file_path')) {
      frontmatter.setProperty('file_path', filePath);
      addedProperties.push('file_path');
    } else if (fileName && !frontmatter.getProperty('file_path')) {
      frontmatter.setProperty('file_path', fileName);
      addedProperties.push('file_path');
    }

    // file_name 속성 추가
    if (fileName && !frontmatter.getProperty('file_name')) {
      frontmatter.setProperty('file_name', fileName);
      addedProperties.push('file_name');
    }

    // created_at 속성 추가 (현재 시간)
    if (!frontmatter.getProperty('created_at')) {
      frontmatter.setProperty('created_at', new Date().toISOString());
      addedProperties.push('created_at');
    }
  }

  /**
   * 기본 매핑 적용
   */
  private applyDefaultMappings(frontmatter: FrontmatterProperties): void {
    if (!this.config.defaultMappings) return;

    for (const [frontmatterKey, databaseProperty] of Object.entries(this.config.defaultMappings)) {
      if (frontmatter.getProperty(frontmatterKey)) {
        frontmatter.setPropertyMapping(frontmatterKey, databaseProperty);
      }
    }
  }

  /**
   * Frontmatter 검증
   */
  private validate(frontmatter: FrontmatterProperties): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // 기본 YAML 파싱 검증
    const basicValidation = frontmatter.validate();
    if (!basicValidation.isValid) {
      errors.push(...basicValidation.errors);
    }

    // 필수 속성 검증
    if (this.config.requiredProperties) {
      for (const requiredProp of this.config.requiredProperties) {
        if (!frontmatter.getProperty(requiredProp)) {
          errors.push(`Required property '${requiredProp}' is missing`);
        }
      }
    }

    // 허용된 속성 검증
    if (this.config.allowedProperties && this.config.allowedProperties.length > 0) {
      const propertyKeys = frontmatter.getPropertyKeys();
      for (const propKey of propertyKeys) {
        if (!this.config.allowedProperties.includes(propKey)) {
          warnings.push(`Property '${propKey}' is not in allowed properties list`);
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * 제목 속성 추출 (다국어 지원)
   */
  public extractTitle(frontmatter: FrontmatterProperties): string | null {
    const titleKeys = ['title', '제목', '이름', 'name', 'タイトル', '标题'];

    for (const key of titleKeys) {
      const value = frontmatter.getProperty(key);
      if (value && typeof value === 'string' && value.trim()) {
        return value.trim();
      }
    }

    return null;
  }

  /**
   * 제목 속성의 frontmatter 키 찾기
   */
  public findTitleKey(frontmatter: FrontmatterProperties): string | null {
    const titleKeys = ['title', '제목', '이름', 'name', 'タイトル', '标题'];

    for (const key of titleKeys) {
      if (frontmatter.getProperty(key)) {
        return key;
      }
    }

    return null;
  }

  /**
   * 설정 업데이트
   */
  public updateConfig(newConfig: Partial<FrontmatterConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * 현재 설정 반환
   */
  public getConfig(): FrontmatterConfig {
    return { ...this.config };
  }

  /**
   * Frontmatter에서 콘텐츠 제거
   */
  public removeFromMarkdown(markdownContent: string): string {
    return FrontmatterProperties.removeFrontmatterFromMarkdown(markdownContent);
  }

  /**
   * 속성 통계 정보
   */
  public getPropertyStats(frontmatter: FrontmatterProperties): {
    totalProperties: number;
    emptyProperties: number;
    typeDistribution: Record<string, number>;
    mappedProperties: number;
  } {
    const properties = frontmatter.getProperties();
    const mappings = frontmatter.getPropertyMappings();
    const typeDistribution: Record<string, number> = {};
    let emptyProperties = 0;

    for (const [key, value] of Object.entries(properties)) {
      // 빈 속성 카운트
      if (value === null || value === undefined || value === '') {
        emptyProperties++;
      }

      // 타입 분포
      const type = frontmatter.inferPropertyType(value);
      typeDistribution[type] = (typeDistribution[type] || 0) + 1;
    }

    return {
      totalProperties: Object.keys(properties).length,
      emptyProperties,
      typeDistribution,
      mappedProperties: Object.keys(mappings).length
    };
  }

  /**
   * Notion page ID 추출
   */
  public extractPageId(frontmatter: FrontmatterProperties): string | null {
    const pageIdKeys = ['notion_page_id', 'page_id', 'notion_id', 'id'];

    for (const key of pageIdKeys) {
      const value = frontmatter.getProperty(key);
      if (value && typeof value === 'string' && value.trim()) {
        return value.trim();
      }
    }

    return null;
  }

  /**
   * Notion page ID 설정
   */
  public setPageId(frontmatter: FrontmatterProperties, pageId: string): void {
    if (!pageId || typeof pageId !== 'string') {
      return;
    }

    // 기존 page ID 속성이 있는지 확인
    const existingPageId = this.extractPageId(frontmatter);

    if (existingPageId) {
      // 기존 속성 업데이트
      const pageIdKeys = ['notion_page_id', 'page_id', 'notion_id', 'id'];
      const properties = frontmatter.getProperties();

      for (const key of pageIdKeys) {
        if (properties[key]) {
          frontmatter.setProperty(key, pageId);
          return;
        }
      }
    }

    // 새로운 page ID 속성 추가 (기본값: notion_page_id)
    frontmatter.setProperty('notion_page_id', pageId);
  }

  /**
   * 마크다운 콘텐츠에 page ID를 추가하거나 업데이트
   */
  public updatePageIdInMarkdown(markdownContent: string, pageId: string): string {
    if (!pageId || typeof pageId !== 'string') {
      return markdownContent;
    }

    const frontmatter = FrontmatterProperties.fromMarkdown(markdownContent);
    this.setPageId(frontmatter, pageId);

    const contentWithoutFrontmatter = this.removeFromMarkdown(markdownContent);
    const updatedYaml = frontmatter.toYaml();

    return `---\n${updatedYaml}\n---\n\n${contentWithoutFrontmatter}`;
  }

  /**
   * page ID 기반 동기화 상태 확인
   */
  public checkSyncStatus(frontmatter: FrontmatterProperties): {
    hasPageId: boolean;
    pageId: string | null;
    isLinkedToNotion: boolean;
    lastModified?: Date;
  } {
    const pageId = this.extractPageId(frontmatter);
    const lastModified = frontmatter.getProperty('last_modified');

    return {
      hasPageId: pageId !== null,
      pageId,
      isLinkedToNotion: pageId !== null && pageId.length > 0,
      lastModified: lastModified ? new Date(lastModified) : undefined
    };
  }

  /**
   * 동기화 메타데이터 업데이트
   */
  public updateSyncMetadata(
    frontmatter: FrontmatterProperties,
    pageId?: string,
    lastModified?: Date
  ): void {
    if (pageId) {
      this.setPageId(frontmatter, pageId);
    }

    if (lastModified) {
      frontmatter.setProperty('last_modified', lastModified.toISOString());
    }

    // 동기화 시간 기록
    frontmatter.setProperty('last_synced', new Date().toISOString());
  }

  /**
   * Notion URL 생성
   */
  public generateNotionUrl(pageId: string): string | null {
    if (!pageId || typeof pageId !== 'string') {
      return null;
    }

    // UUID 형식의 하이픈 제거
    const cleanPageId = pageId.replace(/-/g, '');

    if (cleanPageId.length !== 32) {
      return null; // 유효하지 않은 page ID
    }

    return `https://www.notion.so/${cleanPageId}`;
  }

  /**
   * Notion URL에서 page ID 추출
   */
  public extractPageIdFromUrl(notionUrl: string): string | null {
    if (!notionUrl || typeof notionUrl !== 'string') {
      return null;
    }

    // Notion URL 패턴 매칭
    const urlPattern = /https?:\/\/(?:www\.)?notion\.so\/(?:[^\/]+\/)?([a-f0-9]{32})/i;
    const match = notionUrl.match(urlPattern);

    if (match && match[1]) {
      const pageId = match[1];
      // UUID 형식으로 변환 (하이픈 추가)
      return `${pageId.slice(0, 8)}-${pageId.slice(8, 12)}-${pageId.slice(12, 16)}-${pageId.slice(16, 20)}-${pageId.slice(20)}`;
    }

    return null;
  }
}

export default FrontmatterManager;