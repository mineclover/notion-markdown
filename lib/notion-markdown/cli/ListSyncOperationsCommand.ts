/**
 * ListSyncOperationsCommand
 *
 * CLI command for listing and filtering synchronization operations
 */

import { SyncStatusTracker } from '../services/sync/SyncStatusTracker.js';
import { BackupManager } from '../services/backup/BackupManager.js';
import { APIConfig } from '../core/models/api-config.js';
import { SyncStatusEnum } from '../core/types/index.js';
import { Logger } from '../core/utils/logger.js';

export interface ListSyncOperationsOptions {
  status?: SyncStatusEnum;
  dataSourceId?: string;
  schemaId?: string;
  limit?: number;
  offset?: number;
  sortBy?: 'created' | 'updated' | 'status' | 'health';
  sortOrder?: 'asc' | 'desc';
  showStatistics?: boolean;
  format?: 'simple' | 'json' | 'structured' | 'compact' | 'table';
  verbose?: boolean;
  debug?: boolean;
}

export interface SyncOperationSummary {
  syncId: string;
  compositeKey: string;
  status: SyncStatusEnum;
  userInitiatedAt: Date;
  lastSyncAt?: Date;
  errorMessage?: string;
  retryCount: number;
  healthScore: number;
  nextRetryAt?: Date;
  duration?: number; // Time since initiation
}

export interface ListSyncOperationsResult {
  success: boolean;
  message: string;
  operations: SyncOperationSummary[];
  pagination: {
    totalCount: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
  statistics?: {
    byStatus: Record<string, number>;
    healthDistribution: {
      healthy: number; // 80-100
      warning: number; // 50-79
      critical: number; // 0-49
    };
    averageHealth: number;
    oldestOperation?: Date;
    newestOperation?: Date;
  };
  executionTime: number;
  error?: string;
}

export class ListSyncOperationsCommand {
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
   * Execute the list sync operations command
   */
  public async execute(options: ListSyncOperationsOptions): Promise<ListSyncOperationsResult> {
    const startTime = Date.now();

    try {
      this.logger.info('Listing sync operations', {
        status: options.status,
        dataSourceId: options.dataSourceId,
        limit: options.limit,
        offset: options.offset,
      });

      // Get operations list
      const operationsResult = await this.syncTracker.listOperations({
        status: options.status,
        dataSourceId: options.dataSourceId,
        limit: options.limit || 50,
        offset: options.offset || 0,
      });

      // Convert to summary format and apply additional filtering
      let operations = operationsResult.operations.map(op => this.convertToSummary(op));

      // Apply schema ID filter if specified (not directly supported by syncTracker)
      if (options.schemaId) {
        operations = operations.filter(op =>
          op.compositeKey.startsWith(`${options.schemaId}:`)
        );
      }

      // Apply sorting
      operations = this.sortOperations(operations, options.sortBy, options.sortOrder);

      // Calculate statistics if requested
      let statistics;
      if (options.showStatistics) {
        statistics = await this.calculateStatistics(operations);
      }

      const result: ListSyncOperationsResult = {
        success: true,
        message: `Found ${operations.length} sync operations`,
        operations,
        pagination: {
          totalCount: operationsResult.totalCount,
          limit: options.limit || 50,
          offset: options.offset || 0,
          hasMore: operationsResult.hasMore,
        },
        statistics,
        executionTime: Date.now() - startTime,
      };

      this.logger.info('Sync operations listed successfully', {
        operationCount: operations.length,
        totalCount: operationsResult.totalCount,
        hasMore: operationsResult.hasMore,
        executionTime: result.executionTime,
      });

      return result;

    } catch (error) {
      this.logger.error('List sync operations command failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      return {
        success: false,
        message: `Failed to list sync operations: ${error instanceof Error ? error.message : 'Unknown error'}`,
        operations: [],
        pagination: {
          totalCount: 0,
          limit: options.limit || 50,
          offset: options.offset || 0,
          hasMore: false,
        },
        executionTime: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Convert sync operation to summary format
   */
  private convertToSummary(operation: any): SyncOperationSummary {
    const compositeKey = `${operation.schemaId}:${operation.dataSourceId}`;
    const duration = Date.now() - new Date(operation.userInitiatedAt).getTime();

    return {
      syncId: operation.syncId,
      compositeKey,
      status: operation.status,
      userInitiatedAt: new Date(operation.userInitiatedAt),
      lastSyncAt: operation.lastSyncAt ? new Date(operation.lastSyncAt) : undefined,
      errorMessage: operation.errorMessage,
      retryCount: operation.retryCount,
      healthScore: operation.healthScore,
      nextRetryAt: operation.nextRetryAt ? new Date(operation.nextRetryAt) : undefined,
      duration,
    };
  }

  /**
   * Sort operations based on criteria
   */
  private sortOperations(
    operations: SyncOperationSummary[],
    sortBy: string = 'created',
    sortOrder: string = 'desc'
  ): SyncOperationSummary[] {
    const multiplier = sortOrder === 'asc' ? 1 : -1;

    return operations.sort((a, b) => {
      switch (sortBy) {
        case 'created':
          return (a.userInitiatedAt.getTime() - b.userInitiatedAt.getTime()) * multiplier;
        case 'updated': {
          const aUpdate = a.lastSyncAt || a.userInitiatedAt;
          const bUpdate = b.lastSyncAt || b.userInitiatedAt;
          return (aUpdate.getTime() - bUpdate.getTime()) * multiplier;
        }
        case 'status':
          return a.status.localeCompare(b.status) * multiplier;
        case 'health':
          return (a.healthScore - b.healthScore) * multiplier;
        default:
          return (a.userInitiatedAt.getTime() - b.userInitiatedAt.getTime()) * multiplier;
      }
    });
  }

  /**
   * Calculate statistics for operations
   */
  private async calculateStatistics(operations: SyncOperationSummary[]): Promise<{
    byStatus: Record<string, number>;
    healthDistribution: { healthy: number; warning: number; critical: number };
    averageHealth: number;
    oldestOperation?: Date;
    newestOperation?: Date;
  }> {
    const stats = await this.syncTracker.getOperationStats();

    const byStatus = { ...stats };

    const healthDistribution = {
      healthy: operations.filter(op => op.healthScore >= 80).length,
      warning: operations.filter(op => op.healthScore >= 50 && op.healthScore < 80).length,
      critical: operations.filter(op => op.healthScore < 50).length,
    };

    const averageHealth = operations.length > 0
      ? Math.round(operations.reduce((sum, op) => sum + op.healthScore, 0) / operations.length)
      : 0;

    let oldestOperation: Date | undefined;
    let newestOperation: Date | undefined;

    if (operations.length > 0) {
      const sortedByDate = operations.sort((a, b) => a.userInitiatedAt.getTime() - b.userInitiatedAt.getTime());
      oldestOperation = sortedByDate[0].userInitiatedAt;
      newestOperation = sortedByDate[sortedByDate.length - 1].userInitiatedAt;
    }

    return {
      byStatus,
      healthDistribution,
      averageHealth,
      oldestOperation,
      newestOperation,
    };
  }

  /**
   * Display formatted result
   */
  public displayResult(result: ListSyncOperationsResult, options: ListSyncOperationsOptions): void {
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
  private displaySimpleResult(result: ListSyncOperationsResult, options: ListSyncOperationsOptions): void {
    if (result.success) {
      console.log(`📋 Found ${result.operations.length} sync operations`);

      if (result.pagination.hasMore) {
        console.log(`📄 Showing ${result.pagination.offset + 1}-${result.pagination.offset + result.operations.length} of ${result.pagination.totalCount}`);
      }

      if (result.statistics && options.showStatistics) {
        console.log('\n📊 Statistics:');
        console.log(`  Average Health: ${result.statistics.averageHealth}/100`);
        console.log(`  Healthy: ${result.statistics.healthDistribution.healthy} | Warning: ${result.statistics.healthDistribution.warning} | Critical: ${result.statistics.healthDistribution.critical}`);

        const statusCounts = Object.entries(result.statistics.byStatus)
          .filter(([, count]) => count > 0)
          .map(([status, count]) => `${status}: ${count}`)
          .join(' | ');
        if (statusCounts) {
          console.log(`  Status: ${statusCounts}`);
        }
      }

      if (result.operations.length > 0) {
        console.log('\n🔄 Sync Operations:');
        result.operations.forEach((op, index) => {
          const statusIcon = this.getStatusIcon(op.status);
          const healthIcon = this.getHealthIcon(op.healthScore);
          const duration = this.formatDuration(op.duration || 0);

          console.log(`  ${index + 1}. ${statusIcon} ${op.syncId.slice(0, 8)}... | ${op.compositeKey}`);

          if (options.verbose) {
            console.log(`     Status: ${op.status} | Health: ${healthIcon} ${op.healthScore}/100 | Duration: ${duration}`);
            console.log(`     Created: ${op.userInitiatedAt.toISOString()}`);

            if (op.lastSyncAt) {
              console.log(`     Last Sync: ${op.lastSyncAt.toISOString()}`);
            }

            if (op.retryCount > 0) {
              console.log(`     Retries: ${op.retryCount}`);
            }

            if (op.errorMessage) {
              console.log(`     Error: ${op.errorMessage}`);
            }

            if (op.nextRetryAt) {
              console.log(`     Next Retry: ${op.nextRetryAt.toISOString()}`);
            }

            console.log();
          }
        });
      }
    } else {
      console.log('❌ Failed to list sync operations');
      console.log(`Error: ${result.message}`);
    }

    console.log(`⏱️ Completed in ${result.executionTime}ms`);
  }

  /**
   * Display structured result format
   */
  private displayStructuredResult(result: ListSyncOperationsResult, options: ListSyncOperationsOptions): void {
    console.log('📋 Sync Operations Report');
    console.log('=========================');

    console.log(`Status: ${result.success ? '✅ Success' : '❌ Failed'}`);
    console.log(`Message: ${result.message}`);
    console.log(`Operations Found: ${result.operations.length}`);
    console.log(`Total Operations: ${result.pagination.totalCount}`);
    console.log(`Pagination: ${result.pagination.offset + 1}-${result.pagination.offset + result.operations.length}`);
    console.log(`Has More: ${result.pagination.hasMore ? 'Yes' : 'No'}`);
    console.log(`Execution Time: ${result.executionTime}ms`);

    if (result.statistics) {
      console.log('\n📊 Statistics:');
      console.log(`  Average Health Score: ${result.statistics.averageHealth}/100`);
      console.log(`  Health Distribution:`);
      console.log(`    Healthy (80-100): ${result.statistics.healthDistribution.healthy}`);
      console.log(`    Warning (50-79): ${result.statistics.healthDistribution.warning}`);
      console.log(`    Critical (0-49): ${result.statistics.healthDistribution.critical}`);

      console.log('  Status Distribution:');
      Object.entries(result.statistics.byStatus).forEach(([status, count]) => {
        if (count > 0) {
          console.log(`    ${status}: ${count}`);
        }
      });

      if (result.statistics.oldestOperation) {
        console.log(`  Oldest Operation: ${result.statistics.oldestOperation.toISOString()}`);
      }
      if (result.statistics.newestOperation) {
        console.log(`  Newest Operation: ${result.statistics.newestOperation.toISOString()}`);
      }
    }

    console.log('\n🔄 Operation Details:');
    result.operations.forEach((op, index) => {
      console.log(`  ${index + 1}. ${op.syncId}`);
      console.log(`     Composite Key: ${op.compositeKey}`);
      console.log(`     Status: ${this.getStatusIcon(op.status)} ${op.status}`);
      console.log(`     Health Score: ${this.getHealthIcon(op.healthScore)} ${op.healthScore}/100`);
      console.log(`     Created: ${op.userInitiatedAt.toISOString()}`);
      console.log(`     Duration: ${this.formatDuration(op.duration || 0)}`);

      if (op.lastSyncAt) {
        console.log(`     Last Sync: ${op.lastSyncAt.toISOString()}`);
      }

      if (op.retryCount > 0) {
        console.log(`     Retries: ${op.retryCount}`);
      }

      if (op.errorMessage) {
        console.log(`     Error: ${op.errorMessage}`);
      }

      if (op.nextRetryAt) {
        console.log(`     Next Retry: ${op.nextRetryAt.toISOString()}`);
      }

      if (index < result.operations.length - 1) {
        console.log();
      }
    });
  }

  /**
   * Display compact result format
   */
  private displayCompactResult(result: ListSyncOperationsResult, options: ListSyncOperationsOptions): void {
    const statusIcon = result.success ? '✅' : '❌';
    const pagination = result.pagination.hasMore
      ? ` | 📄 ${result.pagination.offset + 1}-${result.pagination.offset + result.operations.length}/${result.pagination.totalCount}`
      : '';

    let summary = `${statusIcon} ${result.operations.length} operations${pagination}`;

    if (result.statistics) {
      const health = `💚${result.statistics.averageHealth}`;
      const distribution = `✅${result.statistics.healthDistribution.healthy} ⚠️${result.statistics.healthDistribution.warning} 🚨${result.statistics.healthDistribution.critical}`;
      summary += ` | ${health} | ${distribution}`;
    }

    summary += ` | ⏱️${result.executionTime}ms`;

    console.log(summary);

    if (!result.success && result.error) {
      console.log(`  ❌ ${result.error}`);
    }

    // Show failed operations
    const failedOps = result.operations.filter(op => op.status === SyncStatusEnum.FAILED);
    if (failedOps.length > 0 && failedOps.length <= 3) {
      failedOps.forEach(op => {
        console.log(`  ❌ ${op.syncId.slice(0, 8)}... | ${op.compositeKey} | ${op.errorMessage || 'Failed'}`);
      });
    }
  }

  /**
   * Display table result format
   */
  private displayTableResult(result: ListSyncOperationsResult, options: ListSyncOperationsOptions): void {
    console.log('📋 Sync Operations');
    console.log('==================');

    if (result.operations.length === 0) {
      console.log('No operations found.');
      return;
    }

    // Table headers
    const headers = ['#', 'Sync ID', 'Composite Key', 'Status', 'Health', 'Duration', 'Created'];
    const colWidths = [3, 10, 25, 12, 8, 10, 12];

    // Print header
    const headerRow = headers.map((header, i) => header.padEnd(colWidths[i])).join(' | ');
    console.log(headerRow);
    console.log('-'.repeat(headerRow.length));

    // Print rows
    result.operations.forEach((op, index) => {
      const row = [
        (index + 1).toString().padEnd(colWidths[0]),
        op.syncId.slice(0, 8) + '...'.padEnd(colWidths[1]),
        (op.compositeKey.length > 23 ? op.compositeKey.slice(0, 20) + '...' : op.compositeKey).padEnd(colWidths[2]),
        `${this.getStatusIcon(op.status)} ${op.status}`.padEnd(colWidths[3]),
        `${this.getHealthIcon(op.healthScore)} ${op.healthScore}`.padEnd(colWidths[4]),
        this.formatDuration(op.duration || 0).padEnd(colWidths[5]),
        op.userInitiatedAt.toISOString().slice(0, 10).padEnd(colWidths[6]),
      ];

      console.log(row.join(' | '));
    });

    console.log();
    if (result.pagination.hasMore) {
      console.log(`📄 Showing ${result.pagination.offset + 1}-${result.pagination.offset + result.operations.length} of ${result.pagination.totalCount} | ⏱️ ${result.executionTime}ms`);
    } else {
      console.log(`📊 Total: ${result.operations.length} operations | ⏱️ ${result.executionTime}ms`);
    }
  }

  /**
   * Get status icon for display
   */
  private getStatusIcon(status: SyncStatusEnum): string {
    switch (status) {
      case SyncStatusEnum.PENDING: return '⏳';
      case SyncStatusEnum.IN_PROGRESS: return '🔄';
      case SyncStatusEnum.COMPLETED: return '✅';
      case SyncStatusEnum.FAILED: return '❌';
      case SyncStatusEnum.CANCELLED: return '🚫';
      case SyncStatusEnum.RETRYING: return '🔄';
      default: return '❓';
    }
  }

  /**
   * Get health icon for display
   */
  private getHealthIcon(healthScore: number): string {
    if (healthScore >= 80) return '💚';
    if (healthScore >= 50) return '⚠️';
    return '🚨';
  }

  /**
   * Format duration in human-readable format
   */
  private formatDuration(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
  }

  /**
   * Create command with API key
   */
  public static create(apiKey: string, options: { debug?: boolean; verbose?: boolean } = {}): ListSyncOperationsCommand {
    return new ListSyncOperationsCommand(apiKey, options);
  }
}

export default ListSyncOperationsCommand;