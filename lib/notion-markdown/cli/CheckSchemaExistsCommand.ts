/**
 * CheckSchemaExistsCommand
 *
 * CLI command for checking database schema existence using composite keys
 */

import { SyncStatusTracker } from '../services/sync/SyncStatusTracker.js';
import { BackupManager } from '../services/backup/BackupManager.js';
import { APIConfig } from '../core/models/api-config.js';
import { Logger } from '../core/utils/logger.js';

export interface CheckSchemaExistsOptions {
  schemas: Array<{
    schemaId: string;
    dataSourceId: string;
  }>;
  checkBackups?: boolean;
  checkSync?: boolean;
  format?: 'simple' | 'json' | 'structured' | 'compact' | 'table';
  verbose?: boolean;
  debug?: boolean;
}

export interface SchemaExistenceCheck {
  compositeKey: string;
  schemaId: string;
  dataSourceId: string;
  exists: boolean;
  lastSyncAt?: Date;
  backupExists?: boolean;
  backupCreatedAt?: Date;
  syncStatus?: string;
  source: 'sync' | 'backup' | 'none';
}

export interface CheckSchemaExistsResult {
  success: boolean;
  message: string;
  totalChecked: number;
  existingSchemas: number;
  results: SchemaExistenceCheck[];
  summary: {
    syncBased: number;
    backupBased: number;
    notFound: number;
  };
  executionTime: number;
  error?: string;
}

export class CheckSchemaExistsCommand {
  private syncTracker: SyncStatusTracker;
  private backupManager: BackupManager;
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
    this.syncTracker = new SyncStatusTracker(this.logger, this.backupManager);
  }

  /**
   * Execute the check schema exists command
   */
  public async execute(options: CheckSchemaExistsOptions): Promise<CheckSchemaExistsResult> {
    const startTime = Date.now();

    try {
      this.logger.info('Starting schema existence check', {
        schemaCount: options.schemas.length,
        checkBackups: options.checkBackups,
        checkSync: options.checkSync,
      });

      // Perform sync-based existence check
      const syncCheckResult = await this.syncTracker.checkSchemaExists({
        checks: options.schemas.map(schema => ({
          schemaId: schema.schemaId,
          dataSourceId: schema.dataSourceId,
        })),
      });

      const results: SchemaExistenceCheck[] = [];
      let syncBased = 0;
      let backupBased = 0;
      let notFound = 0;

      // Process each schema check result
      for (let i = 0; i < options.schemas.length; i++) {
        const schema = options.schemas[i];
        const syncResult = syncCheckResult.results[i];
        const compositeKey = `${schema.schemaId}:${schema.dataSourceId}`;

        let backupExists = false;
        let backupCreatedAt: Date | undefined;
        let syncStatus: string | undefined;

        // Additional backup check if requested
        if (options.checkBackups) {
          try {
            const backupResult = await this.backupManager.getBackup({
              schemaId: schema.schemaId,
              dataSourceId: schema.dataSourceId,
            });

            backupExists = backupResult.found;
            if (backupResult.backup?.metadata.createdAt) {
              backupCreatedAt = new Date(backupResult.backup.metadata.createdAt);
            }
          } catch (error) {
            this.logger.warn('Backup check failed', {
              compositeKey,
              error: error instanceof Error ? error.message : 'Unknown error',
            });
          }
        }

        // Determine existence and source
        let exists = syncResult.exists;
        let source: 'sync' | 'backup' | 'none' = 'none';

        if (syncResult.exists) {
          source = 'sync';
          syncBased++;
          syncStatus = 'found';
        } else if (backupExists) {
          exists = true;
          source = 'backup';
          backupBased++;
          syncStatus = 'not_synced';
        } else {
          notFound++;
          syncStatus = 'not_found';
        }

        results.push({
          compositeKey,
          schemaId: schema.schemaId,
          dataSourceId: schema.dataSourceId,
          exists,
          lastSyncAt: syncResult.lastSyncAt,
          backupExists: options.checkBackups ? backupExists : undefined,
          backupCreatedAt,
          syncStatus,
          source,
        });
      }

      const existingSchemas = results.filter(r => r.exists).length;

      const result: CheckSchemaExistsResult = {
        success: true,
        message: `Schema existence check completed: ${existingSchemas}/${options.schemas.length} schemas found`,
        totalChecked: options.schemas.length,
        existingSchemas,
        results,
        summary: {
          syncBased,
          backupBased,
          notFound,
        },
        executionTime: Date.now() - startTime,
      };

      this.logger.info('Schema existence check completed', {
        totalChecked: result.totalChecked,
        existing: existingSchemas,
        syncBased,
        backupBased,
        notFound,
        executionTime: result.executionTime,
      });

      return result;

    } catch (error) {
      this.logger.error('Check schema exists command failed', {
        schemaCount: options.schemas.length,
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      return {
        success: false,
        message: `Schema existence check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        totalChecked: options.schemas.length,
        existingSchemas: 0,
        results: [],
        summary: {
          syncBased: 0,
          backupBased: 0,
          notFound: options.schemas.length,
        },
        executionTime: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Display formatted result
   */
  public displayResult(result: CheckSchemaExistsResult, options: CheckSchemaExistsOptions): void {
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

      case 'table':
        this.displayTableResult(result, options);
        break;

      default:
        this.displaySimpleResult(result, options);
        break;
    }
  }

  /**
   * Display simple result format
   */
  private displaySimpleResult(result: CheckSchemaExistsResult, options: CheckSchemaExistsOptions): void {
    if (result.success) {
      console.log(`✅ Schema existence check completed`);
      console.log(`📊 Found: ${result.existingSchemas}/${result.totalChecked} schemas`);

      if (result.summary.syncBased > 0) {
        console.log(`🔄 Sync-based: ${result.summary.syncBased}`);
      }
      if (result.summary.backupBased > 0) {
        console.log(`📦 Backup-based: ${result.summary.backupBased}`);
      }
      if (result.summary.notFound > 0) {
        console.log(`❌ Not found: ${result.summary.notFound}`);
      }

      if (options.verbose) {
        console.log('\nDetailed results:');
        result.results.forEach(schema => {
          const statusIcon = schema.exists ? '✅' : '❌';
          const sourceInfo = schema.exists ? ` (${schema.source})` : '';
          console.log(`  ${statusIcon} ${schema.compositeKey}${sourceInfo}`);

          if (schema.lastSyncAt) {
            console.log(`    Last sync: ${schema.lastSyncAt.toISOString()}`);
          }
          if (schema.backupCreatedAt) {
            console.log(`    Backup created: ${schema.backupCreatedAt.toISOString()}`);
          }
        });
      }
    } else {
      console.log('❌ Schema existence check failed');
      console.log(`Error: ${result.message}`);
    }

    console.log(`⏱️ Completed in ${result.executionTime}ms`);
  }

  /**
   * Display structured result format
   */
  private displayStructuredResult(result: CheckSchemaExistsResult, options: CheckSchemaExistsOptions): void {
    console.log('🔍 Schema Existence Check Report');
    console.log('================================');

    console.log(`Status: ${result.success ? '✅ Success' : '❌ Failed'}`);
    console.log(`Message: ${result.message}`);
    console.log(`Total Checked: ${result.totalChecked}`);
    console.log(`Existing Schemas: ${result.existingSchemas}`);
    console.log(`Execution Time: ${result.executionTime}ms`);

    console.log('\n📊 Summary:');
    console.log(`  Sync-based: ${result.summary.syncBased}`);
    console.log(`  Backup-based: ${result.summary.backupBased}`);
    console.log(`  Not found: ${result.summary.notFound}`);

    console.log('\n📋 Detailed Results:');
    result.results.forEach((schema, index) => {
      console.log(`  ${index + 1}. ${schema.compositeKey}`);
      console.log(`     Schema ID: ${schema.schemaId}`);
      console.log(`     Data Source ID: ${schema.dataSourceId}`);
      console.log(`     Exists: ${schema.exists ? '✅ Yes' : '❌ No'}`);
      console.log(`     Source: ${schema.source}`);
      console.log(`     Sync Status: ${schema.syncStatus}`);

      if (schema.lastSyncAt) {
        console.log(`     Last Sync: ${schema.lastSyncAt.toISOString()}`);
      }

      if (schema.backupExists !== undefined) {
        console.log(`     Backup Exists: ${schema.backupExists ? '✅ Yes' : '❌ No'}`);
      }

      if (schema.backupCreatedAt) {
        console.log(`     Backup Created: ${schema.backupCreatedAt.toISOString()}`);
      }

      if (index < result.results.length - 1) {
        console.log();
      }
    });
  }

  /**
   * Display compact result format
   */
  private displayCompactResult(result: CheckSchemaExistsResult, options: CheckSchemaExistsOptions): void {
    const statusIcon = result.success ? '✅' : '❌';
    const summary = `${result.existingSchemas}/${result.totalChecked}`;
    const breakdown = `🔄${result.summary.syncBased} 📦${result.summary.backupBased} ❌${result.summary.notFound}`;

    console.log(`${statusIcon} ${summary} found | ${breakdown} | ⏱️${result.executionTime}ms`);

    // Show failures
    const failures = result.results.filter(r => !r.exists);
    if (failures.length > 0 && failures.length <= 5) {
      failures.forEach(schema => {
        console.log(`  ❌ ${schema.compositeKey}`);
      });
    } else if (failures.length > 5) {
      console.log(`  ❌ ${failures.length} schemas not found (use --verbose for details)`);
    }

    if (!result.success && result.error) {
      console.log(`  ❌ ${result.error}`);
    }
  }

  /**
   * Display table result format
   */
  private displayTableResult(result: CheckSchemaExistsResult, options: CheckSchemaExistsOptions): void {
    console.log('🔍 Schema Existence Check Results');
    console.log('================================');

    // Table header
    const headers = ['#', 'Composite Key', 'Exists', 'Source', 'Last Sync', 'Backup'];
    const colWidths = [3, 30, 6, 8, 12, 8];

    // Print header
    const headerRow = headers.map((header, i) => header.padEnd(colWidths[i])).join(' | ');
    console.log(headerRow);
    console.log('-'.repeat(headerRow.length));

    // Print rows
    result.results.forEach((schema, index) => {
      const row = [
        (index + 1).toString().padEnd(colWidths[0]),
        schema.compositeKey.length > 28 ? schema.compositeKey.slice(0, 25) + '...' : schema.compositeKey.padEnd(colWidths[1]),
        (schema.exists ? '✅' : '❌').padEnd(colWidths[2]),
        schema.source.padEnd(colWidths[3]),
        (schema.lastSyncAt ? schema.lastSyncAt.toISOString().slice(0, 10) : '-').padEnd(colWidths[4]),
        (schema.backupExists !== undefined ? (schema.backupExists ? '✅' : '❌') : '-').padEnd(colWidths[5]),
      ];

      console.log(row.join(' | '));
    });

    console.log();
    console.log(`📊 Summary: ${result.existingSchemas}/${result.totalChecked} found | ⏱️ ${result.executionTime}ms`);
  }

  /**
   * Create command with API key
   */
  public static create(apiKey: string, options: { debug?: boolean; verbose?: boolean } = {}): CheckSchemaExistsCommand {
    return new CheckSchemaExistsCommand(apiKey, options);
  }
}

export default CheckSchemaExistsCommand;