/**
 * GenerateTestDataCommand
 *
 * CLI command for generating test markdown files with various frontmatter scenarios
 */

import { writeFile, mkdir } from 'fs/promises';
import { join, dirname } from 'path';
import { DatabaseService } from '../services/database/DatabaseService.js';
import { TestMarkdownFile, TestScenario } from '../core/models/TestMarkdownFile.js';
import { APIConfig } from '../core/models/api-config.js';
import { Logger } from '../core/utils/logger.js';

export interface GenerateTestDataOptions {
  outputDir: string;
  databaseId?: string;
  apiKey?: string;
  scenarios?: TestScenario[];
  count?: number;
  includeValid?: boolean;
  includeInvalid?: boolean;
  includeEdgeCases?: boolean;
  format?: 'simple' | 'json' | 'structured' | 'compact';
  overwrite?: boolean;
  verbose?: boolean;
  debug?: boolean;
}

export interface GenerateTestDataResult {
  success: boolean;
  message: string;
  files?: Array<{
    filename: string;
    path: string;
    scenario: TestScenario;
    valid: boolean;
    properties: number;
  }>;
  summary?: {
    totalFiles: number;
    validFiles: number;
    invalidFiles: number;
    scenarios: string[];
    outputDirectory: string;
  };
  metadata?: {
    databaseId?: string;
    generatedAt: Date;
    generationDuration: number;
  };
}

export class GenerateTestDataCommand {
  private databaseService?: DatabaseService;
  private logger: Logger;

  constructor(apiKey?: string, options: { debug?: boolean; verbose?: boolean } = {}) {
    if (apiKey) {
      const config = APIConfig.fromEnvironment();
      config.setNotionApiKey(apiKey);

      this.databaseService = new DatabaseService({
        apiKey,
        enableLogging: options.debug || options.verbose,
      });
    }

    this.logger = Logger.configure({
      level: options.debug ? 'debug' : options.verbose ? 'info' : 'warn',
      format: options.debug ? 'structured' : 'simple',
      enableColors: true,
    });
  }

  /**
   * Execute the test data generation command
   */
  public async execute(options: GenerateTestDataOptions): Promise<GenerateTestDataResult> {
    const startTime = Date.now();

    try {
      this.logger.info('Starting test data generation', {
        outputDir: options.outputDir,
        databaseId: options.databaseId,
        count: options.count,
      });

      // Step 1: Determine scenarios to generate
      const scenarios = await this.determineScenarios(options);

      // Step 2: Get database schema if provided
      let databaseSchema;
      if (options.databaseId && this.databaseService) {
        try {
          databaseSchema = await this.databaseService.getDatabaseSchema(options.databaseId);
          this.logger.info('Retrieved database schema', {
            title: databaseSchema.title,
            properties: databaseSchema.getPropertyNames().length
          });
        } catch (error) {
          this.logger.warn('Could not fetch database schema', {
            databaseId: options.databaseId,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }

      // Step 3: Ensure output directory exists
      await this.ensureDirectoryExists(options.outputDir);

      // Step 4: Generate test files
      const files: Array<{
        filename: string;
        path: string;
        scenario: TestScenario;
        valid: boolean;
        properties: number;
      }> = [];

      for (const scenario of scenarios) {
        const testFiles = await this.generateTestFilesForScenario(
          scenario,
          options.outputDir,
          databaseSchema,
          options.count || 1,
          options.overwrite
        );

        files.push(...testFiles);
      }

      // Step 5: Create summary
      const validFiles = files.filter(f => f.valid).length;
      const invalidFiles = files.filter(f => !f.valid).length;

      const summary = {
        totalFiles: files.length,
        validFiles,
        invalidFiles,
        scenarios: scenarios,
        outputDirectory: options.outputDir,
      };

      const duration = Date.now() - startTime;

      const result: GenerateTestDataResult = {
        success: true,
        message: `Generated ${files.length} test files successfully`,
        files,
        summary,
        metadata: {
          databaseId: options.databaseId,
          generatedAt: new Date(),
          generationDuration: duration,
        },
      };

      this.logger.info('Test data generation completed', {
        totalFiles: files.length,
        validFiles,
        invalidFiles,
        duration,
      });

      return result;

    } catch (error) {
      this.logger.error('Test data generation failed', {
        outputDir: options.outputDir,
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      return {
        success: false,
        message: `Test data generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        metadata: {
          databaseId: options.databaseId,
          generatedAt: new Date(),
          generationDuration: Date.now() - startTime,
        },
      };
    }
  }

  /**
   * Determine scenarios to generate based on options
   */
  private async determineScenarios(options: GenerateTestDataOptions): Promise<TestScenario[]> {
    if (options.scenarios && options.scenarios.length > 0) {
      return options.scenarios;
    }

    const scenarios: TestScenario[] = [];

    if (options.includeValid !== false) {
      scenarios.push('valid_basic', 'valid_complete', 'valid_minimal');
    }

    if (options.includeInvalid !== false) {
      scenarios.push('invalid_types', 'invalid_required', 'missing_frontmatter');
    }

    if (options.includeEdgeCases !== false) {
      scenarios.push(
        'edge_unicode',
        'edge_large_content',
        'edge_special_chars',
        'edge_empty_values',
        'edge_boundary_values'
      );
    }

    // If no specific scenarios requested, generate all
    if (scenarios.length === 0) {
      scenarios.push(
        'valid_basic',
        'valid_complete',
        'valid_minimal',
        'invalid_types',
        'invalid_required',
        'missing_frontmatter',
        'edge_unicode',
        'edge_large_content',
        'edge_special_chars',
        'edge_empty_values',
        'edge_boundary_values'
      );
    }

    return scenarios;
  }

  /**
   * Generate test files for a specific scenario
   */
  private async generateTestFilesForScenario(
    scenario: TestScenario,
    outputDir: string,
    databaseSchema?: any,
    count: number = 1,
    overwrite: boolean = false
  ): Promise<Array<{
    filename: string;
    path: string;
    scenario: TestScenario;
    valid: boolean;
    properties: number;
  }>> {
    const files: Array<{
      filename: string;
      path: string;
      scenario: TestScenario;
      valid: boolean;
      properties: number;
    }> = [];

    for (let i = 0; i < count; i++) {
      const testFile = TestMarkdownFile.generateForScenario(scenario, databaseSchema, {
        timestamp: new Date(),
        includeMetadata: true,
      });

      const suffix = count > 1 ? `-${i + 1}` : '';
      const filename = `test-${scenario}${suffix}.md`;
      const filePath = join(outputDir, filename);

      // Check if file exists and overwrite is disabled
      if (!overwrite) {
        try {
          const { access } = await import('fs/promises');
          await access(filePath);
          this.logger.warn('File already exists, skipping', { filename });
          continue;
        } catch {
          // File doesn't exist, proceed with creation
        }
      }

      // Write the test file
      await writeFile(filePath, testFile.content, 'utf-8');

      // Count properties in frontmatter
      const yamlMatch = testFile.content.match(/^---\n([\s\S]*?)\n---/);
      let propertyCount = 0;
      if (yamlMatch && yamlMatch[1]) {
        propertyCount = yamlMatch[1].split('\n').filter(line =>
          line.trim() && !line.trim().startsWith('#') && line.includes(':')
        ).length;
      }

      files.push({
        filename,
        path: filePath,
        scenario,
        valid: testFile.metadata.isValid,
        properties: propertyCount,
      });

      this.logger.debug('Generated test file', {
        filename,
        scenario,
        valid: testFile.metadata.isValid,
        properties: propertyCount,
      });
    }

    return files;
  }

  /**
   * Ensure directory exists, create if needed
   */
  private async ensureDirectoryExists(dirPath: string): Promise<void> {
    try {
      await mkdir(dirPath, { recursive: true });
    } catch (error) {
      if ((error as any)?.code !== 'EEXIST') {
        throw new Error(`Failed to create output directory: ${dirPath}`);
      }
    }
  }

  /**
   * Display formatted result
   */
  public displayResult(result: GenerateTestDataResult, options: GenerateTestDataOptions): void {
    const format = options.format || 'simple';

    switch (format) {
      case 'json':
        console.log(JSON.stringify(result, null, 2));
        break;

      case 'structured':
        this.displayStructuredResult(result, options);
        break;

      default:
        this.displaySimpleResult(result, options);
        break;
    }
  }

  /**
   * Display simple result format
   */
  private displaySimpleResult(result: GenerateTestDataResult, options: GenerateTestDataOptions): void {
    if (!result.success) {
      console.log(`❌ ${result.message}`);
      return;
    }

    console.log(`✅ ${result.message}`);

    if (result.summary) {
      console.log(`📁 Output Directory: ${result.summary.outputDirectory}`);
      console.log(`📄 Files: ${result.summary.totalFiles} total`);
      console.log(`✅ Valid: ${result.summary.validFiles}`);
      console.log(`❌ Invalid: ${result.summary.invalidFiles}`);
      console.log(`🎭 Scenarios: ${result.summary.scenarios.join(', ')}`);
    }

    if (options.verbose && result.files) {
      console.log('\n📋 Generated Files:');
      result.files.forEach(file => {
        const status = file.valid ? '✅' : '❌';
        console.log(`  ${status} ${file.filename} (${file.scenario}, ${file.properties} props)`);
      });
    }
  }

  /**
   * Display structured result format
   */
  private displayStructuredResult(result: GenerateTestDataResult, options: GenerateTestDataOptions): void {
    console.log('🧪 Test Data Generation Report');
    console.log('==============================');

    console.log(`Status: ${result.success ? '✅ Success' : '❌ Failed'}`);
    console.log(`Message: ${result.message}`);

    if (result.metadata) {
      console.log(`Duration: ${result.metadata.generationDuration}ms`);
      if (result.metadata.databaseId) {
        console.log(`Database: ${result.metadata.databaseId}`);
      }
    }

    if (result.summary) {
      console.log('\n📊 Summary:');
      console.log(`  Output Directory: ${result.summary.outputDirectory}`);
      console.log(`  Total Files: ${result.summary.totalFiles}`);
      console.log(`  Valid Files: ${result.summary.validFiles}`);
      console.log(`  Invalid Files: ${result.summary.invalidFiles}`);
      console.log(`  Scenarios: ${result.summary.scenarios.length}`);

      console.log('\n🎭 Test Scenarios:');
      result.summary.scenarios.forEach((scenario, index) => {
        console.log(`  ${index + 1}. ${scenario}`);
      });
    }

    if (result.files && result.files.length > 0) {
      console.log('\n📄 Generated Files:');

      // Group by scenario
      const filesByScenario: Record<string, typeof result.files> = {};
      for (const file of result.files) {
        if (!filesByScenario[file.scenario]) {
          filesByScenario[file.scenario] = [];
        }
        filesByScenario[file.scenario].push(file);
      }

      for (const [scenario, files] of Object.entries(filesByScenario)) {
        console.log(`\n  📁 ${scenario}:`);
        files.forEach(file => {
          const status = file.valid ? '✅' : '❌';
          console.log(`    ${status} ${file.filename} (${file.properties} properties)`);
        });
      }
    }
  }

  /**
   * Generate test data for specific database
   */
  public static async generateForDatabase(
    databaseId: string,
    apiKey: string,
    outputDir: string,
    options: Partial<GenerateTestDataOptions> = {}
  ): Promise<GenerateTestDataResult> {
    const command = new GenerateTestDataCommand(apiKey, {
      debug: options.debug,
      verbose: options.verbose,
    });

    return command.execute({
      outputDir,
      databaseId,
      apiKey,
      ...options,
    });
  }

  /**
   * Generate comprehensive test suite
   */
  public static async generateTestSuite(
    outputDir: string,
    options: {
      databaseId?: string;
      apiKey?: string;
      debug?: boolean;
      verbose?: boolean;
    } = {}
  ): Promise<GenerateTestDataResult> {
    const command = new GenerateTestDataCommand(options.apiKey, {
      debug: options.debug,
      verbose: options.verbose,
    });

    return command.execute({
      outputDir,
      databaseId: options.databaseId,
      apiKey: options.apiKey,
      includeValid: true,
      includeInvalid: true,
      includeEdgeCases: true,
      count: 1,
      overwrite: false,
      format: 'structured',
    });
  }

  /**
   * Create command with API key
   */
  public static create(apiKey?: string, options: { debug?: boolean; verbose?: boolean } = {}): GenerateTestDataCommand {
    return new GenerateTestDataCommand(apiKey, options);
  }
}

export default GenerateTestDataCommand;