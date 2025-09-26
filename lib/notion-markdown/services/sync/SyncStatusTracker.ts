import { Logger } from '../../core/utils/logger.js';
import { CompositeKey, SyncStatusInfo, SyncStatusEnum } from '../../core/types/index.js';
import { BackupManager } from '../backup/BackupManager.js';

export interface InitiateSyncRequest {
  schemaId: string;
  dataSourceId: string;
  userInitiated: boolean;
  autoBackup?: boolean;
}

export interface SyncInitiatedResponse {
  syncId: string;
  status: SyncStatusEnum;
  initiatedAt: Date;
  backupTriggered: boolean;
}

export interface ExistenceCheckRequest {
  checks: Array<{
    schemaId: string;
    dataSourceId: string;
  }>;
}

export interface ExistenceCheckResult {
  compositeKey: string;
  exists: boolean;
  lastSyncAt?: Date;
}

export interface ExistenceCheckResponse {
  results: ExistenceCheckResult[];
}

export interface UpdateSyncStatusRequest {
  status: SyncStatusEnum;
  errorMessage?: string;
  retryCount?: number;
}

export interface SyncStatusDetail extends SyncStatusInfo {
  syncId: string;
  schemaId: string;
  dataSourceId: string;
  status: SyncStatusEnum;
  lastSyncAt?: Date;
  userInitiatedAt: Date;
  errorMessage?: string;
  retryCount: number;
  nextRetryAt?: Date;
  healthScore: number;
  updatedAt: Date;
}

export interface SyncOperationsList {
  operations: SyncStatusDetail[];
  totalCount: number;
  hasMore: boolean;
}

export interface ListSyncOperationsOptions {
  status?: SyncStatusEnum;
  dataSourceId?: string;
  limit?: number;
  offset?: number;
}

export interface SyncOperationsStorage {
  [syncId: string]: SyncStatusDetail;
}

export class SyncStatusTracker {
  private logger: Logger;
  private backupManager?: BackupManager;
  private syncOperations: SyncOperationsStorage = {};
  private compositeKeyToSyncId: Map<string, string> = new Map();

  constructor(logger?: Logger, backupManager?: BackupManager) {
    this.logger = logger || Logger.getInstance();
    this.backupManager = backupManager;
  }

  /**
   * Initiate synchronization check
   * T033: SyncStatusTracker.initiate method implementation
   */
  public async initiate(request: InitiateSyncRequest): Promise<SyncInitiatedResponse> {
    this.logger.info('Initiating sync check', {
      schemaId: request.schemaId,
      dataSourceId: request.dataSourceId,
      userInitiated: request.userInitiated,
      autoBackup: request.autoBackup
    });

    // Generate sync ID
    const syncId = this.generateSyncId();
    const initiatedAt = new Date();
    let backupTriggered = false;

    // Create composite key
    const compositeKey: CompositeKey = {
      schemaId: request.schemaId,
      dataSourceId: request.dataSourceId
    };

    // Trigger backup if requested and BackupManager is available
    if (request.autoBackup !== false && this.backupManager) {
      try {
        // Check if backup already exists for this schema
        const existingBackup = await this.backupManager.getBackup(compositeKey);

        if (!existingBackup.found) {
          this.logger.info('Creating automatic backup before sync', {
            syncId,
            compositeKey: `${compositeKey.schemaId}:${compositeKey.dataSourceId}`
          });

          // Note: In a real implementation, we would fetch the actual schema data
          // For now, we'll create a placeholder that indicates backup was attempted
          const placeholderSchemaData = {
            _syncTriggeredBackup: true,
            _syncId: syncId,
            _timestamp: initiatedAt.toISOString()
          };

          const backupResult = await this.backupManager.createBackup(
            compositeKey,
            placeholderSchemaData,
            { validateBeforeBackup: true }
          );

          backupTriggered = backupResult.success;

          if (!backupTriggered) {
            this.logger.warn('Backup creation failed during sync initiation', {
              syncId,
              error: backupResult.error
            });
          }
        } else {
          this.logger.info('Existing backup found, skipping backup creation', {
            syncId,
            compositeKey: `${compositeKey.schemaId}:${compositeKey.dataSourceId}`
          });
          backupTriggered = false; // Backup already exists
        }
      } catch (error) {
        this.logger.error('Error during backup creation in sync initiation', {
          error: (error as Error).message,
          syncId,
          compositeKey: `${compositeKey.schemaId}:${compositeKey.dataSourceId}`
        });
        backupTriggered = false;
      }
    }

    // Create sync status record
    const syncStatus: SyncStatusDetail = {
      id: syncId,
      syncId,
      schemaId: request.schemaId,
      dataSourceId: request.dataSourceId,
      status: SyncStatusEnum.PENDING,
      startedAt: initiatedAt,
      completedAt: undefined,
      error: undefined,
      lastSyncAt: undefined,
      userInitiatedAt: initiatedAt,
      errorMessage: undefined,
      retryCount: 0,
      nextRetryAt: undefined,
      healthScore: 100,
      updatedAt: initiatedAt
    };

    // Store sync operation
    this.syncOperations[syncId] = syncStatus;
    this.compositeKeyToSyncId.set(
      `${compositeKey.schemaId}:${compositeKey.dataSourceId}`,
      syncId
    );

    this.logger.info('Sync check initiated successfully', {
      syncId,
      status: syncStatus.status,
      backupTriggered
    });

    return {
      syncId,
      status: SyncStatusEnum.PENDING,
      initiatedAt,
      backupTriggered
    };
  }

  /**
   * Get synchronization status
   * T034: SyncStatusTracker.getStatus method implementation
   */
  public async getStatus(syncId: string): Promise<SyncStatusDetail | null> {
    this.logger.debug('Retrieving sync status', { syncId });

    const syncStatus = this.syncOperations[syncId];

    if (!syncStatus) {
      this.logger.warn('Sync operation not found', { syncId });
      return null;
    }

    this.logger.debug('Sync status retrieved', {
      syncId,
      status: syncStatus.status,
      retryCount: syncStatus.retryCount
    });

    return syncStatus;
  }

  /**
   * Update synchronization status
   * T035: SyncStatusTracker.updateStatus method implementation
   */
  public async updateStatus(
    syncId: string,
    request: UpdateSyncStatusRequest
  ): Promise<SyncStatusDetail | null> {
    this.logger.info('Updating sync status', {
      syncId,
      newStatus: request.status,
      retryCount: request.retryCount
    });

    const existingStatus = this.syncOperations[syncId];

    if (!existingStatus) {
      this.logger.error('Cannot update non-existent sync operation', { syncId });
      return null;
    }

    // Update the sync status
    const updatedStatus: SyncStatusDetail = {
      ...existingStatus,
      status: request.status,
      errorMessage: request.errorMessage || existingStatus.errorMessage,
      retryCount: request.retryCount ?? existingStatus.retryCount,
      updatedAt: new Date()
    };

    // Update last sync time for completed syncs
    if (request.status === SyncStatusEnum.COMPLETED) {
      updatedStatus.lastSyncAt = new Date();
      updatedStatus.healthScore = 100; // Reset health score on successful completion
    }

    // Calculate next retry time for failed syncs
    if (request.status === SyncStatusEnum.FAILED && updatedStatus.retryCount < 3) {
      const retryDelayMs = Math.pow(2, updatedStatus.retryCount) * 60000; // Exponential backoff
      updatedStatus.nextRetryAt = new Date(Date.now() + retryDelayMs);
      updatedStatus.status = SyncStatusEnum.RETRYING;
    }

    // Update health score based on status
    if (request.status === SyncStatusEnum.FAILED) {
      updatedStatus.healthScore = Math.max(0, updatedStatus.healthScore - 20);
    }

    // Store updated status
    this.syncOperations[syncId] = updatedStatus;

    this.logger.info('Sync status updated successfully', {
      syncId,
      status: updatedStatus.status,
      healthScore: updatedStatus.healthScore,
      nextRetryAt: updatedStatus.nextRetryAt?.toISOString()
    });

    return updatedStatus;
  }

  /**
   * List synchronization operations
   * T036: SyncStatusTracker.listOperations method implementation
   */
  public async listOperations(options: ListSyncOperationsOptions = {}): Promise<SyncOperationsList> {
    const { status, dataSourceId, limit = 50, offset = 0 } = options;

    this.logger.debug('Listing sync operations', {
      status,
      dataSourceId,
      limit,
      offset
    });

    // Filter operations
    let filteredOperations = Object.values(this.syncOperations);

    if (status) {
      filteredOperations = filteredOperations.filter(op => op.status === status);
    }

    if (dataSourceId) {
      filteredOperations = filteredOperations.filter(op => op.dataSourceId === dataSourceId);
    }

    // Sort by most recent first
    filteredOperations.sort((a, b) => b.userInitiatedAt.getTime() - a.userInitiatedAt.getTime());

    const totalCount = filteredOperations.length;
    const paginatedOperations = filteredOperations.slice(offset, offset + limit);
    const hasMore = offset + limit < totalCount;

    this.logger.debug('Sync operations listed', {
      totalCount,
      returnedCount: paginatedOperations.length,
      hasMore
    });

    return {
      operations: paginatedOperations,
      totalCount,
      hasMore
    };
  }

  /**
   * Check schema existence using composite keys
   * T037: SyncStatusTracker.checkSchemaExists method implementation
   */
  public async checkSchemaExists(request: ExistenceCheckRequest): Promise<ExistenceCheckResponse> {
    this.logger.debug('Checking schema existence', {
      checkCount: request.checks.length
    });

    const results: ExistenceCheckResult[] = [];

    for (const check of request.checks) {
      const compositeKeyStr = `${check.schemaId}:${check.dataSourceId}`;
      const syncId = this.compositeKeyToSyncId.get(compositeKeyStr);

      let exists = false;
      let lastSyncAt: Date | undefined = undefined;

      if (syncId) {
        const syncStatus = this.syncOperations[syncId];
        if (syncStatus) {
          exists = syncStatus.status === SyncStatusEnum.COMPLETED ||
                   syncStatus.status === SyncStatusEnum.IN_PROGRESS;
          lastSyncAt = syncStatus.lastSyncAt;
        }
      }

      // Also check with BackupManager if available
      if (!exists && this.backupManager) {
        try {
          const compositeKey: CompositeKey = {
            schemaId: check.schemaId,
            dataSourceId: check.dataSourceId
          };

          const backupResult = await this.backupManager.getBackup(compositeKey);
          if (backupResult.found) {
            exists = true;
            // Use backup creation time as last sync time if no sync record exists
            if (!lastSyncAt && backupResult.backup?.metadata.createdAt) {
              lastSyncAt = new Date(backupResult.backup.metadata.createdAt);
            }
          }
        } catch (error) {
          this.logger.warn('Error checking backup existence', {
            error: (error as Error).message,
            compositeKey: compositeKeyStr
          });
        }
      }

      results.push({
        compositeKey: compositeKeyStr,
        exists,
        lastSyncAt
      });
    }

    this.logger.debug('Schema existence check completed', {
      totalChecks: request.checks.length,
      existingSchemas: results.filter(r => r.exists).length
    });

    return { results };
  }

  /**
   * Generate unique sync ID
   */
  private generateSyncId(): string {
    return `sync_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get sync operations count by status
   */
  public getOperationStats(): { [status: string]: number } {
    const stats: { [status: string]: number } = {};

    for (const status of Object.values(SyncStatusEnum)) {
      stats[status] = 0;
    }

    for (const operation of Object.values(this.syncOperations)) {
      stats[operation.status]++;
    }

    return stats;
  }

  /**
   * Clear completed operations older than specified days
   */
  public cleanupOldOperations(daysOld = 30): number {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const operationsToRemove: string[] = [];

    for (const [syncId, operation] of Object.entries(this.syncOperations)) {
      if (operation.status === SyncStatusEnum.COMPLETED &&
          operation.updatedAt < cutoffDate) {
        operationsToRemove.push(syncId);

        // Also remove from composite key mapping
        const compositeKeyStr = `${operation.schemaId}:${operation.dataSourceId}`;
        this.compositeKeyToSyncId.delete(compositeKeyStr);
      }
    }

    // Remove the operations
    for (const syncId of operationsToRemove) {
      delete this.syncOperations[syncId];
    }

    this.logger.info('Cleaned up old sync operations', {
      removedCount: operationsToRemove.length,
      cutoffDate: cutoffDate.toISOString()
    });

    return operationsToRemove.length;
  }
}