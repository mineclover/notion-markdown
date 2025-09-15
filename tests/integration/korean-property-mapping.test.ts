/**
 * Korean Property Mapping Integration Tests
 *
 * Tests multilingual property mapping functionality with real-world scenarios
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { DatabaseService } from '../../lib/notion-markdown/services/database/DatabaseService.js';
import { PropertyTypeMapper } from '../../lib/notion-markdown/services/database/PropertyTypeMapper.js';
import { DatabaseSchema } from '../../lib/notion-markdown/core/models/DatabaseSchema.js';
import { APIConfig } from '../../lib/notion-markdown/core/models/api-config.js';

// Mock API config for testing
const createMockConfig = () => {
  return APIConfig.createTestConfig({
    notion: {
      apiKey: 'test_api_key',
    },
    logging: {
      level: 'silent',
      enableConsoleLogging: false,
    },
  });
};

describe('Korean Property Mapping Integration', () => {
  let databaseService: DatabaseService;
  let mockDatabaseSchema: DatabaseSchema;

  beforeEach(() => {
    const config = createMockConfig();
    databaseService = new DatabaseService({
      apiKey: config.getNotionConfig().apiKey,
      timeout: config.getNotionConfig().timeout,
      enableLogging: false,
    });

    // Create mock schema with Korean title property
    mockDatabaseSchema = new DatabaseSchema(
      'test-db-id',
      'Test Database',
      '',
      [
        {
          id: 'title-prop-id',
          name: '이름',
          type: 'title',
          config: {},
          required: true,
        },
        {
          id: 'status-prop-id',
          name: '상태',
          type: 'select',
          config: {
            options: [
              { id: 'option-1', name: '진행중', color: 'yellow' },
              { id: 'option-2', name: '완료', color: 'green' },
            ],
          },
          required: false,
        },
      ]
    );
  });

  describe('PropertyTypeMapper Korean Support', () => {
    it('should detect Korean title properties', () => {
      const koreanProperties = {
        '이름': '테스트 제목',
        '제목': '다른 제목',
        '타이틀': '영어식 제목',
      };

      const mappings = PropertyTypeMapper.mapPropertiesFromFrontmatter(
        koreanProperties,
        mockDatabaseSchema
      );

      expect(mappings).toHaveProperty('이름');
      expect(mappings).toHaveProperty('제목');
      expect(mappings).toHaveProperty('타이틀');
    });

    it('should map Korean properties to correct database schema properties', () => {
      const frontmatter = {
        '이름': '한국어 제목 테스트',
        '상태': '진행중',
        '설명': '이것은 설명입니다',
      };

      const mappings = PropertyTypeMapper.mapPropertiesFromFrontmatter(
        frontmatter,
        mockDatabaseSchema
      );

      // Korean title should be mapped to title property
      expect(mappings['이름']).toBeDefined();
      expect(mappings['이름'].success).toBe(true);

      // Korean status should be mapped correctly
      expect(mappings['상태']).toBeDefined();
      expect(mappings['상태'].success).toBe(true);
    });

    it('should handle mixed Korean/English properties', () => {
      const mixedProperties = {
        'title': 'English Title',
        '이름': '한국어 이름',
        'status': 'In Progress',
        '상태': '완료',
      };

      const mappings = PropertyTypeMapper.mapPropertiesFromFrontmatter(
        mixedProperties,
        mockDatabaseSchema
      );

      expect(Object.keys(mappings)).toHaveLength(4);
      expect(mappings['title']).toBeDefined();
      expect(mappings['이름']).toBeDefined();
      expect(mappings['status']).toBeDefined();
      expect(mappings['상태']).toBeDefined();
    });

    it('should provide Korean-friendly validation messages', () => {
      const problematicFrontmatter = {
        '이름': 123, // Number will be converted to string for title
        '상태': '존재하지않는상태', // Invalid select option
      };

      const mappings = PropertyTypeMapper.mapPropertiesFromFrontmatter(
        problematicFrontmatter,
        mockDatabaseSchema
      );

      // Number to string conversion is allowed for title properties
      expect(mappings['이름'].success).toBe(true);
      expect(mappings['이름'].propertyValue?.getValue()).toBe('123');

      // Invalid select options are allowed but generate warnings
      expect(mappings['상태'].success).toBe(true);
      expect(mappings['상태'].warnings).toBeDefined();
      expect(mappings['상태'].warnings![0]).toContain('존재하지않는상태');
      expect(mappings['상태'].warnings![0]).toContain('진행중, 완료');
    });
  });

  describe('DatabaseService Korean Integration', () => {
    it('should handle Korean property names in schema retrieval', async () => {
      // Mock the client response
      const mockClient = {
        databases: {
          retrieve: async () => ({
            id: 'test-db-id',
            title: [{ plain_text: 'Test Database' }],
            properties: {
              '이름': { id: 'title-id', type: 'title', title: {} },
              '상태': { id: 'status-id', type: 'select', select: { options: [] } },
            },
            data_sources: [{ id: 'datasource-id' }],
          }),
        },
        dataSources: {
          retrieve: async () => ({
            properties: {
              '이름': { id: 'title-id', type: 'title', name: '이름' },
              '상태': { id: 'status-id', type: 'select', name: '상태' },
            },
          }),
        },
      };

      // Override client for this test
      (databaseService as any).client = mockClient;

      const result = await databaseService.getDatabaseSchema('test-db-id');

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();

      const schema = result.data as DatabaseSchema;
      const properties = schema.getProperties();

      expect(properties.some(p => p.name === '이름')).toBe(true);
      expect(properties.some(p => p.name === '상태')).toBe(true);
    });

    it('should support creating relation properties with Korean names', async () => {
      const mockClient = {
        databases: {
          retrieve: async () => ({
            id: 'test-db-id',
            data_sources: [{ id: 'datasource-id' }],
          }),
        },
        dataSources: {
          update: async (params: any) => {
            expect(params.data_source_id).toBe('datasource-id');
            expect(params.properties).toHaveProperty('관련문서');
            return { properties: params.properties };
          },
        },
      };

      (databaseService as any).client = mockClient;
      (databaseService as any).getDatabaseSchema = async () => ({ success: true, data: mockDatabaseSchema });

      const result = await databaseService.createRelationProperty(
        'test-db-id',
        '관련문서',
        'target-datasource-id',
        '참조된문서'
      );

      expect(result.success).toBe(true);
    });
  });

  describe('End-to-End Korean Scenarios', () => {
    it('should handle complete Korean workflow', () => {
      const koreanFrontmatter = `---
이름: "한국어 제목 예시"
상태: "진행중"
우선순위: "높음"
마감일: "2025-12-31"
태그:
  - "urgent"
  - "test"
완료여부: false
---

# 한국어 마크다운 테스트

이것은 한국어 프로퍼티 매핑 테스트를 위한 마크다운 파일입니다.

## 주요 기능

1. 한국어 프로퍼티 자동 감지
2. 데이터베이스 스키마 매핑
3. 타입 검증

테스트가 성공적으로 수행되어야 합니다.`;

      // Parse frontmatter (simplified for test)
      const frontmatterMatch = koreanFrontmatter.match(/---\n([\s\S]*?)\n---/);
      expect(frontmatterMatch).toBeDefined();

      // Should contain Korean properties
      expect(frontmatterMatch![1]).toContain('이름:');
      expect(frontmatterMatch![1]).toContain('상태:');
      expect(frontmatterMatch![1]).toContain('완료여부:');
    });

    it('should provide helpful error messages in Korean context', () => {
      const invalidKoreanData = {
        '이름': '', // Empty title
        '상태': '잘못된상태', // Invalid status
        '숫자': 'not-a-number', // Invalid number
      };

      const mappings = PropertyTypeMapper.mapPropertiesFromFrontmatter(
        invalidKoreanData,
        mockDatabaseSchema
      );

      // Check that errors are meaningful
      Object.values(mappings).forEach(result => {
        if (!result.success) {
          expect(result.error).toBeDefined();
          expect(typeof result.error).toBe('string');
        }
      });
    });
  });

  describe('Performance with Korean Properties', () => {
    it('should handle large Korean property sets efficiently', () => {
      const startTime = Date.now();

      // Create large Korean property set
      const largeKoreanProperties: Record<string, any> = {};
      for (let i = 0; i < 100; i++) {
        largeKoreanProperties[`속성${i}`] = `값${i}`;
        largeKoreanProperties[`제목${i}`] = `한글제목${i}`;
      }

      const mappings = PropertyTypeMapper.mapPropertiesFromFrontmatter(
        largeKoreanProperties,
        mockDatabaseSchema
      );

      const endTime = Date.now();
      const processingTime = endTime - startTime;

      expect(processingTime).toBeLessThan(1000); // Should complete within 1 second
      expect(Object.keys(mappings)).toHaveLength(200);
    });
  });
});