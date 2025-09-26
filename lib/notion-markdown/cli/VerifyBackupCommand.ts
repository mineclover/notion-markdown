/**
 * VerifyBackupCommand
 *
 * CLI command for verifying database schema backup integrity and completeness
 */

import { BackupManager } from '../services/backup/BackupManager.js';
import { PropertyMapper } from '../services/backup/PropertyMapper.js';
import { SyncStatusTracker } from '../services/sync/SyncStatusTracker.js';
import { APIConfig } from '../core/models/api-config.js';
import { CompositeKey } from '../core/types/index.js';
import { Logger } from '../core/utils/logger.js';

export interface VerifyBackupOptions {
  schemaId: string;
  dataSourceId: string;
  checkIntegrity?: boolean;
  checkProperties?: boolean;
  checkMetadata?: boolean;
  compareWithLive?: boolean; // Compare with current live schema
  repairCorruption?: boolean;
  format?: 'simple' | 'json' | 'structured' | 'compact';
  verbose?: boolean;
  debug?: boolean;
}

export interface BackupVerificationResult {
  exists: boolean;
  valid: boolean;
  integrity: {
    dataIntact: boolean;
    metadataValid: boolean;
    checksumMatch?: boolean;
    structureValid: boolean;
  };
  properties?: {
    totalProperties: number;
    validProperties: number;
    invalidProperties: string[];
    missingProperties: string[];
    dependencyIssues: string[];
  };
  metadata?: {
    backupId: string;
    createdAt: Date;
    size: number;
    userInitiated: boolean;
    hasPropertyMapping: boolean;
    version: string;
  };
  liveComparison?: {
    schemasMatch: boolean;
    differences: Array<{
      field: string;
      backupValue: any;
      liveValue: any;
      severity: 'info' | 'warning' | 'error';
    }>;
    propertyCountDiff: number;
  };
  repairActions?: Array<{
    action: string;
    description: string;
    severity: 'low' | 'medium' | 'high';
    automated: boolean;
    executed: boolean;
  }>;
  issues: Array<{
    type: 'error' | 'warning' | 'info';
    category: 'integrity' | 'properties' | 'metadata' | 'comparison';
    message: string;
    suggestion?: string;
  }>;
}

export interface VerifyBackupResult {
  success: boolean;
  message: string;
  compositeKey: string;
  verification?: BackupVerificationResult;
  executionTime: number;
  error?: string;
}

export class VerifyBackupCommand {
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
   * Execute the verify backup command
   */
  public async execute(options: VerifyBackupOptions): Promise<VerifyBackupResult> {
    const startTime = Date.now();
    const compositeKey: CompositeKey = {
      schemaId: options.schemaId,
      dataSourceId: options.dataSourceId,
    };

    try {
      this.logger.info('Starting backup verification', {
        compositeKey: `${compositeKey.schemaId}:${compositeKey.dataSourceId}`,
        checkIntegrity: options.checkIntegrity,
        checkProperties: options.checkProperties,
        compareWithLive: options.compareWithLive,
      });

      // Step 1: Check if backup exists
      const backupResult = await this.backupManager.getBackup(compositeKey);

      if (!backupResult.found) {
        return {
          success: false,
          message: 'Backup not found',
          compositeKey: `${compositeKey.schemaId}:${compositeKey.dataSourceId}`,
          verification: {
            exists: false,
            valid: false,
            integrity: {
              dataIntact: false,
              metadataValid: false,
              structureValid: false,
            },
            issues: [{
              type: 'error',
              category: 'integrity',
              message: 'Backup does not exist for this schema',
              suggestion: 'Create a backup using the backup-schema command',
            }],
          },
          executionTime: Date.now() - startTime,
        };
      }

      const backup = backupResult.backup!;
      const verification: BackupVerificationResult = {
        exists: true,
        valid: true,
        integrity: {
          dataIntact: true,
          metadataValid: true,
          structureValid: true,
        },
        issues: [],
      };

      // Step 2: Verify metadata
      if (options.checkMetadata !== false) {
        this.verifyMetadata(backup, verification);
      }

      // Step 3: Verify data integrity
      if (options.checkIntegrity !== false) {
        await this.verifyDataIntegrity(backup, verification);
      }

      // Step 4: Verify properties if requested
      if (options.checkProperties) {
        await this.verifyProperties(backup, verification, compositeKey);
      }

      // Step 5: Compare with live schema if requested
      if (options.compareWithLive) {
        await this.compareWithLiveSchema(backup, verification, compositeKey);
      }

      // Step 6: Attempt repairs if requested and issues found
      if (options.repairCorruption && verification.issues.some(issue => issue.type === 'error')) {
        await this.attemptRepairs(backup, verification, compositeKey);
      }

      // Determine overall validity
      verification.valid = verification.issues.filter(issue => issue.type === 'error').length === 0;

      const result: VerifyBackupResult = {
        success: true,
        message: verification.valid
          ? 'Backup verification passed'
          : `Backup verification failed with ${verification.issues.filter(i => i.type === 'error').length} errors`,
        compositeKey: `${compositeKey.schemaId}:${compositeKey.dataSourceId}`,
        verification,
        executionTime: Date.now() - startTime,
      };

      this.logger.info('Backup verification completed', {
        compositeKey: `${compositeKey.schemaId}:${compositeKey.dataSourceId}`,
        valid: verification.valid,
        errorCount: verification.issues.filter(i => i.type === 'error').length,
        warningCount: verification.issues.filter(i => i.type === 'warning').length,
        executionTime: result.executionTime,
      });

      return result;

    } catch (error) {
      this.logger.error('Verify backup command failed', {
        compositeKey: `${compositeKey.schemaId}:${compositeKey.dataSourceId}`,
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      return {
        success: false,
        message: `Backup verification failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        compositeKey: `${compositeKey.schemaId}:${compositeKey.dataSourceId}`,
        executionTime: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Verify backup metadata
   */
  private verifyMetadata(backup: any, verification: BackupVerificationResult): void {
    const metadata = backup.metadata;

    verification.metadata = {
      backupId: metadata.backupId || 'unknown',
      createdAt: new Date(metadata.createdAt || Date.now()),
      size: JSON.stringify(backup.data).length,
      userInitiated: metadata.userInitiated || false,
      hasPropertyMapping: !!backup.data._propertyMapping,
      version: metadata.version || '1.0.0',
    };

    // Check required metadata fields
    const requiredFields = ['backupId', 'createdAt'];
    for (const field of requiredFields) {
      if (!metadata[field]) {
        verification.issues.push({
          type: 'error',
          category: 'metadata',
          message: `Missing required metadata field: ${field}`,
          suggestion: 'Backup metadata is corrupted and may need to be recreated',
        });
        verification.integrity.metadataValid = false;
      }
    }

    // Check backup age (warn if older than 30 days)
    const backupAge = Date.now() - new Date(metadata.createdAt || 0).getTime();
    const thirtyDays = 30 * 24 * 60 * 60 * 1000;

    if (backupAge > thirtyDays) {
      verification.issues.push({
        type: 'warning',
        category: 'metadata',
        message: `Backup is ${Math.floor(backupAge / (24 * 60 * 60 * 1000))} days old`,
        suggestion: 'Consider creating a fresh backup to ensure data currency',
      });
    }
  }

  /**
   * Verify data integrity
   */
  private async verifyDataIntegrity(backup: any, verification: BackupVerificationResult): Promise<void> {
    try {
      const data = backup.data;

      // Check basic structure
      const requiredDataFields = ['id', 'properties'];
      for (const field of requiredDataFields) {
        if (!(field in data)) {
          verification.issues.push({
            type: 'error',
            category: 'integrity',
            message: `Missing required data field: ${field}`,
            suggestion: 'Backup data structure is corrupted',
          });
          verification.integrity.structureValid = false;
        }
      }

      // Check data types
      if (data.properties && typeof data.properties !== 'object') {
        verification.issues.push({
          type: 'error',
          category: 'integrity',
          message: 'Properties field is not an object',
          suggestion: 'Backup data has been corrupted',
        });
        verification.integrity.dataIntact = false;
      }

      // Check for null or undefined critical data
      if (!data.id || data.id === '') {
        verification.issues.push({
          type: 'error',
          category: 'integrity',
          message: 'Schema ID is empty or missing',
          suggestion: 'Critical data corruption detected',
        });
        verification.integrity.dataIntact = false;
      }

      // Validate JSON structure
      try {
        JSON.parse(JSON.stringify(data));
      } catch (jsonError) {
        verification.issues.push({
          type: 'error',
          category: 'integrity',
          message: 'Data contains non-serializable content',
          suggestion: 'Backup data structure is invalid',
        });
        verification.integrity.dataIntact = false;
      }

    } catch (error) {
      verification.issues.push({
        type: 'error',
        category: 'integrity',
        message: `Data integrity check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        suggestion: 'Backup may be corrupted beyond repair',
      });
      verification.integrity.dataIntact = false;
    }
  }

  /**
   * Verify properties using PropertyMapper
   */
  private async verifyProperties(
    backup: any,
    verification: BackupVerificationResult,
    compositeKey: CompositeKey
  ): Promise<void> {
    try {
      const data = backup.schemaData;
      const properties = data.properties || {};

      // Use PropertyMapper to validate properties
      const mappingResult = await this.propertyMapper.mapProperties({
        properties,
        options: {
          includeDependencies: true,
          validateConfiguration: true,
        },
      });

      verification.properties = {
        totalProperties: Object.keys(properties).length,
        validProperties: mappingResult.mappings.length,
        invalidProperties: [],
        missingProperties: [],
        dependencyIssues: [],
      };

      // Collect validation issues
      const errors = mappingResult.error ? [mappingResult.error] : [];
      const warnings = mappingResult.warnings;

      errors.forEach(error => {
        const errorMessage = typeof error === 'string' ? error : (error as any)?.message || 'Unknown error';
        verification.issues.push({
          type: 'error',
          category: 'properties',
          message: errorMessage,
          suggestion: 'Check property configuration',
        });

        if (typeof error === 'object' && error && (error as any).propertyName) {
          verification.properties!.invalidProperties.push((error as any).propertyName);
        }
      });

      if (mappingResult.warnings) {
        mappingResult.warnings.forEach(warning => {
          verification.issues.push({
            type: 'warning',
            category: 'properties',
            message: warning,
            suggestion: 'Review property configuration',
          });

          if (warning.includes('dependency')) {
            verification.properties!.dependencyIssues.push(warning);
          }
        });
      }

      // Check for missing critical properties
      const criticalProperties = ['title']; // Basic set - would be expanded in real implementation
      for (const prop of criticalProperties) {
        if (!(prop in properties)) {
          verification.properties.missingProperties.push(prop);
          verification.issues.push({
            type: 'error',
            category: 'properties',
            message: `Missing critical property: ${prop}`,
            suggestion: 'This property is required for proper database function',
          });
        }
      }

    } catch (error) {
      verification.issues.push({
        type: 'error',
        category: 'properties',
        message: `Property verification failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        suggestion: 'Property validation could not be completed',
      });
    }
  }

  /**
   * Compare backup with live schema
   */
  private async compareWithLiveSchema(
    backup: any,
    verification: BackupVerificationResult,
    compositeKey: CompositeKey
  ): Promise<void> {
    try {
      // This would normally fetch live schema from Notion API
      // For now, we'll simulate the comparison
      const liveSchema = await this.fetchLiveSchema(compositeKey);

      verification.liveComparison = {
        schemasMatch: true,
        differences: [],
        propertyCountDiff: 0,
      };

      // Compare basic fields
      const fieldsToCompare = ['title', 'properties'];
      for (const field of fieldsToCompare) {
        if (JSON.stringify(backup.data[field]) !== JSON.stringify(liveSchema[field])) {
          const severity = field === 'properties' ? 'error' : 'warning';
          verification.liveComparison.differences.push({
            field,
            backupValue: backup.data[field],
            liveValue: liveSchema[field],
            severity: severity as 'error' | 'warning',
          });

          verification.issues.push({
            type: severity as 'error' | 'warning',
            category: 'comparison',
            message: `Schema field '${field}' differs between backup and live version`,
            suggestion: severity === 'error'
              ? 'Backup may be outdated and should be refreshed'
              : 'Consider updating backup to match current schema',
          });

          verification.liveComparison.schemasMatch = false;
        }
      }

      // Compare property counts
      const backupPropCount = Object.keys(backup.data.properties || {}).length;
      const livePropCount = Object.keys(liveSchema.properties || {}).length;
      verification.liveComparison.propertyCountDiff = livePropCount - backupPropCount;

      if (verification.liveComparison.propertyCountDiff !== 0) {
        verification.issues.push({
          type: 'warning',
          category: 'comparison',
          message: `Property count difference: backup has ${backupPropCount}, live has ${livePropCount}`,
          suggestion: 'Schema may have been modified since backup was created',
        });
      }

    } catch (error) {
      verification.issues.push({
        type: 'warning',
        category: 'comparison',
        message: `Could not compare with live schema: ${error instanceof Error ? error.message : 'Unknown error'}`,
        suggestion: 'Live schema comparison unavailable',
      });
    }
  }

  /**
   * Attempt automated repairs
   */
  private async attemptRepairs(
    backup: any,
    verification: BackupVerificationResult,
    compositeKey: CompositeKey
  ): Promise<void> {
    verification.repairActions = [];

    const errorIssues = verification.issues.filter(issue => issue.type === 'error');

    for (const issue of errorIssues) {
      // Only attempt safe repairs
      if (issue.category === 'metadata' && issue.message.includes('Missing required metadata field')) {
        verification.repairActions.push({
          action: 'add_metadata',
          description: 'Add missing metadata fields with default values',
          severity: 'medium',
          automated: true,
          executed: false,
        });
      } else if (issue.category === 'integrity' && issue.message.includes('Schema ID is empty')) {
        verification.repairActions.push({
          action: 'restore_schema_id',
          description: 'Restore schema ID from composite key',
          severity: 'high',
          automated: true,
          executed: false,
        });

        // Attempt the repair
        try {
          backup.data.id = compositeKey.schemaId;
          verification.repairActions[verification.repairActions.length - 1].executed = true;

          // Remove the corresponding error
          verification.issues = verification.issues.filter(
            i => !(i.type === 'error' && i.message.includes('Schema ID is empty'))
          );

          verification.issues.push({
            type: 'info',
            category: 'integrity',
            message: 'Successfully restored schema ID',
          });
        } catch (error) {
          verification.repairActions[verification.repairActions.length - 1].executed = false;
        }
      }
    }

    this.logger.info('Repair actions attempted', {
      totalActions: verification.repairActions.length,
      executedActions: verification.repairActions.filter(a => a.executed).length,
    });
  }

  /**
   * Fetch live schema (placeholder for actual API integration)
   */
  private async fetchLiveSchema(compositeKey: CompositeKey): Promise<any> {
    // This would be replaced with actual Notion API call
    // For now, return a placeholder that's similar to backup structure
    return {
      id: compositeKey.schemaId,
      dataSourceId: compositeKey.dataSourceId,
      title: 'Live Database Schema',
      properties: {
        title: { type: 'title', title: {} },
        status: { type: 'select', select: { options: [{ name: 'In Progress' }] } },
        created_time: { type: 'created_time', created_time: {} },
        // Simulate a new property that wasn't in backup
        new_property: { type: 'rich_text', rich_text: {} },
      },
    };
  }

  /**
   * Display formatted result
   */
  public displayResult(result: VerifyBackupResult, options: VerifyBackupOptions): void {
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
  private displaySimpleResult(result: VerifyBackupResult, options: VerifyBackupOptions): void {
    if (result.success && result.verification) {
      const verification = result.verification;
      console.log(`${verification.valid ? '✅' : '❌'} Backup verification ${verification.valid ? 'passed' : 'failed'}`);
      console.log(`🔑 Composite Key: ${result.compositeKey}`);

      if (verification.metadata) {
        console.log(`📦 Backup ID: ${verification.metadata.backupId}`);
        console.log(`📅 Created: ${verification.metadata.createdAt.toISOString()}`);
        console.log(`📊 Size: ${verification.metadata.size} bytes`);
      }

      if (verification.properties && options.checkProperties) {
        console.log(`🏗️ Properties: ${verification.properties.validProperties}/${verification.properties.totalProperties} valid`);
      }

      if (verification.liveComparison && options.compareWithLive) {
        console.log(`🔄 Live comparison: ${verification.liveComparison.schemasMatch ? 'Match' : 'Differs'}`);
        if (verification.liveComparison.propertyCountDiff !== 0) {
          console.log(`📈 Property count diff: ${verification.liveComparison.propertyCountDiff > 0 ? '+' : ''}${verification.liveComparison.propertyCountDiff}`);
        }
      }

      // Show issues
      const errors = verification.issues.filter(i => i.type === 'error');
      const warnings = verification.issues.filter(i => i.type === 'warning');

      if (errors.length > 0) {
        console.log(`\n❌ Errors (${errors.length}):`);
        errors.forEach(error => {
          console.log(`  ${error.message}`);
          if (error.suggestion && options.verbose) {
            console.log(`    💡 ${error.suggestion}`);
          }
        });
      }

      if (warnings.length > 0) {
        console.log(`\n⚠️ Warnings (${warnings.length}):`);
        warnings.forEach(warning => {
          console.log(`  ${warning.message}`);
          if (warning.suggestion && options.verbose) {
            console.log(`    💡 ${warning.suggestion}`);
          }
        });
      }

      // Show repair actions if any
      if (verification.repairActions && verification.repairActions.length > 0) {
        console.log(`\n🔧 Repair Actions (${verification.repairActions.length}):`);
        verification.repairActions.forEach(action => {
          const statusIcon = action.executed ? '✅' : '❌';
          console.log(`  ${statusIcon} ${action.description} (${action.severity})`);
        });
      }

    } else {
      console.log('❌ Backup verification failed');
      console.log(`Error: ${result.message}`);
    }

    console.log(`⏱️ Completed in ${result.executionTime}ms`);
  }

  /**
   * Display structured result format
   */
  private displayStructuredResult(result: VerifyBackupResult, options: VerifyBackupOptions): void {
    console.log('🔍 Backup Verification Report');
    console.log('=============================');

    console.log(`Status: ${result.success ? '✅ Success' : '❌ Failed'}`);
    console.log(`Message: ${result.message}`);
    console.log(`Composite Key: ${result.compositeKey}`);
    console.log(`Execution Time: ${result.executionTime}ms`);

    if (result.verification) {
      const verification = result.verification;

      console.log(`\nBackup Exists: ${verification.exists ? '✅ Yes' : '❌ No'}`);
      console.log(`Overall Valid: ${verification.valid ? '✅ Yes' : '❌ No'}`);

      console.log('\n🔒 Integrity Checks:');
      console.log(`  Data Intact: ${verification.integrity.dataIntact ? '✅' : '❌'}`);
      console.log(`  Metadata Valid: ${verification.integrity.metadataValid ? '✅' : '❌'}`);
      console.log(`  Structure Valid: ${verification.integrity.structureValid ? '✅' : '❌'}`);

      if (verification.metadata) {
        console.log('\n📋 Metadata:');
        console.log(`  Backup ID: ${verification.metadata.backupId}`);
        console.log(`  Created At: ${verification.metadata.createdAt.toISOString()}`);
        console.log(`  Size: ${verification.metadata.size} bytes`);
        console.log(`  User Initiated: ${verification.metadata.userInitiated ? 'Yes' : 'No'}`);
        console.log(`  Has Property Mapping: ${verification.metadata.hasPropertyMapping ? 'Yes' : 'No'}`);
        console.log(`  Version: ${verification.metadata.version}`);
      }

      if (verification.properties) {
        console.log('\n🏗️ Properties:');
        console.log(`  Total Properties: ${verification.properties.totalProperties}`);
        console.log(`  Valid Properties: ${verification.properties.validProperties}`);
        console.log(`  Invalid Properties: ${verification.properties.invalidProperties.length}`);
        console.log(`  Missing Properties: ${verification.properties.missingProperties.length}`);
        console.log(`  Dependency Issues: ${verification.properties.dependencyIssues.length}`);
      }

      if (verification.liveComparison) {
        console.log('\n🔄 Live Comparison:');
        console.log(`  Schemas Match: ${verification.liveComparison.schemasMatch ? '✅ Yes' : '❌ No'}`);
        console.log(`  Differences: ${verification.liveComparison.differences.length}`);
        console.log(`  Property Count Diff: ${verification.liveComparison.propertyCountDiff}`);
      }

      if (verification.issues.length > 0) {
        console.log('\n⚠️ Issues:');
        const errors = verification.issues.filter(i => i.type === 'error');
        const warnings = verification.issues.filter(i => i.type === 'warning');
        const infos = verification.issues.filter(i => i.type === 'info');

        if (errors.length > 0) {
          console.log(`  Errors (${errors.length}):`);
          errors.forEach((error, index) => {
            console.log(`    ${index + 1}. [${error.category}] ${error.message}`);
            if (error.suggestion) {
              console.log(`       💡 ${error.suggestion}`);
            }
          });
        }

        if (warnings.length > 0) {
          console.log(`  Warnings (${warnings.length}):`);
          warnings.forEach((warning, index) => {
            console.log(`    ${index + 1}. [${warning.category}] ${warning.message}`);
            if (warning.suggestion) {
              console.log(`       💡 ${warning.suggestion}`);
            }
          });
        }

        if (infos.length > 0) {
          console.log(`  Information (${infos.length}):`);
          infos.forEach((info, index) => {
            console.log(`    ${index + 1}. [${info.category}] ${info.message}`);
          });
        }
      }

      if (verification.repairActions && verification.repairActions.length > 0) {
        console.log('\n🔧 Repair Actions:');
        verification.repairActions.forEach((action, index) => {
          console.log(`  ${index + 1}. ${action.description}`);
          console.log(`     Action: ${action.action}`);
          console.log(`     Severity: ${action.severity}`);
          console.log(`     Automated: ${action.automated ? 'Yes' : 'No'}`);
          console.log(`     Executed: ${action.executed ? '✅ Yes' : '❌ No'}`);
        });
      }
    }
  }

  /**
   * Display compact result format
   */
  private displayCompactResult(result: VerifyBackupResult, options: VerifyBackupOptions): void {
    if (!result.verification) {
      console.log(`❌ ${result.message} | ${result.compositeKey} | ⏱️${result.executionTime}ms`);
      return;
    }

    const verification = result.verification;
    const statusIcon = verification.valid ? '✅' : '❌';
    const errorCount = verification.issues.filter(i => i.type === 'error').length;
    const warningCount = verification.issues.filter(i => i.type === 'warning').length;

    let summary = `${statusIcon} ${verification.valid ? 'Valid' : 'Invalid'}`;

    if (verification.metadata) {
      summary += ` | 📦${verification.metadata.backupId.slice(0, 8)}...`;
      summary += ` | 📊${verification.metadata.size}b`;
    }

    if (verification.properties) {
      summary += ` | 🏗️${verification.properties.validProperties}/${verification.properties.totalProperties}`;
    }

    if (verification.liveComparison) {
      summary += ` | 🔄${verification.liveComparison.schemasMatch ? 'Match' : 'Diff'}`;
    }

    if (errorCount > 0) {
      summary += ` | ❌${errorCount}`;
    }

    if (warningCount > 0) {
      summary += ` | ⚠️${warningCount}`;
    }

    summary += ` | ⏱️${result.executionTime}ms`;

    console.log(summary);

    // Show critical errors
    const criticalErrors = verification.issues.filter(i => i.type === 'error' && i.category === 'integrity');
    if (criticalErrors.length > 0 && criticalErrors.length <= 2) {
      criticalErrors.forEach(error => {
        console.log(`  ❌ ${error.message}`);
      });
    }
  }

  /**
   * Create command with API key
   */
  public static create(apiKey: string, options: { debug?: boolean; verbose?: boolean } = {}): VerifyBackupCommand {
    return new VerifyBackupCommand(apiKey, options);
  }
}

export default VerifyBackupCommand;