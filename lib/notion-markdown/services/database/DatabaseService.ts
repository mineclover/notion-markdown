/**
 * DatabaseService
 *
 * Extends NotionClientService with database-specific operations for uploading markdown files
 */

import { NotionClientService, NotionResponse, PageCreateRequest, NotionClientOptions } from '../../adapters/notion-official/client.js';
import { DatabasePage } from '../../core/models/DatabasePage.js';
import { DatabaseSchema } from '../../core/models/DatabaseSchema.js';
import { FrontmatterProperties } from '../../core/models/FrontmatterProperties.js';
import { DatabaseValidationError, DatabaseValidationErrorCollection } from '../../core/models/DatabaseValidationError.js';
import { PropertyValue } from '../../core/models/PropertyValue.js';
import { PropertyTypeMapper } from './PropertyTypeMapper.js';
import FrontmatterManager from './FrontmatterManager.js';
import ContentManager from './ContentManager.js';
import PropertyMapper from './PropertyMapper.js';
import { BackupManager } from '../backup/BackupManager.js';
import { SyncStatusTracker } from '../sync/SyncStatusTracker.js';
import { CompositeKey, SyncStatusEnum } from '../../core/types/index.js';
import { BlockConverterService, ConversionContext } from '../markdown/block-converter.js';
import { ConversionOptions } from '../../core/models/conversion-mapping.js';
import { Logger } from '../../core/utils/logger.js';

export interface DatabaseUploadRequest {
  databaseId: string;
  markdownContent: string;
  filename?: string;
  filePath?: string; // 프로젝트 루트 기준 파일 경로
  propertyMappings?: Record<string, string>;
  validateOnly?: boolean;
  dryRun?: boolean;
  autoCreateProperties?: boolean; // 속성 자동 생성 여부
}

export interface DatabaseUploadResult {
  success: boolean;
  page?: DatabasePage;
  validationErrors: DatabaseValidationErrorCollection;
  dryRunPreview?: {
    properties: Record<string, any>;
    blocks: any[];
    validation: any;
  };
  metadata: {
    filename?: string;
    databaseId: string;
    uploadedAt?: Date;
    frontmatterProperties: number;
    contentBlocks: number;
    pageId?: string;
    notionUrl?: string | null;
  };
}

export interface DatabaseInspectionResult {
  schema: DatabaseSchema;
  stats: {
    totalProperties: number;
    propertyTypes: Record<string, number>;
    selectOptions: Record<string, string[]>;
    relationTargets: Record<string, string>;
  };
  suggestions: {
    propertyMappings: Record<string, string[]>;
    requiredProperties: string[];
    optionalProperties: string[];
  };
}

export class DatabaseService extends NotionClientService {
  private schemaCache: Map<string, DatabaseSchema> = new Map();
  private validationCache: Map<string, any> = new Map();

  // 전문 서비스 인스턴스
  private frontmatterManager: FrontmatterManager;
  private contentManager: ContentManager;
  private propertyMapper: PropertyMapper;
  private blockConverter: BlockConverterService;
  private backupManager: BackupManager;
  private syncTracker: SyncStatusTracker;

  constructor(options?: NotionClientOptions) {
    super(options);
    this.frontmatterManager = new FrontmatterManager();
    this.contentManager = new ContentManager();
    this.propertyMapper = new PropertyMapper();
    this.blockConverter = new BlockConverterService();
    this.backupManager = new BackupManager();
    this.syncTracker = new SyncStatusTracker(Logger.getInstance(), this.backupManager);
  }

  /**
   * Enhanced property processing based on reference patterns
   */
  private processRelationProperties(
    properties: Record<string, any>,
    schema: DatabaseSchema
  ): Record<string, any> {
    const processedProperties: Record<string, any> = {};

    for (const [key, value] of Object.entries(properties)) {
      const property = schema.getPropertyByName(key);

      if (property && property.type === 'relation') {
        // Handle relation properties (based on reference pattern)
        if (Array.isArray(value)) {
          // Array of page IDs
          processedProperties[key] = {
            relation: value.map((id: string) => ({ id })),
          };
        } else if (typeof value === 'string') {
          // Single page ID
          processedProperties[key] = {
            relation: [{ id: value }],
          };
        } else {
          processedProperties[key] = value;
        }
      } else {
        processedProperties[key] = value;
      }
    }

    return processedProperties;
  }

  /**
   * Update page relation properties (based on reference pattern)
   */
  public async updatePageRelations(
    pageId: string,
    relations: Record<string, string | string[]>
  ): Promise<NotionResponse<any>> {
    try {
      const processedRelations: Record<string, any> = {};

      for (const [propertyName, relatedIds] of Object.entries(relations)) {
        if (Array.isArray(relatedIds)) {
          processedRelations[propertyName] = {
            relation: relatedIds.map(id => ({ id })),
          };
        } else {
          processedRelations[propertyName] = {
            relation: [{ id: relatedIds }],
          };
        }
      }

      const updateResponse = await this.client.pages.update({
        page_id: pageId,
        properties: processedRelations,
      });

      return {
        success: true,
        data: updateResponse,
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to update page relations: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }


  /**
   * Get database schema information with enhanced dataSources support
   */
  public async getDatabaseSchema(databaseId: string): Promise<NotionResponse<DatabaseSchema>> {
    try {
      console.log('Retrieving database schema', { databaseId });

      // First, retrieve database metadata
      const response = await this.client.databases.retrieve({
        database_id: databaseId,
      });

      console.log('Database schema retrieved', {
        title: (response as any).title,
        propertyCount: Object.keys((response as any).properties || {}).length,
        dataSourcesCount: ((response as any).data_sources || []).length,
      });

      // Enhanced: Get detailed properties via dataSources if available
      let detailedSchema = response;
      if ((response as any).data_sources && (response as any).data_sources.length > 0) {
        try {
          const dataSourceId = (response as any).data_sources[0].id;
          console.log('Retrieving detailed properties from dataSource', { dataSourceId });

          const dataSourceResponse = await this.client.dataSources.retrieve({
            data_source_id: dataSourceId,
          });

          // Merge database metadata with detailed properties
          detailedSchema = {
            ...response,
            properties: dataSourceResponse.properties || (response as any).properties,
          } as any;

          console.log('Enhanced schema with dataSources', {
            enhancedPropertyCount: Object.keys(dataSourceResponse.properties || {}).length,
          });
        } catch (dataSourceError) {
          console.log('Failed to retrieve dataSources, using basic properties', {
            error: dataSourceError instanceof Error ? dataSourceError.message : 'Unknown error'
          });
          // Fallback to basic database properties
        }
      }

      // Convert API response to DatabaseSchema
      const schema = DatabaseSchema.fromNotionResponse(detailedSchema);

      return {
        success: true,
        data: schema,
      };
    } catch (error) {
      console.error('Failed to retrieve database schema', {
        databaseId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Upload markdown content to database with optional sync tracking
   */
  public async uploadToDatabase(request: DatabaseUploadRequest & {
    dataSourceId?: string;
    trackSync?: boolean;
    userInitiated?: boolean;
  }): Promise<DatabaseUploadResult & { syncId?: string }> {
    const errors = new DatabaseValidationErrorCollection();
    const startTime = Date.now();

    try {
      // Step 1: Get and validate database schema
      const schemaResponse = await this.getDatabaseSchema(request.databaseId);
      if (!schemaResponse.success) {
        errors.add(DatabaseValidationError.apiError(
          `Failed to fetch database schema: ${schemaResponse.error}`,
          'get_database_schema',
          { databaseId: request.databaseId }
        ));
        return this.createFailureResult(request, errors);
      }

      let schema = schemaResponse.data as DatabaseSchema;
      this.schemaCache.set(request.databaseId, schema);

      // Step 2: Frontmatter 처리 (FrontmatterManager 사용)
      const frontmatterResult = this.frontmatterManager.processMarkdown(
        request.markdownContent,
        request.filename,
        request.filePath
      );

      const frontmatter = frontmatterResult.frontmatter;

      if (!frontmatterResult.isValid) {
        for (const error of frontmatterResult.errors) {
          errors.add(DatabaseValidationError.frontmatterError(error, request.filename));
        }
      }

      // Step 3: Ensure required properties exist (if auto-create is enabled)
      if (request.autoCreateProperties !== false) { // 기본적으로 true
        const requiredProperties = [
          { name: 'file_path', type: 'rich_text' }
        ];

        // 제목 속성이 frontmatter에 있지만 스키마에 없는 경우 처리
        const frontmatterData = frontmatter.getProperties();
        const titleKey = this.frontmatterManager.findTitleKey(frontmatter);
        const hasTitle = titleKey !== null;

        if (hasTitle && !schema.getTitleProperty()) {
          requiredProperties.push({ name: '제목', type: 'title' });
        }

        const ensureResult = await this.ensureDatabaseProperties(request.databaseId, requiredProperties);
        if (!ensureResult.success) {
          console.warn('Failed to create missing properties:', ensureResult.error);
          // 속성 생성 실패는 경고로만 처리하고 계속 진행
        } else {
          // 스키마 캐시 무효화하여 새로 고침
          this.schemaCache.delete(request.databaseId);
          const updatedSchemaResponse = await this.getDatabaseSchema(request.databaseId);
          if (updatedSchemaResponse.success) {
            const updatedSchema = updatedSchemaResponse.data as DatabaseSchema;
            this.schemaCache.set(request.databaseId, updatedSchema);
            // 업데이트된 스키마 사용
            schema = updatedSchema;
          }
        }
      }

      // Step 4: PropertyMapper를 사용한 속성 매핑
      const propertyMappingResult = this.propertyMapper.mapProperties(frontmatter, schema);

      // 매핑 결과의 오류와 경고 처리
      for (const error of propertyMappingResult.errors) {
        errors.add(DatabaseValidationError.propertyError('', error, {
          filename: request.filename,
          databaseId: request.databaseId
        }));
      }

      // 사용자 정의 매핑 적용 (자동 매핑 재정의)
      if (request.propertyMappings) {
        for (const [frontmatterKey, databaseProperty] of Object.entries(request.propertyMappings)) {
          frontmatter.setPropertyMapping(frontmatterKey, databaseProperty);
        }
      }

      // Step 5: 매핑된 속성을 데이터베이스 속성으로 변환
      const databaseProperties = propertyMappingResult.mappedProperties;

      // Step 6: Validate against schema
      const schemaValidation = schema.validatePropertyValues(databaseProperties);
      if (!schemaValidation.isValid) {
        for (const error of schemaValidation.errors) {
          errors.add(DatabaseValidationError.propertyError('', error, {
            filename: request.filename,
            databaseId: request.databaseId,
          }));
        }
      }

      // Add warnings for extra/missing properties
      if (schemaValidation.extraProperties) {
        for (const propName of schemaValidation.extraProperties) {
          const propValue = frontmatter.getProperty(propName);

          // Check if the property value has an obviously invalid type
          if (this.hasSuspiciousTypeValue(propValue)) {
            errors.add(DatabaseValidationError.valueError(
              propName,
              propValue,
              'compatible type',
              { filename: request.filename, databaseId: request.databaseId }
            ));
          } else {
            errors.add(DatabaseValidationError.unknownPropertyWarning(
              propName,
              schema.getPropertyNames(),
              { filename: request.filename }
            ));
          }
        }
      }

      if (schemaValidation.missingProperties) {
        for (const propName of schemaValidation.missingProperties) {
          errors.add(DatabaseValidationError.propertyError(
            propName,
            'required property is missing',
            { filename: request.filename },
            [{
              title: 'Add Missing Property',
              description: `Add '${propName}' to frontmatter`,
              action: 'add_property',
              example: `${propName.toLowerCase().replace(/\s+/g, '_')}: "value"`,
              autoFixable: false,
            }]
          ));
        }
      }

      // Step 7: ContentManager를 사용한 콘텐츠 변환
      const contentWithoutFrontmatter = this.frontmatterManager.removeFromMarkdown(request.markdownContent);
      const contentResult = this.contentManager.processMarkdown(contentWithoutFrontmatter);

      if (!contentResult.isValid) {
        for (const error of contentResult.errors) {
          errors.add(DatabaseValidationError.apiError(
            `Content processing error: ${error}`,
            'process_content',
            { filename: request.filename }
          ));
        }
      }

      const blocks = contentResult.blocks;

      // Step 8: Handle validation-only or dry-run requests
      if (request.validateOnly || request.dryRun) {
        return {
          success: !errors.hasErrors(),
          validationErrors: errors,
          dryRunPreview: request.dryRun ? {
            properties: databaseProperties,
            blocks,
            validation: {
              frontmatter: frontmatterResult,
              schema: schemaValidation,
              propertyMapping: propertyMappingResult,
              content: contentResult
            }
          } : undefined,
          metadata: {
            filename: request.filename,
            databaseId: request.databaseId,
            frontmatterProperties: Object.keys(propertyMappingResult.mappedProperties).length,
            contentBlocks: contentResult.stats.totalBlocks,
          },
        };
      }

      // Step 9: Stop if there are validation errors
      if (errors.hasErrors()) {
        return this.createFailureResult(request, errors);
      }

      // Step 10: Create the page in database
      const createRequest: PageCreateRequest = {
        parent: {
          type: 'database_id',
          database_id: request.databaseId,
        },
        properties: databaseProperties,
        children: blocks,
      };

      const createResponse = await this.createPage(createRequest);
      if (!createResponse.success) {
        errors.add(DatabaseValidationError.apiError(
          `Failed to create database page: ${createResponse.error}`,
          'create_page',
          {
            filename: request.filename,
            databaseId: request.databaseId,
          }
        ));
        return this.createFailureResult(request, errors);
      }

      // Step 11: Create DatabasePage object
      const databasePage = DatabasePage.fromNotionPage(
        createResponse.data!,
        request.databaseId,
        schema
      );
      databasePage.setFrontmatterProperties(frontmatter);

      // Step 12: Page ID를 frontmatter에 자동 추가
      const pageId = createResponse.data!.metadata.id;
      this.frontmatterManager.updateSyncMetadata(
        frontmatter,
        pageId,
        new Date() // last_modified
      );

      // Optional sync tracking for successful uploads
      let syncId: string | undefined = undefined;
      if (request.trackSync && request.dataSourceId) {
        try {
          const syncResult = await this.syncTracker.initiate({
            schemaId: request.databaseId,
            dataSourceId: request.dataSourceId,
            userInitiated: request.userInitiated || false,
            autoBackup: true // Enable backup for uploads
          });
          syncId = syncResult.syncId;

          await this.syncTracker.updateStatus(syncId, {
            status: SyncStatusEnum.COMPLETED
          });
        } catch (syncError) {
          console.warn('Sync tracking failed during upload:', syncError);
        }
      }

      return {
        success: true,
        page: databasePage,
        validationErrors: errors,
        syncId,
        metadata: {
          filename: request.filename,
          databaseId: request.databaseId,
          uploadedAt: new Date(),
          frontmatterProperties: Object.keys(propertyMappingResult.mappedProperties).length,
          contentBlocks: contentResult.stats.totalBlocks,
          pageId, // page ID 추가
          notionUrl: this.frontmatterManager.generateNotionUrl(pageId), // Notion URL 추가
        },
      };

    } catch (error) {
      errors.add(DatabaseValidationError.apiError(
        `Unexpected error during upload: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'upload_to_database',
        {
          filename: request.filename,
          databaseId: request.databaseId,
        },
        error instanceof Error ? error : undefined
      ));

      return this.createFailureResult(request, errors);
    }
  }

  /**
   * Update database properties (supports both dataSources and direct database API)
   */
  public async updateDatabaseProperties(
    databaseId: string,
    properties: Record<string, any>
  ): Promise<NotionResponse<any>> {
    try {
      // First try to get database info to check for dataSources
      const databaseResponse = await this.client.databases.retrieve({
        database_id: databaseId,
      });

      const dataSources = (databaseResponse as any).data_sources;

      if (dataSources && dataSources.length > 0) {
        // Use dataSources API if available (new databases)
        const dataSourceId = dataSources[0].id;
        console.log('Updating properties via dataSource', { dataSourceId, properties });

        const updateResponse = await this.client.dataSources.update({
          data_source_id: dataSourceId,
          properties,
        });

        return {
          success: true,
          data: updateResponse,
        };
      } else {
        // For legacy databases without dataSources, we cannot add properties dynamically
        console.log('Cannot add properties to legacy database without dataSources', { databaseId });

        return {
          success: false,
          error: 'This database does not support dynamic property creation. Please add properties manually in Notion.',
        };
      }
    } catch (error) {
      return {
        success: false,
        error: `Failed to update database properties: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * 동적으로 속성을 데이터베이스에 추가
   */
  public async ensureDatabaseProperties(
    databaseId: string,
    requiredProperties: Array<{name: string, type: string}>
  ): Promise<NotionResponse<any>> {
    try {
      const schemaResponse = await this.getDatabaseSchema(databaseId);
      if (!schemaResponse.success) {
        return {
          success: false,
          error: `Failed to get database schema: ${schemaResponse.error}`,
        };
      }

      const schema = schemaResponse.data as DatabaseSchema;
      const existingProperties = schema.getProperties();
      const missingProperties: Record<string, any> = {};

      // 필요한 속성 중 없는 것들 찾기
      for (const requiredProp of requiredProperties) {
        const exists = existingProperties.find(prop => prop.name === requiredProp.name);
        if (!exists) {
          console.log(`Creating missing property: ${requiredProp.name} (${requiredProp.type})`);

          // 속성 타입에 따른 설정 생성
          missingProperties[requiredProp.name] = this.createPropertyConfig(requiredProp.type);
        }
      }

      // 새 속성이 있으면 데이터베이스에 추가
      if (Object.keys(missingProperties).length > 0) {
        console.log('Adding new properties to database:', Object.keys(missingProperties));
        return await this.updateDatabaseProperties(databaseId, missingProperties);
      }

      return { success: true, data: 'No new properties needed' };

    } catch (error) {
      return {
        success: false,
        error: `Failed to ensure database properties: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  /**
   * 속성 타입에 따른 설정 객체 생성
   */
  private createPropertyConfig(propertyType: string): any {
    switch (propertyType) {
      case 'rich_text':
        return { rich_text: {} };
      case 'title':
        return { title: {} };
      case 'number':
        return { number: { format: 'number' } };
      case 'select':
        return { select: { options: [] } };
      case 'multi_select':
        return { multi_select: { options: [] } };
      case 'date':
        return { date: {} };
      case 'checkbox':
        return { checkbox: {} };
      case 'url':
        return { url: {} };
      case 'email':
        return { email: {} };
      case 'phone_number':
        return { phone_number: {} };
      case 'files':
        return { files: {} };
      case 'relation':
        // 관계 속성은 추가 매개변수가 필요하므로 기본 설정으로는 생성하지 않음
        throw new Error('Relation properties require additional configuration');
      default:
        return { rich_text: {} }; // 기본값으로 rich_text 사용
    }
  }

  /**
   * Create relation property (based on reference patterns)
   */
  public async createRelationProperty(
    databaseId: string,
    propertyName: string,
    targetDataSourceId: string,
    syncedPropertyName?: string
  ): Promise<NotionResponse<any>> {
    const relationProperty = {
      [propertyName]: {
        relation: {
          data_source_id: targetDataSourceId,
          type: 'dual_property',
          dual_property: {
            synced_property_name: syncedPropertyName || `related_to_${propertyName.toLowerCase()}`,
          },
        },
      },
    };

    return this.updateDatabaseProperties(databaseId, relationProperty);
  }

  /**
   * Inspect database schema and provide suggestions
   */
  public async inspectDatabase(databaseId: string): Promise<NotionResponse<DatabaseInspectionResult>> {
    try {
      // Get database schema
      const schemaResponse = await this.getDatabaseSchema(databaseId);
      if (!schemaResponse.success) {
        return {
          success: false,
          error: `Failed to fetch database schema: ${schemaResponse.error}`,
        };
      }

      const schema = schemaResponse.data as DatabaseSchema;
      this.schemaCache.set(databaseId, schema);

      // Collect statistics
      const properties = schema.getProperties();
      const propertyTypes: Record<string, number> = {};
      const selectOptions: Record<string, string[]> = {};
      const relationTargets: Record<string, string> = {};

      for (const property of properties) {
        propertyTypes[property.type] = (propertyTypes[property.type] || 0) + 1;

        if (property.type === 'select' || property.type === 'multi_select') {
          const options = property.config?.options || [];
          selectOptions[property.name] = options.map(opt => opt.name);
        }

        if (property.type === 'relation' && property.config?.relation?.database_id) {
          relationTargets[property.name] = property.config.relation.database_id;
        }
      }

      // Generate suggestions
      const requiredProperties = properties
        .filter(prop => prop.type === 'title')
        .map(prop => prop.name);

      const optionalProperties = properties
        .filter(prop => prop.type !== 'title')
        .map(prop => prop.name);

      const result: DatabaseInspectionResult = {
        schema,
        stats: {
          totalProperties: properties.length,
          propertyTypes,
          selectOptions,
          relationTargets,
        },
        suggestions: {
          propertyMappings: {},
          requiredProperties,
          optionalProperties,
        },
      };

      return { success: true, data: result };

    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Validate frontmatter against database schema with sync tracking
   */
  public async validateFrontmatter(
    databaseId: string,
    yamlContent: string,
    filename?: string,
    options: {
      dataSourceId?: string;
      trackSync?: boolean;
      userInitiated?: boolean;
    } = {}
  ): Promise<NotionResponse<DatabaseValidationErrorCollection & { syncId?: string }>> {
    try {
      // Get schema
      const schema = await this.getOrFetchSchema(databaseId);
      if (!schema) {
        const errors = new DatabaseValidationErrorCollection();
        errors.add(DatabaseValidationError.schemaError(
          `Failed to fetch database schema for ${databaseId}`,
          { databaseId, filename }
        ));
        return { success: false, data: errors };
      }

      const errors = new DatabaseValidationErrorCollection();

      // FrontmatterManager를 사용하여 frontmatter 처리
      const frontmatterResult = this.frontmatterManager.processFrontmatter(yamlContent, filename);
      const frontmatter = frontmatterResult.frontmatter;
      if (!frontmatterResult.isValid) {
        for (const error of frontmatterResult.errors) {
          errors.add(DatabaseValidationError.frontmatterError(error, filename));
        }
      }

      // PropertyMapper를 사용한 속성 매핑
      const propertyMappingResult = this.propertyMapper.mapProperties(frontmatter, schema);

      // 매핑 결과의 오류 처리
      for (const error of propertyMappingResult.errors) {
        errors.add(DatabaseValidationError.propertyError('', error, { filename, databaseId }));
      }

      const databaseProperties = propertyMappingResult.mappedProperties;
      const schemaValidation = schema.validatePropertyValues(databaseProperties);

      if (!schemaValidation.isValid) {
        for (const error of schemaValidation.errors) {
          errors.add(DatabaseValidationError.propertyError('', error, { filename, databaseId }));
        }
      }

      // Add errors for missing required properties
      if (schemaValidation.missingProperties) {
        for (const propName of schemaValidation.missingProperties) {
          errors.add(DatabaseValidationError.propertyError(
            propName,
            'required property is missing',
            { filename, databaseId },
            [{
              title: 'Add Missing Property',
              description: `Add '${propName}' to frontmatter`,
              action: 'add_property',
              example: `${propName.toLowerCase().replace(/\s+/g, '_')}: "value"`,
              autoFixable: false,
            }]
          ));
        }
      }

      // Add warnings for extra properties
      if (schemaValidation.extraProperties) {
        // Create reverse mapping to get original property names
        const propertyMappings = frontmatter.getPropertyMappings();
        const reverseMapping: Record<string, string> = {};
        for (const [originalName, mappedName] of Object.entries(propertyMappings)) {
          reverseMapping[mappedName] = originalName;
        }

        for (const mappedPropName of schemaValidation.extraProperties) {
          // Use original property name if available, otherwise use mapped name
          const originalPropName = reverseMapping[mappedPropName] || mappedPropName;
          const propValue = frontmatter.getProperty(originalPropName);

          // Check if the property value has an obviously invalid type
          if (this.hasSuspiciousTypeValue(propValue)) {
            errors.add(DatabaseValidationError.valueError(
              originalPropName,
              propValue,
              'compatible type',
              { filename, databaseId }
            ));
          } else {
            errors.add(DatabaseValidationError.unknownPropertyWarning(
              originalPropName,
              schema.getPropertyNames(),
              { filename, databaseId }
            ));
          }
        }
      }

      // Optional sync tracking
      let syncId: string | undefined = undefined;
      if (options.trackSync && options.dataSourceId) {
        try {
          const syncResult = await this.syncTracker.initiate({
            schemaId: databaseId,
            dataSourceId: options.dataSourceId,
            userInitiated: options.userInitiated || false,
            autoBackup: false // Validation only
          });
          syncId = syncResult.syncId;

          // Update sync status based on validation results
          await this.syncTracker.updateStatus(syncId, {
            status: errors.hasErrors() ?
              SyncStatusEnum.FAILED :
              SyncStatusEnum.COMPLETED,
            errorMessage: errors.hasErrors() ?
              `Validation failed with ${errors.getCount('error')} errors` : undefined
          });
        } catch (syncError) {
          // Log sync error but don't fail validation
          console.warn('Sync tracking failed during validation:', syncError);
        }
      }

      return {
        success: true,
        data: Object.assign(errors, { syncId })
      };

    } catch (error) {
      const errors = new DatabaseValidationErrorCollection();
      errors.add(DatabaseValidationError.apiError(
        `Error during validation: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'validate_frontmatter',
        { databaseId, filename },
        error instanceof Error ? error : undefined
      ));

      return { success: false, data: errors };
    }
  }

  /**
   * Generate test markdown files for database
   */
  public async generateTestData(
    databaseId: string,
    scenarios: string[] = ['valid', 'warning', 'error']
  ): Promise<NotionResponse<Array<{ filename: string; content: string; scenario: string }>>> {
    try {
      const schema = await this.getOrFetchSchema(databaseId);
      if (!schema) {
        return {
          success: false,
          error: `Failed to fetch database schema for ${databaseId}`,
        };
      }

      const testFiles: Array<{ filename: string; content: string; scenario: string }> = [];

      for (const scenario of scenarios) {
        const filename = `test-${scenario}-${Date.now()}.md`;
        let frontmatterYaml = '';

        switch (scenario) {
          case 'valid':
            frontmatterYaml = this.generateValidFrontmatter(schema);
            break;
          case 'warning':
            frontmatterYaml = this.generateWarningFrontmatter(schema);
            break;
          case 'error':
            frontmatterYaml = this.generateErrorFrontmatter();
            break;
          default:
            frontmatterYaml = this.generateValidFrontmatter(schema);
        }

        const content = `---\n${frontmatterYaml}\n---\n\n# Test Content\n\nThis is test content for scenario: ${scenario}`;

        testFiles.push({ filename, content, scenario });
      }

      return { success: true, data: testFiles };

    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Get cached schema or fetch from API
   */
  private async getOrFetchSchema(databaseId: string): Promise<DatabaseSchema | null> {
    // Check cache first
    if (this.schemaCache.has(databaseId)) {
      return this.schemaCache.get(databaseId)!;
    }

    // Fetch from API
    const response = await this.getDatabaseSchema(databaseId);
    if (!response.success) {
      return null;
    }

    const schema = response.data as DatabaseSchema;
    this.schemaCache.set(databaseId, schema);
    return schema;
  }




  /**
   * Generate valid test frontmatter
   */
  private generateValidFrontmatter(schema: DatabaseSchema): string {
    const lines: string[] = [];
    const properties = schema.getProperties();

    for (const property of properties.slice(0, 5)) { // Limit to first 5 properties
      let value: string;

      switch (property.type) {
        case 'title':
          value = '"Test Page Title"';
          break;
        case 'rich_text':
          value = '"Sample text content"';
          break;
        case 'number':
          value = '42';
          break;
        case 'checkbox':
          value = 'true';
          break;
        case 'select': {
          const options = property.config?.options;
          value = options && options.length > 0 ? `"${options[0].name}"` : '"Option 1"';
          break;
        }
        case 'multi_select': {
          const multiOptions = property.config?.options;
          value = multiOptions && multiOptions.length > 0
            ? `["${multiOptions[0].name}"]`
            : '["Tag1", "Tag2"]';
          break;
        }
        case 'date':
          value = '"2025-12-31"';
          break;
        case 'url':
          value = '"https://example.com"';
          break;
        case 'email':
          value = '"test@example.com"';
          break;
        default:
          continue; // Skip complex or read-only properties
      }

      const key = property.name.toLowerCase().replace(/\s+/g, '_');
      lines.push(`${key}: ${value}`);
    }

    return lines.join('\n');
  }

  /**
   * Generate frontmatter that triggers warnings
   */
  private generateWarningFrontmatter(schema: DatabaseSchema): string {
    const validLines = this.generateValidFrontmatter(schema).split('\n').slice(0, 2);
    validLines.push('unknown_property: "This property does not exist in schema"');
    validLines.push('another_unknown: "Another unknown property"');

    return validLines.join('\n');
  }

  /**
   * Generate invalid frontmatter that triggers errors
   */
  private generateErrorFrontmatter(): string {
    return `title: # Missing title value
invalid_yaml: [unclosed array
malformed: {broken: object
empty_required: ""`;
  }

  /**
   * Check if a value has an obviously invalid type for any Notion property
   */
  private hasInvalidTypeForAnyProperty(value: any): boolean {
    // Complex objects (except arrays) are generally invalid
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      return true;
    }

    // Empty arrays are often invalid (except for multi_select)
    if (Array.isArray(value) && value.length === 0) {
      return true;
    }

    // Arrays with non-primitive values are invalid
    if (Array.isArray(value)) {
      return value.some(item => typeof item === 'object' && item !== null);
    }

    // Functions are invalid
    if (typeof value === 'function') {
      return true;
    }

    // Undefined values are invalid
    if (value === undefined) {
      return true;
    }

    return false;
  }

  /**
   * Check if a value is potentially problematic for common property types
   */
  private hasSuspiciousTypeValue(value: any): boolean {
    // Numbers in unknown properties are suspicious (could be select/multi_select)
    if (typeof value === 'number' && !Number.isNaN(value)) {
      return true;
    }

    return this.hasInvalidTypeForAnyProperty(value);
  }

  /**
   * Create failure result
   */
  private createFailureResult(
    request: DatabaseUploadRequest,
    errors: DatabaseValidationErrorCollection
  ): DatabaseUploadResult {
    return {
      success: false,
      validationErrors: errors,
      metadata: {
        filename: request.filename,
        databaseId: request.databaseId,
        frontmatterProperties: 0,
        contentBlocks: 0,
      },
    };
  }

  /**
   * Create database schema backup with automatic sync tracking
   */
  public async createSchemaBackup(
    databaseId: string,
    dataSourceId: string,
    options: {
      userInitiated?: boolean;
      includeProperties?: boolean;
      validateBackup?: boolean;
    } = {}
  ): Promise<NotionResponse<any>> {
    try {
      const compositeKey: CompositeKey = {
        schemaId: databaseId,
        dataSourceId: dataSourceId
      };

      // Check if backup already exists
      const existingBackup = await this.backupManager.getBackup(compositeKey);
      if (existingBackup.found) {
        return {
          success: false,
          error: 'Backup already exists for this schema'
        };
      }

      // Get current schema data
      const schemaResponse = await this.getDatabaseSchema(databaseId);
      if (!schemaResponse.success) {
        return {
          success: false,
          error: `Failed to fetch schema: ${schemaResponse.error}`
        };
      }

      const schema = schemaResponse.data as DatabaseSchema;
      const schemaData = {
        id: databaseId,
        dataSourceId: dataSourceId,
        title: schema.title || 'Database Schema',
        properties: schema.getProperties().reduce((acc, prop) => {
          acc[prop.name] = {
            type: prop.type,
            config: prop.config || {}
          };
          return acc;
        }, {} as Record<string, any>),
        retrieved_at: new Date().toISOString()
      };

      // Create backup
      const backupResult = await this.backupManager.createBackup(
        compositeKey,
        schemaData,
        {
          validateBeforeBackup: options.validateBackup !== false,
          includeMetadata: true
        }
      );

      if (!backupResult.success) {
        return {
          success: false,
          error: `Backup creation failed: ${backupResult.error}`
        };
      }

      // Track sync operation
      await this.syncTracker.initiate({
        schemaId: databaseId,
        dataSourceId: dataSourceId,
        userInitiated: options.userInitiated || false,
        autoBackup: false // Already created backup
      });

      return {
        success: true,
        data: {
          backupId: backupResult.backupId,
          compositeKey: `${databaseId}:${dataSourceId}`,
          createdAt: new Date()
        }
      };

    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Verify database schema backup integrity
   */
  public async verifySchemaBackup(
    databaseId: string,
    dataSourceId: string,
    options: {
      compareWithLive?: boolean;
      checkProperties?: boolean;
    } = {}
  ): Promise<NotionResponse<any>> {
    try {
      const compositeKey: CompositeKey = {
        schemaId: databaseId,
        dataSourceId: dataSourceId
      };

      const backupResult = await this.backupManager.getBackup(compositeKey);
      if (!backupResult.found) {
        return {
          success: false,
          error: 'No backup found for this schema'
        };
      }

      const backup = backupResult.backup!;
      const validationResults = {
        backupExists: true,
        dataIntegrity: true,
        liveComparison: null as any,
        propertiesMatch: null as any
      };

      // Basic integrity check
      if (!backup.schemaData || typeof backup.schemaData !== 'object') {
        validationResults.dataIntegrity = false;
      }

      // Compare with live schema if requested
      if (options.compareWithLive) {
        const liveSchemaResponse = await this.getDatabaseSchema(databaseId);
        if (liveSchemaResponse.success) {
          const liveSchema = liveSchemaResponse.data as DatabaseSchema;
          const liveProperties = liveSchema.getProperties();
          const backupProperties = backup.schemaData.properties || {};

          validationResults.liveComparison = {
            propertiesCount: {
              live: liveProperties.length,
              backup: Object.keys(backupProperties).length
            },
            matches: liveProperties.length === Object.keys(backupProperties).length
          };
        }
      }

      return {
        success: true,
        data: validationResults
      };

    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get backup manager instance for direct access
   */
  public getBackupManager(): BackupManager {
    return this.backupManager;
  }

  /**
   * Get sync tracker instance for direct access
   */
  public getSyncTracker(): SyncStatusTracker {
    return this.syncTracker;
  }

  /**
   * Clear schema cache
   */
  public clearCache(): void {
    this.schemaCache.clear();
    this.validationCache.clear();
  }

  /**
   * Get cache statistics
   */
  public getCacheStats(): { schemas: number; validations: number } {
    return {
      schemas: this.schemaCache.size,
      validations: this.validationCache.size,
    };
  }

  /**
   * 업로드 후 마크다운 파일에 page ID 업데이트
   */
  public updateMarkdownWithPageId(
    markdownContent: string,
    pageId: string,
    filePath?: string
  ): {
    updatedContent: string;
    pageId: string;
    notionUrl: string | null;
    syncMetadata: {
      hasPageId: boolean;
      isLinkedToNotion: boolean;
      lastSynced: string;
    };
  } {
    const updatedContent = this.frontmatterManager.updatePageIdInMarkdown(markdownContent, pageId);
    const notionUrl = this.frontmatterManager.generateNotionUrl(pageId);

    // 업데이트된 frontmatter 확인
    const frontmatter = FrontmatterProperties.fromMarkdown(updatedContent);
    const syncStatus = this.frontmatterManager.checkSyncStatus(frontmatter);

    return {
      updatedContent,
      pageId,
      notionUrl,
      syncMetadata: {
        hasPageId: syncStatus.hasPageId,
        isLinkedToNotion: syncStatus.isLinkedToNotion,
        lastSynced: new Date().toISOString()
      }
    };
  }

  /**
   * 기존 page ID로 페이지 업데이트 (동기화)
   */
  public async syncWithExistingPage(
    markdownContent: string,
    filename?: string,
    filePath?: string
  ): Promise<{
    success: boolean;
    action: 'create' | 'update' | 'skip';
    pageId?: string;
    notionUrl?: string | null;
    error?: string;
  }> {
    try {
      const frontmatter = FrontmatterProperties.fromMarkdown(markdownContent);
      const syncStatus = this.frontmatterManager.checkSyncStatus(frontmatter);

      if (!syncStatus.hasPageId) {
        return {
          success: false,
          action: 'skip',
          error: 'No page ID found in frontmatter. Use regular upload instead.'
        };
      }

      const pageId = syncStatus.pageId!;

      // 기존 페이지가 존재하는지 확인
      try {
        const pageResponse = await this.client.pages.retrieve({ page_id: pageId });

        if (pageResponse) {
          // 페이지가 존재하면 업데이트
          // TODO: 페이지 업데이트 로직 구현
          return {
            success: true,
            action: 'update',
            pageId,
            notionUrl: this.frontmatterManager.generateNotionUrl(pageId)
          };
        }
      } catch (pageError) {
        // 페이지가 존재하지 않으면 새로 생성 필요
        return {
          success: false,
          action: 'create',
          error: `Page ${pageId} not found. Consider creating a new page.`
        };
      }

      return {
        success: false,
        action: 'skip',
        error: 'Unexpected sync state'
      };

    } catch (error) {
      return {
        success: false,
        action: 'skip',
        error: `Sync failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Notion에서 마크다운으로 다운로드 (page ID 기반)
   */
  public async downloadFromNotion(
    pageId: string,
    includeMetadata: boolean = true
  ): Promise<{
    success: boolean;
    content?: string;
    markdownContent?: string;
    frontmatter?: FrontmatterProperties;
    metadata?: {
      title: string;
      lastModified: Date;
      pageId: string;
      notionUrl: string;
      contentBlocks: number;
    };
    error?: string;
  }> {
    try {
      // 페이지 정보 가져오기
      const pageResponse = await this.client.pages.retrieve({ page_id: pageId });

      if (!pageResponse) {
        return {
          success: false,
          error: `Page ${pageId} not found`
        };
      }

      // 페이지 블록 가져오기
      const blocksResponse = await this.client.blocks.children.list({
        block_id: pageId
      });

      // Notion 블록을 마크다운 요소로 변환
      const markdownElements = this.blockConverter.convertToMarkdownElements(blocksResponse.results);

      // 마크다운 요소를 텍스트로 변환 (간단한 변환)
      const markdownContent = markdownElements.map(element => {
        if (element.type === 'heading') {
          const level = '#'.repeat(element.level || 1);
          return `${level} ${element.content}`;
        } else if (element.type === 'paragraph') {
          return element.content;
        } else if (element.type === 'list_item') {
          return `- ${element.content}`;
        }
        return element.content || '';
      }).join('\n\n');

      console.log(`📊 블록 변환 완료: ${markdownElements.length}개 요소 처리`);

      // 페이지 제목 추출
      let pageTitle = 'Downloaded Page';
      if (pageResponse && 'properties' in pageResponse && pageResponse.properties) {
        const titleProperty = Object.values(pageResponse.properties).find((prop: any) => prop.type === 'title') as any;
        if (titleProperty && titleProperty.title && titleProperty.title.length > 0) {
          pageTitle = titleProperty.title.map((t: any) => t.plain_text || t.text?.content || '').join('');
        }
      }

      // Frontmatter 생성
      const frontmatter = new FrontmatterProperties();
      frontmatter.setProperty('title', pageTitle);

      if (includeMetadata) {
        // 메타데이터 추가
        this.frontmatterManager.updateSyncMetadata(
          frontmatter,
          pageId,
          new Date()
        );
      }

      // 완전한 마크다운 콘텐츠 생성
      const yamlContent = frontmatter.toYaml();
      const fullMarkdownContent = `---\n${yamlContent}\n---\n\n${markdownContent}`;

      return {
        success: true,
        content: fullMarkdownContent,
        markdownContent: fullMarkdownContent,
        frontmatter,
        metadata: {
          title: pageTitle,
          lastModified: new Date(),
          pageId,
          notionUrl: this.frontmatterManager.generateNotionUrl(pageId)!,
          contentBlocks: blocksResponse.results.length
        }
      };

    } catch (error) {
      return {
        success: false,
        error: `Download failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * 지원하는 Notion 블록 타입 목록 반환
   */
  public getSupportedBlockTypes(): string[] {
    return ['paragraph', 'heading_1', 'heading_2', 'heading_3', 'bulleted_list_item', 'numbered_list_item'];
  }

  /**
   * 블록 배열에서 미지원 타입 찾기
   */
  public getUnsupportedBlockTypes(blocks: any[]): string[] {
    const supportedTypes = this.getSupportedBlockTypes();
    const usedTypes = [...new Set(blocks.map(block => block.type))];
    return usedTypes.filter(type => !supportedTypes.includes(type));
  }

  /**
   * 블록 변환기 정보 반환
   */
  public getBlockConverterInfo(): Array<{
    types: string[];
    description: string;
    converter: string;
  }> {
    return [{
      types: this.getSupportedBlockTypes(),
      description: 'Basic Notion block converter',
      converter: 'BlockConverterService'
    }];
  }

  /**
   * 블록 변환 통계 생성
   */
  public generateBlockConversionStats(blocks: any[]): {
    totalBlocks: number;
    convertedBlocks: number;
    skippedBlocks: number;
    unsupportedTypes: string[];
    conversionRate: number;
  } {
    const supportedTypes = this.getSupportedBlockTypes();
    const convertedBlocks = blocks.filter(block => supportedTypes.includes(block.type));
    const unsupportedTypes = this.getUnsupportedBlockTypes(blocks);

    return {
      totalBlocks: blocks.length,
      convertedBlocks: convertedBlocks.length,
      skippedBlocks: blocks.length - convertedBlocks.length,
      unsupportedTypes,
      conversionRate: blocks.length > 0 ? (convertedBlocks.length / blocks.length) * 100 : 0
    };
  }
}

export default DatabaseService;