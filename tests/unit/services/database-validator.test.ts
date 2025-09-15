import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  DatabaseValidator,
  DatabaseValidationOptions,
  DatabaseValidationContext,
  DatabaseValidationResult
} from '../../../lib/notion-markdown/services/database/DatabaseValidator.js';
import { APIConfig } from '../../../lib/notion-markdown/core/models/api-config.js';
import { DatabaseSchema } from '../../../lib/notion-markdown/core/models/DatabaseSchema.js';
import { FrontmatterProperties } from '../../../lib/notion-markdown/core/models/FrontmatterProperties.js';
import { DatabaseService } from '../../../lib/notion-markdown/services/database/DatabaseService.js';
import { PropertyValue } from '../../../lib/notion-markdown/core/models/PropertyValue.js';

/**
 * Unit Tests for DatabaseValidator
 *
 * Tests database validation functionality with comprehensive TDD coverage
 */

// Mock dependencies
vi.mock('../../../lib/notion-markdown/services/database/DatabaseService.js');
vi.mock('../../../lib/notion-markdown/core/models/api-config.js');
vi.mock('../../../lib/notion-markdown/core/models/FrontmatterProperties.js');
vi.mock('../../../lib/notion-markdown/core/models/PropertyValue.js');

describe('DatabaseValidator', () => {
  let validator: DatabaseValidator;
  let mockConfig: any;
  let mockDatabaseService: any;
  let testSchema: DatabaseSchema;

  beforeEach(() => {
    mockConfig = {
      getNotionConfig: vi.fn(() => ({
        apiKey: 'test-token',
        apiVersion: '2022-06-28',
        timeout: 30000,
        retryAttempts: 3,
        retryDelay: 1000,
      })),
      setNotionApiKey: vi.fn(),
    };

    mockDatabaseService = {
      getDatabaseSchema: vi.fn(),
    };

    // Mock APIConfig
    vi.mocked(APIConfig.fromEnvironment).mockReturnValue(mockConfig);
    vi.mocked(APIConfig.createTestConfig).mockReturnValue(mockConfig);

    // Mock DatabaseService
    vi.mocked(DatabaseService).mockImplementation(() => mockDatabaseService);

    testSchema = DatabaseSchema.createTestSchema();
    validator = new DatabaseValidator(mockConfig);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create instance with API config', () => {
      expect(validator).toBeInstanceOf(DatabaseValidator);
      expect(mockConfig.getNotionConfig).toHaveBeenCalled();
    });

    it('should initialize database service', () => {
      expect(DatabaseService).toHaveBeenCalledWith({
        apiKey: 'test-token',
        apiVersion: '2022-06-28',
        timeout: 30000,
        retryAttempts: 3,
        retryDelay: 1000,
      });
    });
  });

  describe('validateDatabaseUpload', () => {
    const validMarkdown = `---
title: "Test Page"
status: "In Progress"
priority: 3
completed: false
---

# Content

This is test content.`;

    beforeEach(() => {
      mockDatabaseService.getDatabaseSchema.mockResolvedValue({
        success: true,
        data: testSchema,
      });

      // Mock FrontmatterProperties
      const mockFrontmatter = {
        hasProperties: () => true,
        getProperties: () => ({ title: 'Test Page', status: 'In Progress' }),
        getPropertyMappings: () => ({}),
        setPropertyMapping: vi.fn(),
        toDatabaseProperties: () => ({ title: 'Test Page', status: 'In Progress' }),
        inferPropertyType: vi.fn(() => 'rich_text'),
        validate: () => ({ isValid: true, errors: [] }),
      };

      vi.mocked(FrontmatterProperties.fromMarkdown).mockReturnValue(mockFrontmatter as any);
      vi.mocked(FrontmatterProperties.extractYamlFromMarkdown).mockReturnValue('title: "Test"');
      vi.mocked(FrontmatterProperties.removeFrontmatterFromMarkdown).mockReturnValue('# Content\n\nThis is test content.');
      vi.mocked(FrontmatterProperties).mockImplementation(() => mockFrontmatter as any);

      // Mock DatabaseSchema.fromNotionResponse
      vi.spyOn(DatabaseSchema, 'fromNotionResponse').mockReturnValue(testSchema);

      // Mock PropertyValue
      const mockPropertyValue = {
        validate: () => ({ isValid: true, errors: [], warnings: [] }),
      };
      vi.mocked(PropertyValue.fromRawValue).mockReturnValue(mockPropertyValue as any);
    });

    it('should validate database upload successfully', async () => {
      const result = await validator.validateDatabaseUpload(
        validMarkdown,
        'database-123'
      );

      expect(result).toBeDefined();
      expect(result.databaseErrors).toBeDefined();
      expect(result.propertyValidations).toBeDefined();
      expect(result.suggestions).toBeDefined();
      expect(mockDatabaseService.getDatabaseSchema).toHaveBeenCalledWith('database-123');
    });

    it('should handle database schema fetch failure', async () => {
      mockDatabaseService.getDatabaseSchema.mockResolvedValue({
        success: false,
        error: 'Database not found',
      });

      const result = await validator.validateDatabaseUpload(
        validMarkdown,
        'invalid-database'
      );

      expect(result.databaseErrors.hasErrors()).toBe(true);
      expect(result.isValid).toBe(false);
    });

    it('should validate with custom options', async () => {
      const options: DatabaseValidationOptions = {
        validateFrontmatter: true,
        validateSchema: true,
        strictTypeChecking: true,
        allowUnknownProperties: false,
      };

      const context: DatabaseValidationContext = {
        databaseId: 'database-123',
        filename: 'test.md',
      };

      const result = await validator.validateDatabaseUpload(
        validMarkdown,
        'database-123',
        options,
        context
      );

      expect(result).toBeDefined();
      expect(result.databaseErrors).toBeDefined();
    });

    it('should handle markdown without frontmatter', async () => {
      const markdownWithoutFrontmatter = `# Just Content

No frontmatter here.`;

      vi.mocked(FrontmatterProperties.fromMarkdown).mockReturnValue({
        hasProperties: () => false,
      } as any);

      const result = await validator.validateDatabaseUpload(
        markdownWithoutFrontmatter,
        'database-123'
      );

      expect(result.databaseErrors.hasErrors()).toBe(true);
    });

    it('should handle validation errors gracefully', async () => {
      mockDatabaseService.getDatabaseSchema.mockRejectedValue(new Error('API Error'));

      const result = await validator.validateDatabaseUpload(
        validMarkdown,
        'database-123'
      );

      expect(result.databaseErrors.hasErrors()).toBe(true);
      expect(result.isValid).toBe(false);
    });

    it('should apply custom property mappings', async () => {
      const context: DatabaseValidationContext = {
        propertyMappings: {
          'page_title': 'title',
          'page_status': 'status',
        },
      };

      const mockFrontmatter = {
        hasProperties: () => true,
        setPropertyMapping: vi.fn(),
        getProperties: () => ({}),
        getPropertyMappings: () => ({}),
        toDatabaseProperties: () => ({}),
        validate: () => ({ isValid: true, errors: [] }),
      };

      vi.mocked(FrontmatterProperties.fromMarkdown).mockReturnValue(mockFrontmatter as any);

      const result = await validator.validateDatabaseUpload(
        validMarkdown,
        'database-123',
        {},
        context
      );

      expect(mockFrontmatter.setPropertyMapping).toHaveBeenCalledWith('page_title', 'title');
      expect(mockFrontmatter.setPropertyMapping).toHaveBeenCalledWith('page_status', 'status');
    });
  });

  describe('validateFrontmatterSyntax', () => {
    const mockResult: DatabaseValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
      score: 100,
      recommendations: [],
      databaseErrors: {
        hasErrors: () => false,
        add: vi.fn(),
        getAll: () => [],
        getCount: () => 0,
      } as any,
      propertyValidations: {},
      suggestions: [],
    };

    it('should validate correct YAML frontmatter', async () => {
      const markdownWithFrontmatter = `---
title: "Test Page"
status: "Draft"
---

Content`;

      const mockFrontmatter = {
        validate: () => ({ isValid: true, errors: [] }),
        getProperties: () => ({ title: 'Test Page', status: 'Draft' }),
      };

      vi.mocked(FrontmatterProperties.extractYamlFromMarkdown).mockReturnValue('title: "Test"');
      vi.mocked(FrontmatterProperties).mockImplementation(() => mockFrontmatter as any);

      await validator.validateFrontmatterSyntax(
        markdownWithFrontmatter,
        mockResult,
        { filename: 'test.md' }
      );

      expect(mockResult.frontmatterValidation).toBeDefined();
      expect(mockResult.frontmatterValidation!.isValid).toBe(true);
    });

    it('should handle missing frontmatter', async () => {
      vi.mocked(FrontmatterProperties.extractYamlFromMarkdown).mockReturnValue(null);

      await validator.validateFrontmatterSyntax(
        '# Just content',
        mockResult,
        { filename: 'test.md' }
      );

      expect(mockResult.databaseErrors.add).toHaveBeenCalled();
    });

    it('should handle invalid YAML syntax', async () => {
      const invalidMarkdown = `---
title: "Test
status: [invalid
---
Content`;

      const mockFrontmatter = {
        validate: () => ({ isValid: false, errors: ['Invalid YAML syntax'] }),
        getProperties: () => ({}),
      };

      vi.mocked(FrontmatterProperties.extractYamlFromMarkdown).mockReturnValue('invalid yaml');
      vi.mocked(FrontmatterProperties).mockImplementation(() => mockFrontmatter as any);

      await validator.validateFrontmatterSyntax(
        invalidMarkdown,
        mockResult,
        { filename: 'test.md' }
      );

      expect(mockResult.frontmatterValidation!.isValid).toBe(false);
      expect(mockResult.databaseErrors.add).toHaveBeenCalled();
    });

    it('should handle parsing exceptions', async () => {
      vi.mocked(FrontmatterProperties.extractYamlFromMarkdown).mockImplementation(() => {
        throw new Error('Parse error');
      });

      await validator.validateFrontmatterSyntax(
        '---\ntitle: test\n---',
        mockResult,
        { filename: 'test.md' }
      );

      expect(mockResult.databaseErrors.add).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('Parse error'),
        })
      );
    });
  });

  describe('validateAgainstDatabaseSchema', () => {
    let mockResult: DatabaseValidationResult;
    let mockFrontmatter: any;

    beforeEach(() => {
      mockResult = {
        isValid: true,
        errors: [],
        warnings: [],
        score: 100,
        recommendations: [],
        databaseErrors: {
          hasErrors: () => false,
          add: vi.fn(),
          getAll: () => [],
          getCount: () => 0,
        } as any,
        propertyValidations: {},
        suggestions: [],
      };

      mockFrontmatter = {
        toDatabaseProperties: () => ({ title: 'Test Page', status: 'Draft' }),
      };

      // Mock schema validation
      vi.spyOn(testSchema, 'validatePropertyValues').mockReturnValue({
        isValid: true,
        errors: [],
        warnings: [],
        missingProperties: [],
        extraProperties: [],
      });
    });

    it('should validate against schema successfully', async () => {
      await validator.validateAgainstDatabaseSchema(
        mockFrontmatter,
        testSchema,
        mockResult,
        { databaseId: 'database-123', filename: 'test.md' },
        {
          validateFrontmatter: true,
          validateSchema: true,
          validatePropertyTypes: true,
          validateRequiredProperties: true,
          validateSelectOptions: true,
          allowUnknownProperties: false,
          strictTypeChecking: false,
          validatePropertyValues: true,
          checkPropertyConstraints: true,
        }
      );

      expect(mockResult.schemaValidation).toBeDefined();
      expect(mockResult.schemaValidation!.isValid).toBe(true);
    });

    it('should handle schema validation errors', async () => {
      vi.spyOn(testSchema, 'validatePropertyValues').mockReturnValue({
        isValid: false,
        errors: ['Title cannot be empty'],
        warnings: [],
        missingProperties: [],
        extraProperties: [],
      });

      await validator.validateAgainstDatabaseSchema(
        mockFrontmatter,
        testSchema,
        mockResult,
        { databaseId: 'database-123', filename: 'test.md' },
        {
          validateFrontmatter: true,
          validateSchema: true,
          validatePropertyTypes: true,
          validateRequiredProperties: true,
          validateSelectOptions: true,
          allowUnknownProperties: false,
          strictTypeChecking: false,
          validatePropertyValues: true,
          checkPropertyConstraints: true,
        }
      );

      expect(mockResult.schemaValidation!.isValid).toBe(false);
      expect(mockResult.databaseErrors.add).toHaveBeenCalled();
    });

    it('should handle missing required properties', async () => {
      vi.spyOn(testSchema, 'validatePropertyValues').mockReturnValue({
        isValid: false,
        errors: [],
        warnings: [],
        missingProperties: ['title'],
        extraProperties: [],
      });

      vi.spyOn(testSchema, 'getProperty').mockReturnValue({
        id: 'title-1',
        name: 'Title',
        type: 'title',
      } as any);

      await validator.validateAgainstDatabaseSchema(
        mockFrontmatter,
        testSchema,
        mockResult,
        { databaseId: 'database-123', filename: 'test.md' },
        {
          validateFrontmatter: true,
          validateSchema: true,
          validatePropertyTypes: true,
          validateRequiredProperties: true,
          validateSelectOptions: true,
          allowUnknownProperties: false,
          strictTypeChecking: false,
          validatePropertyValues: true,
          checkPropertyConstraints: true,
        }
      );

      expect(mockResult.databaseErrors.add).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Required property is missing',
        })
      );
    });

    it('should handle extra properties', async () => {
      vi.spyOn(testSchema, 'validatePropertyValues').mockReturnValue({
        isValid: false,
        errors: [],
        warnings: [],
        missingProperties: [],
        extraProperties: ['unknown_property'],
      });

      vi.spyOn(testSchema, 'getPropertyNames').mockReturnValue(['title', 'status']);

      await validator.validateAgainstDatabaseSchema(
        mockFrontmatter,
        testSchema,
        mockResult,
        { databaseId: 'database-123', filename: 'test.md' },
        {
          validateFrontmatter: true,
          validateSchema: true,
          validatePropertyTypes: true,
          validateRequiredProperties: true,
          validateSelectOptions: true,
          allowUnknownProperties: false,
          strictTypeChecking: false,
          validatePropertyValues: true,
          checkPropertyConstraints: true,
        }
      );

      expect(mockResult.databaseErrors.add).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('unknown_property'),
        })
      );
    });

    it('should handle schema validation exceptions', async () => {
      vi.spyOn(testSchema, 'validatePropertyValues').mockImplementation(() => {
        throw new Error('Schema validation error');
      });

      await validator.validateAgainstDatabaseSchema(
        mockFrontmatter,
        testSchema,
        mockResult,
        { databaseId: 'database-123', filename: 'test.md' },
        {
          validateFrontmatter: true,
          validateSchema: true,
          validatePropertyTypes: true,
          validateRequiredProperties: true,
          validateSelectOptions: true,
          allowUnknownProperties: false,
          strictTypeChecking: false,
          validatePropertyValues: true,
          checkPropertyConstraints: true,
        }
      );

      expect(mockResult.databaseErrors.add).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('Schema validation failed'),
        })
      );
    });
  });

  describe('validateProperties', () => {
    let mockResult: DatabaseValidationResult;
    let mockFrontmatter: any;

    beforeEach(() => {
      mockResult = {
        isValid: true,
        errors: [],
        warnings: [],
        score: 100,
        recommendations: [],
        databaseErrors: {
          hasErrors: () => false,
          add: vi.fn(),
          getAll: () => [],
          getCount: () => 0,
        } as any,
        propertyValidations: {},
        suggestions: [],
      };

      mockFrontmatter = {
        getProperties: () => ({ title: 'Test Page', status: 'Draft' }),
        getPropertyMappings: () => ({}),
        inferPropertyType: vi.fn(() => 'rich_text'),
      };

      // Mock PropertyValue validation
      vi.mocked(PropertyValue.fromRawValue).mockReturnValue({
        validate: () => ({ isValid: true, errors: [], warnings: [] }),
      } as any);
    });

    it('should validate properties successfully', async () => {
      vi.spyOn(testSchema, 'getProperty').mockImplementation((name) => {
        if (name === 'title') return { id: 'title-1', name: 'Title', type: 'title' } as any;
        if (name === 'status') return { id: 'status-1', name: 'Status', type: 'select' } as any;
        return undefined;
      });

      await validator.validateProperties(
        mockFrontmatter,
        testSchema,
        mockResult,
        { databaseId: 'database-123', filename: 'test.md' },
        {
          validateFrontmatter: true,
          validateSchema: true,
          validatePropertyTypes: true,
          validateRequiredProperties: true,
          validateSelectOptions: true,
          allowUnknownProperties: false,
          strictTypeChecking: false,
          validatePropertyValues: true,
          checkPropertyConstraints: true,
        }
      );

      expect(mockResult.propertyValidations).toHaveProperty('title');
      expect(mockResult.propertyValidations).toHaveProperty('status');
      expect(mockResult.propertyValidations.title.isValid).toBe(true);
    });

    it('should handle property validation errors', async () => {
      vi.spyOn(testSchema, 'getProperty').mockReturnValue({
        id: 'title-1',
        name: 'Title',
        type: 'title',
      } as any);

      vi.mocked(PropertyValue.fromRawValue).mockReturnValue({
        validate: () => ({
          isValid: false,
          errors: ['Value is too long'],
          warnings: [],
        }),
      } as any);

      await validator.validateProperties(
        mockFrontmatter,
        testSchema,
        mockResult,
        { databaseId: 'database-123', filename: 'test.md' },
        {
          validateFrontmatter: true,
          validateSchema: true,
          validatePropertyTypes: true,
          validateRequiredProperties: true,
          validateSelectOptions: true,
          allowUnknownProperties: false,
          strictTypeChecking: false,
          validatePropertyValues: true,
          checkPropertyConstraints: true,
        }
      );

      expect(mockResult.propertyValidations.title.isValid).toBe(false);
      expect(mockResult.propertyValidations.title.errors).toContain('Value is too long');
      expect(mockResult.databaseErrors.add).toHaveBeenCalled();
    });

    it('should handle unknown properties', async () => {
      vi.spyOn(testSchema, 'getProperty').mockReturnValue(undefined);

      await validator.validateProperties(
        mockFrontmatter,
        testSchema,
        mockResult,
        { databaseId: 'database-123', filename: 'test.md' },
        {
          validateFrontmatter: true,
          validateSchema: true,
          validatePropertyTypes: true,
          validateRequiredProperties: true,
          validateSelectOptions: true,
          allowUnknownProperties: false,
          strictTypeChecking: false,
          validatePropertyValues: true,
          checkPropertyConstraints: true,
        }
      );

      expect(mockResult.propertyValidations.title.isValid).toBe(false);
      expect(mockResult.propertyValidations.title.errors[0]).toContain('not found in database schema');
    });

    it('should detect type mismatches in strict mode', async () => {
      vi.spyOn(testSchema, 'getProperty').mockReturnValue({
        id: 'priority-1',
        name: 'Priority',
        type: 'number',
      } as any);

      mockFrontmatter.inferPropertyType.mockReturnValue('rich_text');

      await validator.validateProperties(
        mockFrontmatter,
        testSchema,
        mockResult,
        { databaseId: 'database-123', filename: 'test.md' },
        {
          validateFrontmatter: true,
          validateSchema: true,
          validatePropertyTypes: true,
          validateRequiredProperties: true,
          validateSelectOptions: true,
          allowUnknownProperties: false,
          strictTypeChecking: true,
          validatePropertyValues: true,
          checkPropertyConstraints: true,
        }
      );

      expect(mockResult.propertyValidations.title.warnings).toContain(
        expect.stringContaining("doesn't match schema type")
      );
    });
  });

  describe('schema caching', () => {
    it('should cache database schemas', async () => {
      const schemaResponse = { success: true, data: testSchema };
      mockDatabaseService.getDatabaseSchema.mockResolvedValue(schemaResponse);
      vi.spyOn(DatabaseSchema, 'fromNotionResponse').mockReturnValue(testSchema);

      // First call
      const result1 = await validator['getOrFetchSchema']('database-123');
      expect(result1).toBe(testSchema);

      // Second call should use cache
      const result2 = await validator['getOrFetchSchema']('database-123');
      expect(result2).toBe(testSchema);

      // API should be called only once
      expect(mockDatabaseService.getDatabaseSchema).toHaveBeenCalledTimes(1);
    });

    it('should handle schema fetch failure', async () => {
      mockDatabaseService.getDatabaseSchema.mockResolvedValue({
        success: false,
        error: 'Not found',
      });

      const result = await validator['getOrFetchSchema']('invalid-database');
      expect(result).toBeNull();
    });

    it('should clear schema cache', () => {
      validator.clearSchemaCache();
      const stats = validator.getValidationStats();
      expect(stats.cachedSchemas).toBe(0);
    });
  });

  describe('static factory methods', () => {
    it('should create validator for database', () => {
      const dbValidator = DatabaseValidator.forDatabase('test-api-key', 'database-123');

      expect(dbValidator).toBeInstanceOf(DatabaseValidator);
      expect(mockConfig.setNotionApiKey).toHaveBeenCalledWith('test-api-key');
    });

    it('should create test validator', () => {
      const testValidator = DatabaseValidator.createForTesting();

      expect(testValidator).toBeInstanceOf(DatabaseValidator);
      expect(APIConfig.createTestConfig).toHaveBeenCalled();
    });
  });

  describe('validation score calculation', () => {
    it('should calculate validation score correctly', () => {
      const mockResult: DatabaseValidationResult = {
        isValid: true,
        errors: [{ category: 'notion', message: 'Error', severity: 'error', code: 'TEST' }],
        warnings: [{ category: 'notion', message: 'Warning', severity: 'warning', code: 'TEST' }],
        score: 100,
        recommendations: [],
        databaseErrors: {
          hasErrors: () => true,
          getCount: vi.fn((severity) => severity === 'error' ? 1 : 1),
          add: vi.fn(),
          getAll: () => [],
        } as any,
        propertyValidations: {},
        suggestions: [],
      };

      const score = validator['calculateDatabaseValidationScore'](mockResult);

      // Base 100 - 15 (error) - 3 (warning) - 20 (db error) - 5 (db warning) = 57
      expect(score).toBe(57);
    });

    it('should not return negative scores', () => {
      const mockResult: DatabaseValidationResult = {
        isValid: false,
        errors: Array(10).fill({ category: 'notion', message: 'Error', severity: 'error', code: 'TEST' }),
        warnings: Array(10).fill({ category: 'notion', message: 'Warning', severity: 'warning', code: 'TEST' }),
        score: 100,
        recommendations: [],
        databaseErrors: {
          hasErrors: () => true,
          getCount: vi.fn(() => 10),
          add: vi.fn(),
          getAll: () => [],
        } as any,
        propertyValidations: {},
        suggestions: [],
      };

      const score = validator['calculateDatabaseValidationScore'](mockResult);
      expect(score).toBeGreaterThanOrEqual(0);
    });
  });

  describe('validation recommendations', () => {
    it('should generate appropriate recommendations', () => {
      const mockResult: DatabaseValidationResult = {
        isValid: false,
        errors: [],
        warnings: [],
        score: 60,
        recommendations: [],
        databaseErrors: {
          hasErrors: () => true,
          getCount: () => 0,
          add: vi.fn(),
          getAll: () => [],
        } as any,
        schemaValidation: {
          isValid: false,
          errors: [],
          warnings: [],
          missingProperties: ['title'],
          extraProperties: [],
        },
        propertyValidations: {
          status: {
            isValid: false,
            errors: ['Invalid option'],
            warnings: [],
          },
        },
        suggestions: [{ type: 'mapping', message: 'Consider mapping', example: 'example' }],
      };

      const recommendations = validator['generateDatabaseRecommendations'](mockResult);

      expect(recommendations).toContain('Fix database validation errors before uploading');
      expect(recommendations).toContain('Add missing required properties to frontmatter');
      expect(recommendations).toContain('Review property mapping and type suggestions');
      expect(recommendations).toContain('Fix property validation errors');
      expect(recommendations).toContain('Database validation score is low - review all issues');
    });
  });
});