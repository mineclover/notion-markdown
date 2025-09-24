import { describe, it, expect, beforeEach } from 'vitest';
import { EnvironmentAdapter } from '../../../lib/notion-markdown/adapters/environment/environment-adapter.js';

describe('EnvironmentAdapter', () => {
  let adapter: EnvironmentAdapter;
  let testEnv: Record<string, string>;

  beforeEach(() => {
    testEnv = {};
    adapter = new EnvironmentAdapter(testEnv);
  });

  describe('Basic Environment Access', () => {
    it('should get environment variable value', () => {
      testEnv['TEST_VAR'] = 'test_value';
      expect(adapter.get('TEST_VAR')).toBe('test_value');
    });

    it('should return undefined for non-existent variable', () => {
      expect(adapter.get('NON_EXISTENT')).toBeUndefined();
    });

    it('should return default value when variable does not exist', () => {
      expect(adapter.get('NON_EXISTENT', 'default')).toBe('default');
    });

    it('should return actual value over default when variable exists', () => {
      testEnv['TEST_VAR'] = 'actual_value';
      expect(adapter.get('TEST_VAR', 'default')).toBe('actual_value');
    });

    it('should get required variable successfully', () => {
      testEnv['REQUIRED_VAR'] = 'required_value';
      expect(adapter.getRequired('REQUIRED_VAR')).toBe('required_value');
    });

    it('should throw error for missing required variable', () => {
      expect(() => adapter.getRequired('MISSING_VAR'))
        .toThrow("Required environment variable 'MISSING_VAR' is not set");
    });
  });

  describe('Type-Safe Getters', () => {
    describe('getString', () => {
      it('should get string value', () => {
        testEnv['STRING_VAR'] = 'hello world';
        expect(adapter.getString('STRING_VAR')).toBe('hello world');
      });

      it('should return default for non-existent string variable', () => {
        expect(adapter.getString('NON_EXISTENT', 'default')).toBe('default');
      });
    });

    describe('getNumber', () => {
      it('should parse valid number', () => {
        testEnv['NUMBER_VAR'] = '42';
        expect(adapter.getNumber('NUMBER_VAR')).toBe(42);
      });

      it('should parse negative number', () => {
        testEnv['NUMBER_VAR'] = '-10';
        expect(adapter.getNumber('NUMBER_VAR')).toBe(-10);
      });

      it('should return default for non-existent number variable', () => {
        expect(adapter.getNumber('NON_EXISTENT', 100)).toBe(100);
      });

      it('should return default for invalid number', () => {
        testEnv['INVALID_NUMBER'] = 'not_a_number';
        expect(adapter.getNumber('INVALID_NUMBER', 50)).toBe(50);
      });

      it('should handle zero correctly', () => {
        testEnv['ZERO_VAR'] = '0';
        expect(adapter.getNumber('ZERO_VAR')).toBe(0);
      });
    });

    describe('getBoolean', () => {
      it('should parse "true" as true', () => {
        testEnv['BOOL_VAR'] = 'true';
        expect(adapter.getBoolean('BOOL_VAR')).toBe(true);
      });

      it('should parse "TRUE" as true (case insensitive)', () => {
        testEnv['BOOL_VAR'] = 'TRUE';
        expect(adapter.getBoolean('BOOL_VAR')).toBe(true);
      });

      it('should parse "false" as false', () => {
        testEnv['BOOL_VAR'] = 'false';
        expect(adapter.getBoolean('BOOL_VAR')).toBe(false);
      });

      it('should parse "FALSE" as false (case insensitive)', () => {
        testEnv['BOOL_VAR'] = 'FALSE';
        expect(adapter.getBoolean('BOOL_VAR')).toBe(false);
      });

      it('should parse other values as false', () => {
        testEnv['BOOL_VAR'] = 'maybe';
        expect(adapter.getBoolean('BOOL_VAR')).toBe(false);
      });

      it('should return default for non-existent boolean variable', () => {
        expect(adapter.getBoolean('NON_EXISTENT', true)).toBe(true);
      });
    });

    describe('getStringArray', () => {
      it('should parse comma-separated values', () => {
        testEnv['ARRAY_VAR'] = 'apple,banana,cherry';
        expect(adapter.getStringArray('ARRAY_VAR')).toEqual(['apple', 'banana', 'cherry']);
      });

      it('should trim whitespace from array items', () => {
        testEnv['ARRAY_VAR'] = ' apple , banana , cherry ';
        expect(adapter.getStringArray('ARRAY_VAR')).toEqual(['apple', 'banana', 'cherry']);
      });

      it('should filter out empty strings', () => {
        testEnv['ARRAY_VAR'] = 'apple,,banana,';
        expect(adapter.getStringArray('ARRAY_VAR')).toEqual(['apple', 'banana']);
      });

      it('should return default for non-existent array variable', () => {
        expect(adapter.getStringArray('NON_EXISTENT', ['default'])).toEqual(['default']);
      });

      it('should handle single value', () => {
        testEnv['ARRAY_VAR'] = 'single_value';
        expect(adapter.getStringArray('ARRAY_VAR')).toEqual(['single_value']);
      });

      it('should handle empty string as empty array', () => {
        testEnv['ARRAY_VAR'] = '';
        expect(adapter.getStringArray('ARRAY_VAR')).toEqual([]);
      });
    });
  });

  describe('Validation Methods', () => {
    describe('has', () => {
      it('should return true for existing variable', () => {
        testEnv['EXISTING_VAR'] = 'value';
        expect(adapter.has('EXISTING_VAR')).toBe(true);
      });

      it('should return false for non-existent variable', () => {
        expect(adapter.has('NON_EXISTENT')).toBe(false);
      });

      it('should return true for empty string value', () => {
        testEnv['EMPTY_VAR'] = '';
        expect(adapter.has('EMPTY_VAR')).toBe(true);
      });
    });

    describe('validate', () => {
      it('should validate all required variables exist', () => {
        testEnv['VAR1'] = 'value1';
        testEnv['VAR2'] = 'value2';

        const result = adapter.validate(['VAR1', 'VAR2']);
        expect(result.valid).toBe(true);
        expect(result.missing).toEqual([]);
      });

      it('should detect missing variables', () => {
        testEnv['VAR1'] = 'value1';

        const result = adapter.validate(['VAR1', 'VAR2', 'VAR3']);
        expect(result.valid).toBe(false);
        expect(result.missing).toEqual(['VAR2', 'VAR3']);
      });

      it('should handle empty validation list', () => {
        const result = adapter.validate([]);
        expect(result.valid).toBe(true);
        expect(result.missing).toEqual([]);
      });
    });

    describe('validateCommon', () => {
      it('should pass validation in development', () => {
        testEnv['NOTION_API_KEY'] = 'secret_valid_key';
        testEnv['NODE_ENV'] = 'development';

        const result = adapter.validateCommon();
        expect(result.valid).toBe(true);
        expect(result.errors).toEqual([]);
      });

      it('should error on missing API key in production', () => {
        testEnv['NODE_ENV'] = 'production';

        const result = adapter.validateCommon();
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('NOTION_API_KEY is required in production');
      });

      it('should pass validation with API key in production', () => {
        testEnv['NOTION_API_KEY'] = 'secret_production_key';
        testEnv['NODE_ENV'] = 'production';

        const result = adapter.validateCommon();
        expect(result.valid).toBe(true);
        expect(result.errors).toEqual([]);
      });
    });
  });

  describe('Configuration Sections', () => {
    describe('getNotionConfig', () => {
      it('should return complete notion configuration', () => {
        testEnv['NOTION_API_KEY'] = 'secret_test_key';
        testEnv['NOTION_API_VERSION'] = '2022-06-28';
        testEnv['NOTION_TIMEOUT'] = '5000';
        testEnv['NOTION_RETRY_ATTEMPTS'] = '5';
        testEnv['NOTION_RATE_LIMITING'] = 'true';

        const config = adapter.getNotionConfig();
        expect(config).toEqual({
          apiKey: 'secret_test_key',
          apiVersion: '2022-06-28',
          baseUrl: undefined,
          timeout: 5000,
          retryAttempts: 5,
          retryDelay: undefined,
          rateLimitingEnabled: true,
          requestLoggingEnabled: false,
        });
      });

      it('should handle default values correctly', () => {
        testEnv['NOTION_RATE_LIMITING'] = 'false';
        testEnv['NOTION_REQUEST_LOGGING'] = 'true';

        const config = adapter.getNotionConfig();
        expect(config.rateLimitingEnabled).toBe(false);
        expect(config.requestLoggingEnabled).toBe(true);
      });
    });

    describe('getMarkdownConfig', () => {
      it('should return complete markdown configuration', () => {
        testEnv['MD_PRESERVE_FORMATTING'] = 'false';
        testEnv['MD_STRICT_MODE'] = 'true';
        testEnv['MD_MAX_FILE_SIZE'] = '1048576';
        testEnv['MD_DEFAULT_CODE_LANG'] = 'javascript';
        testEnv['MD_ENABLE_TABLES'] = 'false';
        testEnv['MD_IMAGE_HANDLING'] = 'link';

        const config = adapter.getMarkdownConfig();
        expect(config).toEqual({
          preserveFormatting: false,
          strictMarkdown: true,
          maxFileSize: 1048576,
          defaultCodeLanguage: 'javascript',
          enableTables: false,
          enableCheckboxes: true, // Default
          imageHandling: 'link',
          unsupportedElements: 'convert_to_text', // Default
        });
      });
    });

    describe('getSyncConfig', () => {
      it('should return complete sync configuration', () => {
        testEnv['SYNC_OVERWRITE'] = 'true';
        testEnv['SYNC_VALIDATE'] = 'false';
        testEnv['DRY_RUN'] = 'true';
        testEnv['BATCH_SIZE'] = '10';

        const config = adapter.getSyncConfig();
        expect(config).toEqual({
          overwriteExisting: true,
          validateBeforeSync: false,
          dryRun: true,
          createBackup: false, // Default
          batchSize: 10,
          parallelUploads: false, // Default
          continueOnError: false, // Default
        });
      });
    });

  });

  describe('Static Factory Methods', () => {
    describe('create', () => {
      it('should create adapter with custom environment', () => {
        const customEnv = { 'CUSTOM_VAR': 'custom_value' };
        const customAdapter = EnvironmentAdapter.create(customEnv);

        expect(customAdapter.get('CUSTOM_VAR')).toBe('custom_value');
        expect(customAdapter.get('NON_EXISTENT')).toBeUndefined();
      });

      it('should create adapter with default environment when no parameter provided', () => {
        const defaultAdapter = EnvironmentAdapter.create();
        // This should use process.env, so we test a commonly available env var
        expect(typeof defaultAdapter.get('NODE_ENV')).toBe('string');
      });
    });

    describe('createForTesting', () => {
      it('should create test adapter with provided environment', () => {
        const testAdapter = EnvironmentAdapter.createForTesting({
          'TEST_API_KEY': 'test_key_123',
          'DEBUG_MODE': 'true',
          'TIMEOUT': '5000'
        });

        expect(testAdapter.get('TEST_API_KEY')).toBe('test_key_123');
        expect(testAdapter.getBoolean('DEBUG_MODE')).toBe(true);
        expect(testAdapter.getNumber('TIMEOUT')).toBe(5000);
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty string environment values', () => {
      testEnv['EMPTY_VAR'] = '';

      expect(adapter.getString('EMPTY_VAR')).toBe('');
      expect(adapter.getNumber('EMPTY_VAR')).toBeUndefined();
      expect(adapter.getBoolean('EMPTY_VAR')).toBe(false);
      expect(adapter.getStringArray('EMPTY_VAR')).toEqual([]);
    });

    it('should handle whitespace-only environment values', () => {
      testEnv['WHITESPACE_VAR'] = '   ';

      expect(adapter.getString('WHITESPACE_VAR')).toBe('   ');
      expect(adapter.getNumber('WHITESPACE_VAR')).toBeUndefined();
      expect(adapter.getBoolean('WHITESPACE_VAR')).toBe(false);
      expect(adapter.getStringArray('WHITESPACE_VAR')).toEqual([]);
    });

    it('should handle special characters in environment values', () => {
      testEnv['SPECIAL_VAR'] = 'value@#$%^&*()';

      expect(adapter.getString('SPECIAL_VAR')).toBe('value@#$%^&*()');
    });

    it('should handle unicode characters in environment values', () => {
      testEnv['UNICODE_VAR'] = '测试值🚀';

      expect(adapter.getString('UNICODE_VAR')).toBe('测试值🚀');
    });
  });
});