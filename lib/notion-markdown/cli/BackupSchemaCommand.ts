/**
 * BackupSchemaCommand
 *
 * CLI command for creating database schema backups
 */

import { BackupManager } from '../services/backup/BackupManager.js';
import { PropertyMapper } from '../services/backup/PropertyMapper.js';
import { SyncStatusTracker } from '../services/sync/SyncStatusTracker.js';
import { APIConfig } from '../core/models/api-config.js';
import { CompositeKey } from '../core/types/index.js';
import { Logger } from '../core/utils/logger.js';

export interface BackupSchemaOptions {
  schemaId: string;
  dataSourceId: string;
  userInitiated?: boolean;
  includeProperties?: boolean;
  validateBackup?: boolean;
  format?: 'simple' | 'json' | 'structured' | 'compact';
  verbose?: boolean;
  debug?: boolean;
}

export interface BackupSchemaResult {
  success: boolean;
  message: string;
  backup?: {
    compositeKey: string;
    backupId: string;
    createdAt: Date;
    size: number;
    propertyCount?: number;
    metadata?: Record<string, any>;
  };
  propertyMapping?: {
    totalProperties: number;
    mappedProperties: number;
    warnings: string[];
  };
  validationResult?: {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  };
  executionTime: number;
  error?: string;
}

export class BackupSchemaCommand {
  private backupManager: BackupManager;
  private propertyMapper: PropertyMapper;
  private syncTracker: SyncStatusTracker;
  private logger: Logger;

  constructor(apiKey: string, options: { debug?: boolean; verbose?: boolean } = {}) {
    const config = APIConfig.fromEnvironment();
    config.setNotionApiKey(apiKey);

    this.logger = Logger.configure({
      level: options.debug ? 'debug' : options.verbose ? 'info' : 'warn',
      format: options.debug ? 'structured' : 'simple',
      enableColors: true,
    });

    this.backupManager = new BackupManager();
    this.propertyMapper = new PropertyMapper();
    this.syncTracker = new SyncStatusTracker(this.logger, this.backupManager);
  }

  /**
   * Execute the backup schema command
   */
  public async execute(options: BackupSchemaOptions): Promise<BackupSchemaResult> {
    const startTime = Date.now();

    try {
      this.logger.info('Starting schema backup', {
        schemaId: options.schemaId,
        dataSourceId: options.dataSourceId,
        includeProperties: options.includeProperties,
      });

      const compositeKey: CompositeKey = {
        schemaId: options.schemaId,
        dataSourceId: options.dataSourceId,
      };

      // Check if backup already exists
      const existingBackup = await this.backupManager.getBackup(compositeKey);
      if (existingBackup.found) {
        this.logger.warn('Backup already exists', {
          compositeKey: `${compositeKey.schemaId}:${compositeKey.dataSourceId}`,
          createdAt: existingBackup.backup?.metadata.createdAt,
        });

        return {
          success: false,
          message: 'Backup already exists. Use verify-backup command to validate existing backup.',
          backup: {
            compositeKey: `${compositeKey.schemaId}:${compositeKey.dataSourceId}`,
            backupId: existingBackup.backup!.metadata.backupId,
            createdAt: new Date(existingBackup.backup!.metadata.createdAt),
            size: JSON.stringify(existingBackup.backup!.schemaData).length,
            metadata: existingBackup.backup!.metadata,
          },
          executionTime: Date.now() - startTime,
        };
      }

      // Simulate schema data retrieval (would be real API call in production)
      const schemaData = await this.retrieveSchemaData(compositeKey);

      // Perform property mapping if requested
      let propertyMapping;
      if (options.includeProperties) {
        try {
          const mappingResult = await this.propertyMapper.mapProperties({
            properties: schemaData.properties || {},
            options: {
              includeDependencies: true,
              validateConfiguration: true,
            },
          });

          propertyMapping = {
            totalProperties: Object.keys(schemaData.properties || {}).length,
            mappedProperties: mappingResult.mappings.length,
            warnings: mappingResult.warnings || [],
          };

          // Add property mapping to schema data
          schemaData._propertyMapping = mappingResult;
        } catch (error) {
          this.logger.warn('Property mapping failed during backup', {
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }

      // Create backup
      const backupResult = await this.backupManager.createBackup(
        compositeKey,
        schemaData,
        {
          validateBeforeBackup: true,
          includeMetadata: true,
        }
      );

      if (!backupResult.success) {
        return {
          success: false,
          message: `Backup creation failed: ${backupResult.error}`,
          executionTime: Date.now() - startTime,
          error: backupResult.error,
        };
      }

      // Validate backup if requested
      let validationResult;
      if (options.validateBackup) {
        try {
          const retrievedBackup = await this.backupManager.getBackup(compositeKey);
          if (retrievedBackup.found) {
            const isValid = await this.validateBackupIntegrity(
              schemaData,
              retrievedBackup.backup!.schemaData
            );

            validationResult = {
              isValid,
              errors: isValid ? [] : ['Backup data integrity check failed'],
              warnings: [],
            };
          }
        } catch (error) {
          validationResult = {
            isValid: false,
            errors: [`Validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`],
            warnings: [],
          };
        }
      }

      const result: BackupSchemaResult = {
        success: true,
        message: 'Schema backup created successfully',
        backup: {
          compositeKey: `${compositeKey.schemaId}:${compositeKey.dataSourceId}`,
          backupId: backupResult.backupId!,
          createdAt: new Date(),
          size: JSON.stringify(schemaData).length,
          propertyCount: Object.keys(schemaData.properties || {}).length,
          metadata: {
            schemaId: options.schemaId,
            dataSourceId: options.dataSourceId,
            userInitiated: options.userInitiated ?? true,
          },
        },
        propertyMapping,
        validationResult,
        executionTime: Date.now() - startTime,
      };

      this.logger.info('Schema backup completed successfully', {
        backupId: backupResult.backupId,
        size: result.backup!.size,
        executionTime: result.executionTime,
      });

      return result;

    } catch (error) {
      this.logger.error('Backup schema command failed', {
        schemaId: options.schemaId,
        dataSourceId: options.dataSourceId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      return {
        success: false,
        message: `Schema backup failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        executionTime: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Retrieve schema data (placeholder for actual API integration)
   */
  private async retrieveSchemaData(compositeKey: CompositeKey): Promise<any> {
    // This would be replaced with actual Notion API call
    // For now, return a placeholder schema structure
    return {
      id: compositeKey.schemaId,
      dataSourceId: compositeKey.dataSourceId,
      title: 'Database Schema',
      properties: {
        title: { type: 'title', title: {} },
        status: { type: 'select', select: { options: [{ name: 'In Progress' }] } },
        created_time: { type: 'created_time', created_time: {} },
      },
      pages: [],
      retrieved_at: new Date().toISOString(),
    };
  }

  /**
   * Validate backup data integrity
   */
  private async validateBackupIntegrity(originalData: any, backupData: any): Promise<boolean> {
    try {
      // Basic integrity checks
      if (!backupData || typeof backupData !== 'object') {
        return false;
      }

      // Check essential fields
      const requiredFields = ['id', 'dataSourceId', 'properties'];
      for (const field of requiredFields) {
        if (!(field in backupData)) {
          return false;
        }
      }

      // Check property count matches
      const originalPropCount = Object.keys(originalData.properties || {}).length;
      const backupPropCount = Object.keys(backupData.properties || {}).length;

      return originalPropCount === backupPropCount;

    } catch (error) {
      this.logger.error('Backup validation error', error as Error);
      return false;
    }
  }

  /**
   * Display formatted result
   */
  public displayResult(result: BackupSchemaResult, options: BackupSchemaOptions): void {
    const format = options.format || 'simple';

    switch (format) {
      case 'json':
        console.log(JSON.stringify(result, null, 2));
        break;

      case 'structured':
        this.displayStructuredResult(result, options);
        break;

      case 'compact':
        this.displayCompactResult(result, options);
        break;

      default:
        this.displaySimpleResult(result, options);
        break;
    }
  }

  /**
   * Display simple result format
   */
  private displaySimpleResult(result: BackupSchemaResult, options: BackupSchemaOptions): void {
    if (result.success) {
      console.log('✅ Schema backup completed successfully');
      if (result.backup) {
        console.log(`📦 Backup ID: ${result.backup.backupId}`);
        console.log(`🔑 Composite Key: ${result.backup.compositeKey}`);
        console.log(`📊 Size: ${result.backup.size} bytes`);
        if (result.backup.propertyCount !== undefined) {
          console.log(`🏗️ Properties: ${result.backup.propertyCount}`);
        }
      }
    } else {
      console.log('❌ Schema backup failed');
      console.log(`Error: ${result.message}`);
    }

    if (result.propertyMapping && options.verbose) {
      console.log(`📋 Property Mapping: ${result.propertyMapping.mappedProperties}/${result.propertyMapping.totalProperties} mapped`);
      if (result.propertyMapping.warnings.length > 0) {
        console.log('⚠️ Mapping warnings:');
        result.propertyMapping.warnings.forEach(warning => {
          console.log(`  ${warning}`);
        });
      }
    }

    if (result.validationResult) {
      console.log(`✅ Validation: ${result.validationResult.isValid ? 'Passed' : 'Failed'}`);
      if (result.validationResult.errors.length > 0) {
        console.log('❌ Validation errors:');
        result.validationResult.errors.forEach(error => {
          console.log(`  ${error}`);
        });
      }
    }

    console.log(`⏱️ Completed in ${result.executionTime}ms`);
  }

  /**
   * Display structured result format
   */
  private displayStructuredResult(result: BackupSchemaResult, options: BackupSchemaOptions): void {
    console.log('📦 Schema Backup Report');
    console.log('=======================');

    console.log(`Status: ${result.success ? '✅ Success' : '❌ Failed'}`);
    console.log(`Message: ${result.message}`);
    console.log(`Execution Time: ${result.executionTime}ms`);

    if (result.backup) {
      console.log('\n📦 Backup Details:');
      console.log(`  Backup ID: ${result.backup.backupId}`);
      console.log(`  Composite Key: ${result.backup.compositeKey}`);
      console.log(`  Created: ${result.backup.createdAt.toISOString()}`);
      console.log(`  Size: ${result.backup.size} bytes`);
      if (result.backup.propertyCount !== undefined) {
        console.log(`  Properties: ${result.backup.propertyCount}`);
      }
    }

    if (result.propertyMapping) {
      console.log('\n🏗️ Property Mapping:');
      console.log(`  Total Properties: ${result.propertyMapping.totalProperties}`);
      console.log(`  Mapped Properties: ${result.propertyMapping.mappedProperties}`);
      if (result.propertyMapping.warnings.length > 0) {
        console.log('  Warnings:');
        result.propertyMapping.warnings.forEach((warning, index) => {
          console.log(`    ${index + 1}. ${warning}`);
        });
      }
    }

    if (result.validationResult) {
      console.log('\n✅ Validation Results:');
      console.log(`  Valid: ${result.validationResult.isValid ? '✅' : '❌'}`);
      if (result.validationResult.errors.length > 0) {
        console.log('  Errors:');
        result.validationResult.errors.forEach((error, index) => {
          console.log(`    ${index + 1}. ${error}`);
        });
      }
      if (result.validationResult.warnings.length > 0) {
        console.log('  Warnings:');
        result.validationResult.warnings.forEach((warning, index) => {
          console.log(`    ${index + 1}. ${warning}`);
        });
      }
    }
  }

  /**
   * Display compact result format
   */
  private displayCompactResult(result: BackupSchemaResult, options: BackupSchemaOptions): void {
    const statusIcon = result.success ? '✅' : '❌';
    const backupInfo = result.backup
      ? ` | 📦 ${result.backup.backupId.slice(0, 8)}... | 📊 ${result.backup.size}b`
      : '';

    const validationInfo = result.validationResult
      ? ` | ✅ ${result.validationResult.isValid ? 'Valid' : 'Invalid'}`
      : '';

    console.log(
      `${statusIcon} ${result.message}${backupInfo}${validationInfo} | ⏱️ ${result.executionTime}ms`
    );

    if (!result.success && result.error) {
      console.log(`  ❌ ${result.error}`);
    }
  }

  /**
   * Create command with API key
   */
  public static create(apiKey: string, options: { debug?: boolean; verbose?: boolean } = {}): BackupSchemaCommand {
    return new BackupSchemaCommand(apiKey, options);
  }
}

export default BackupSchemaCommand;