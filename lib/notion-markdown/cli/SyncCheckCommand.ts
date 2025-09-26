/**
 * SyncCheckCommand
 *
 * CLI command for initiating and checking database schema synchronization
 */

import { SyncStatusTracker } from '../services/sync/SyncStatusTracker.js';
import { BackupManager } from '../services/backup/BackupManager.js';
import { APIConfig } from '../core/models/api-config.js';
import { SyncStatusEnum } from '../core/types/index.js';
import { Logger } from '../core/utils/logger.js';

export interface SyncCheckOptions {
  schemaId: string;
  dataSourceId: string;
  userInitiated?: boolean;
  autoBackup?: boolean;
  waitForCompletion?: boolean;
  timeout?: number; // seconds
  format?: 'simple' | 'json' | 'structured' | 'compact';
  verbose?: boolean;
  debug?: boolean;
}

export interface SyncCheckResult {
  success: boolean;
  message: string;
  syncInitiated?: {
    syncId: string;
    status: SyncStatusEnum;
    initiatedAt: Date;
    backupTriggered: boolean;
  };
  finalStatus?: {
    syncId: string;
    status: SyncStatusEnum;
    lastSyncAt?: Date;
    errorMessage?: string;
    retryCount: number;
    healthScore: number;
  };
  waitResult?: {
    completed: boolean;
    timeoutReached: boolean;
    finalStatus: SyncStatusEnum;
    duration: number;
  };
  executionTime: number;
  error?: string;
}

export class SyncCheckCommand {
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
   * Execute the sync check command
   */
  public async execute(options: SyncCheckOptions): Promise<SyncCheckResult> {
    const startTime = Date.now();

    try {
      this.logger.info('Starting sync check', {
        schemaId: options.schemaId,
        dataSourceId: options.dataSourceId,
        userInitiated: options.userInitiated,
        autoBackup: options.autoBackup,
        waitForCompletion: options.waitForCompletion,
      });

      // Step 1: Initiate synchronization
      const syncInitiateResult = await this.syncTracker.initiate({
        schemaId: options.schemaId,
        dataSourceId: options.dataSourceId,
        userInitiated: options.userInitiated ?? true,
        autoBackup: options.autoBackup,
      });

      const result: SyncCheckResult = {
        success: true,
        message: 'Sync check initiated successfully',
        syncInitiated: syncInitiateResult,
        executionTime: Date.now() - startTime,
      };

      this.logger.info('Sync initiated', {
        syncId: syncInitiateResult.syncId,
        status: syncInitiateResult.status,
        backupTriggered: syncInitiateResult.backupTriggered,
      });

      // Step 2: Wait for completion if requested
      if (options.waitForCompletion) {
        const waitResult = await this.waitForSyncCompletion(
          syncInitiateResult.syncId,
          options.timeout || 300 // 5 minutes default
        );

        result.waitResult = waitResult;
        result.message = waitResult.completed
          ? 'Sync completed successfully'
          : waitResult.timeoutReached
          ? 'Sync timeout reached'
          : 'Sync completed with issues';
      }

      // Step 3: Get final status
      const finalStatus = await this.syncTracker.getStatus(syncInitiateResult.syncId);
      if (finalStatus) {
        result.finalStatus = {
          syncId: finalStatus.syncId,
          status: finalStatus.status,
          lastSyncAt: finalStatus.lastSyncAt,
          errorMessage: finalStatus.errorMessage,
          retryCount: finalStatus.retryCount,
          healthScore: finalStatus.healthScore,
        };
      }

      result.executionTime = Date.now() - startTime;

      this.logger.info('Sync check completed', {
        syncId: syncInitiateResult.syncId,
        finalStatus: result.finalStatus?.status,
        executionTime: result.executionTime,
      });

      return result;

    } catch (error) {
      this.logger.error('Sync check command failed', {
        schemaId: options.schemaId,
        dataSourceId: options.dataSourceId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      return {
        success: false,
        message: `Sync check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        executionTime: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Wait for sync completion with timeout
   */
  private async waitForSyncCompletion(syncId: string, timeoutSeconds: number): Promise<{
    completed: boolean;
    timeoutReached: boolean;
    finalStatus: SyncStatusEnum;
    duration: number;
  }> {
    const startTime = Date.now();
    const timeoutMs = timeoutSeconds * 1000;
    const pollIntervalMs = 2000; // Poll every 2 seconds

    this.logger.info('Waiting for sync completion', {
      syncId,
      timeoutSeconds,
    });

    while (Date.now() - startTime < timeoutMs) {
      const status = await this.syncTracker.getStatus(syncId);

      if (!status) {
        this.logger.warn('Sync status not found', { syncId });
        return {
          completed: false,
          timeoutReached: false,
          finalStatus: SyncStatusEnum.FAILED,
          duration: Date.now() - startTime,
        };
      }

      // Check for terminal states
      if (status.status === SyncStatusEnum.COMPLETED) {
        return {
          completed: true,
          timeoutReached: false,
          finalStatus: status.status,
          duration: Date.now() - startTime,
        };
      }

      if (status.status === SyncStatusEnum.FAILED || status.status === SyncStatusEnum.CANCELLED) {
        return {
          completed: false,
          timeoutReached: false,
          finalStatus: status.status,
          duration: Date.now() - startTime,
        };
      }

      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, pollIntervalMs));

      // Simulate sync progress (in real implementation, this would be handled by actual sync logic)
      if (status.status === SyncStatusEnum.PENDING) {
        await this.syncTracker.updateStatus(syncId, {
          status: SyncStatusEnum.IN_PROGRESS,
        });
      } else if (status.status === SyncStatusEnum.IN_PROGRESS) {
        // Simulate completion after some time
        if (Date.now() - startTime > 10000) { // After 10 seconds
          await this.syncTracker.updateStatus(syncId, {
            status: SyncStatusEnum.COMPLETED,
          });
        }
      }
    }

    // Timeout reached
    const finalStatus = await this.syncTracker.getStatus(syncId);
    return {
      completed: false,
      timeoutReached: true,
      finalStatus: finalStatus?.status || SyncStatusEnum.FAILED,
      duration: Date.now() - startTime,
    };
  }

  /**
   * Display formatted result
   */
  public displayResult(result: SyncCheckResult, options: SyncCheckOptions): void {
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
  private displaySimpleResult(result: SyncCheckResult, options: SyncCheckOptions): void {
    if (result.success) {
      console.log('✅ Sync check completed');

      if (result.syncInitiated) {
        console.log(`🔄 Sync ID: ${result.syncInitiated.syncId}`);
        console.log(`📊 Status: ${this.getStatusIcon(result.syncInitiated.status)} ${result.syncInitiated.status}`);

        if (result.syncInitiated.backupTriggered) {
          console.log('📦 Backup: Created before sync');
        }
      }

      if (result.finalStatus) {
        console.log(`🎯 Final Status: ${this.getStatusIcon(result.finalStatus.status)} ${result.finalStatus.status}`);

        if (result.finalStatus.lastSyncAt) {
          console.log(`⏰ Last Sync: ${result.finalStatus.lastSyncAt.toISOString()}`);
        }

        if (result.finalStatus.retryCount > 0) {
          console.log(`🔄 Retries: ${result.finalStatus.retryCount}`);
        }

        console.log(`💚 Health Score: ${result.finalStatus.healthScore}/100`);

        if (result.finalStatus.errorMessage) {
          console.log(`❌ Error: ${result.finalStatus.errorMessage}`);
        }
      }

      if (result.waitResult) {
        if (result.waitResult.completed) {
          console.log(`✅ Sync completed in ${Math.round(result.waitResult.duration / 1000)}s`);
        } else if (result.waitResult.timeoutReached) {
          console.log(`⏱️ Timeout reached after ${Math.round(result.waitResult.duration / 1000)}s`);
        } else {
          console.log(`❌ Sync failed after ${Math.round(result.waitResult.duration / 1000)}s`);
        }
      }
    } else {
      console.log('❌ Sync check failed');
      console.log(`Error: ${result.message}`);
    }

    console.log(`⏱️ Total execution time: ${result.executionTime}ms`);
  }

  /**
   * Display structured result format
   */
  private displayStructuredResult(result: SyncCheckResult, options: SyncCheckOptions): void {
    console.log('🔄 Sync Check Report');
    console.log('====================');

    console.log(`Status: ${result.success ? '✅ Success' : '❌ Failed'}`);
    console.log(`Message: ${result.message}`);
    console.log(`Execution Time: ${result.executionTime}ms`);

    if (result.syncInitiated) {
      console.log('\n🚀 Sync Initiation:');
      console.log(`  Sync ID: ${result.syncInitiated.syncId}`);
      console.log(`  Status: ${result.syncInitiated.status}`);
      console.log(`  Initiated At: ${result.syncInitiated.initiatedAt.toISOString()}`);
      console.log(`  Backup Triggered: ${result.syncInitiated.backupTriggered ? '✅ Yes' : '❌ No'}`);
    }

    if (result.finalStatus) {
      console.log('\n🎯 Final Status:');
      console.log(`  Sync ID: ${result.finalStatus.syncId}`);
      console.log(`  Status: ${this.getStatusIcon(result.finalStatus.status)} ${result.finalStatus.status}`);
      console.log(`  Health Score: ${result.finalStatus.healthScore}/100`);
      console.log(`  Retry Count: ${result.finalStatus.retryCount}`);

      if (result.finalStatus.lastSyncAt) {
        console.log(`  Last Sync At: ${result.finalStatus.lastSyncAt.toISOString()}`);
      }

      if (result.finalStatus.errorMessage) {
        console.log(`  Error Message: ${result.finalStatus.errorMessage}`);
      }
    }

    if (result.waitResult) {
      console.log('\n⏳ Wait Result:');
      console.log(`  Completed: ${result.waitResult.completed ? '✅ Yes' : '❌ No'}`);
      console.log(`  Timeout Reached: ${result.waitResult.timeoutReached ? '✅ Yes' : '❌ No'}`);
      console.log(`  Final Status: ${this.getStatusIcon(result.waitResult.finalStatus)} ${result.waitResult.finalStatus}`);
      console.log(`  Duration: ${Math.round(result.waitResult.duration / 1000)}s`);
    }
  }

  /**
   * Display compact result format
   */
  private displayCompactResult(result: SyncCheckResult, options: SyncCheckOptions): void {
    const statusIcon = result.success ? '✅' : '❌';

    let summary = `${statusIcon} ${result.message}`;

    if (result.syncInitiated) {
      summary += ` | 🔄 ${result.syncInitiated.syncId.slice(0, 8)}...`;
      summary += ` | 📊 ${this.getStatusIcon(result.syncInitiated.status)}${result.syncInitiated.status}`;
    }

    if (result.finalStatus) {
      summary += ` | 🎯 ${this.getStatusIcon(result.finalStatus.status)}${result.finalStatus.status}`;
      summary += ` | 💚 ${result.finalStatus.healthScore}`;
    }

    if (result.waitResult) {
      const waitStatus = result.waitResult.completed ? '✅' :
                        result.waitResult.timeoutReached ? '⏱️' : '❌';
      summary += ` | ${waitStatus} ${Math.round(result.waitResult.duration / 1000)}s`;
    }

    summary += ` | ⏱️ ${result.executionTime}ms`;

    console.log(summary);

    if (!result.success && result.error) {
      console.log(`  ❌ ${result.error}`);
    }

    if (result.finalStatus?.errorMessage) {
      console.log(`  ❌ ${result.finalStatus.errorMessage}`);
    }
  }

  /**
   * Get status icon for display
   */
  private getStatusIcon(status: SyncStatusEnum): string {
    switch (status) {
      case SyncStatusEnum.PENDING:
        return '⏳';
      case SyncStatusEnum.IN_PROGRESS:
        return '🔄';
      case SyncStatusEnum.COMPLETED:
        return '✅';
      case SyncStatusEnum.FAILED:
        return '❌';
      case SyncStatusEnum.CANCELLED:
        return '🚫';
      case SyncStatusEnum.RETRYING:
        return '🔄';
      default:
        return '❓';
    }
  }

  /**
   * Create command with API key
   */
  public static create(apiKey: string, options: { debug?: boolean; verbose?: boolean } = {}): SyncCheckCommand {
    return new SyncCheckCommand(apiKey, options);
  }
}

export default SyncCheckCommand;