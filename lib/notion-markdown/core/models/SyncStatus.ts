/**
 * SyncStatus model for tracking synchronization operations
 */

import { CompositeKey, SyncStatusEnum } from '../types/index.js';

export interface SyncOptions {
  autoBackup: boolean;
  validateBeforeSync: boolean;
  overwrite: boolean;
  dryRun?: boolean;
  userInitiated?: boolean;
  batchMode?: boolean;
  timeout?: number;
}

export interface SyncProgress {
  stage: string;
  progress: number; // 0-100
  message?: string;
  estimatedTimeRemaining?: number;
}

export interface SyncResult {
  success: boolean;
  changesApplied: number;
  backupId?: string;
  errors: string[];
  warnings: string[];
  duration: number;
}

export class SyncStatus {
  public readonly syncId: string;
  public readonly compositeKey: CompositeKey;
  public readonly options: SyncOptions;
  public readonly startedAt: Date;
  public completedAt?: Date;
  public status: SyncStatusEnum;
  public progress?: SyncProgress;
  public result?: SyncResult;
  public error?: string;
  public readonly createdBy?: string;
  public readonly batchId?: string;

  constructor(
    syncId: string,
    compositeKey: CompositeKey,
    options: SyncOptions,
    metadata?: {
      createdBy?: string;
      batchId?: string;
    }
  ) {
    this.validateInputs(syncId, compositeKey, options);

    this.syncId = syncId;
    this.compositeKey = compositeKey;
    this.options = { ...options };
    this.status = SyncStatusEnum.PENDING;
    this.startedAt = new Date();
    this.createdBy = metadata?.createdBy;
    this.batchId = metadata?.batchId;
  }

  /**
   * Get sync duration in milliseconds
   */
  public getDuration(): number {
    const endTime = this.completedAt || new Date();
    return endTime.getTime() - this.startedAt.getTime();
  }

  /**
   * Get sync duration in human-readable format
   */
  public getDurationString(): string {
    const duration = this.getDuration();
    const seconds = Math.floor(duration / 1000);
    const minutes = Math.floor(seconds / 60);

    if (minutes > 0) {
      const remainingSeconds = seconds % 60;
      return `${minutes}m ${remainingSeconds}s`;
    } else {
      return `${seconds}s`;
    }
  }

  /**
   * Check if sync is completed (successfully or with failure)
   */
  public isCompleted(): boolean {
    return this.status === SyncStatusEnum.COMPLETED || this.status === SyncStatusEnum.FAILED;
  }

  /**
   * Check if sync is in progress
   */
  public isInProgress(): boolean {
    return this.status === SyncStatusEnum.IN_PROGRESS;
  }

  /**
   * Check if sync is pending
   */
  public isPending(): boolean {
    return this.status === SyncStatusEnum.PENDING;
  }

  /**
   * Check if sync failed
   */
  public hasFailed(): boolean {
    return this.status === SyncStatusEnum.FAILED;
  }

  /**
   * Check if sync succeeded
   */
  public hasSucceeded(): boolean {
    return this.status === SyncStatusEnum.COMPLETED && this.result?.success === true;
  }

  /**
   * Check if sync is user-initiated
   */
  public isUserInitiated(): boolean {
    return this.options.userInitiated === true;
  }

  /**
   * Check if sync is in dry-run mode
   */
  public isDryRun(): boolean {
    return this.options.dryRun === true;
  }

  /**
   * Check if sync has auto-backup enabled
   */
  public hasAutoBackup(): boolean {
    return this.options.autoBackup === true;
  }

  /**
   * Update sync status
   */
  public updateStatus(
    newStatus: SyncStatusEnum,
    updates?: {
      progress?: SyncProgress;
      error?: string;
      result?: SyncResult;
    }
  ): void {
    this.status = newStatus;

    if (updates) {
      if (updates.progress) {
        this.progress = { ...updates.progress };
      }

      if (updates.error) {
        this.error = updates.error;
      }

      if (updates.result) {
        this.result = { ...updates.result };
      }
    }

    // Set completion timestamp for final states
    if (this.isCompleted() && !this.completedAt) {
      this.completedAt = new Date();
    }
  }

  /**
   * Update progress information
   */
  public updateProgress(progress: SyncProgress): void {
    this.progress = { ...progress };

    // Automatically update status to IN_PROGRESS if it's still PENDING
    if (this.isPending()) {
      this.status = SyncStatusEnum.IN_PROGRESS;
    }
  }

  /**
   * Mark sync as completed successfully
   */
  public markCompleted(result: SyncResult): void {
    this.updateStatus(SyncStatusEnum.COMPLETED, { result });
  }

  /**
   * Mark sync as failed
   */
  public markFailed(error: string, partialResult?: Partial<SyncResult>): void {
    this.updateStatus(SyncStatusEnum.FAILED, {
      error,
      result: partialResult ? { success: false, ...partialResult } as SyncResult : undefined
    });
  }

  /**
   * Get sync summary for display
   */
  public getSummary(): {
    syncId: string;
    compositeKey: CompositeKey;
    status: SyncStatusEnum;
    startedAt: Date;
    completedAt?: Date;
    duration: string;
    success?: boolean;
    userInitiated: boolean;
    dryRun: boolean;
    progress?: number;
    error?: string;
  } {
    return {
      syncId: this.syncId,
      compositeKey: this.compositeKey,
      status: this.status,
      startedAt: this.startedAt,
      completedAt: this.completedAt,
      duration: this.getDurationString(),
      success: this.result?.success,
      userInitiated: this.isUserInitiated(),
      dryRun: this.isDryRun(),
      progress: this.progress?.progress,
      error: this.error
    };
  }

  /**
   * Get detailed status information
   */
  public getDetails(): {
    syncId: string;
    compositeKey: CompositeKey;
    status: SyncStatusEnum;
    options: SyncOptions;
    timeline: {
      startedAt: Date;
      completedAt?: Date;
      duration: number;
    };
    progress?: SyncProgress;
    result?: SyncResult;
    error?: string;
    metadata: {
      createdBy?: string;
      batchId?: string;
    };
  } {
    return {
      syncId: this.syncId,
      compositeKey: this.compositeKey,
      status: this.status,
      options: { ...this.options },
      timeline: {
        startedAt: this.startedAt,
        completedAt: this.completedAt,
        duration: this.getDuration()
      },
      progress: this.progress ? { ...this.progress } : undefined,
      result: this.result ? { ...this.result } : undefined,
      error: this.error,
      metadata: {
        createdBy: this.createdBy,
        batchId: this.batchId
      }
    };
  }

  /**
   * Validate sync configuration
   */
  public validate(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Validate sync ID format
    if (!this.syncId.match(/^sync-[a-f0-9-]+$/)) {
      errors.push('Invalid sync ID format');
    }

    // Validate composite key
    if (!this.compositeKey.schemaId || this.compositeKey.schemaId.trim() === '') {
      errors.push('Schema ID cannot be empty');
    }

    if (!this.compositeKey.dataSourceId || this.compositeKey.dataSourceId.trim() === '') {
      errors.push('Data source ID cannot be empty');
    }

    // Validate options
    if (this.options.timeout && this.options.timeout <= 0) {
      errors.push('Timeout must be positive');
    }

    // Validate progress if present
    if (this.progress) {
      if (this.progress.progress < 0 || this.progress.progress > 100) {
        errors.push('Progress must be between 0 and 100');
      }
    }

    // Validate state consistency
    if (this.isCompleted() && !this.completedAt) {
      errors.push('Completed sync must have completion timestamp');
    }

    if (this.hasFailed() && !this.error) {
      errors.push('Failed sync must have error message');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Serialize sync status to JSON
   */
  public toJSON(): Record<string, any> {
    return {
      syncId: this.syncId,
      compositeKey: this.compositeKey,
      options: this.options,
      status: this.status,
      startedAt: this.startedAt.toISOString(),
      completedAt: this.completedAt?.toISOString(),
      progress: this.progress,
      result: this.result,
      error: this.error,
      createdBy: this.createdBy,
      batchId: this.batchId
    };
  }

  /**
   * Create sync status from JSON
   */
  public static fromJSON(data: Record<string, any>): SyncStatus {
    const syncStatus = new SyncStatus(
      data.syncId,
      data.compositeKey,
      data.options,
      {
        createdBy: data.createdBy,
        batchId: data.batchId
      }
    );

    // Restore state
    syncStatus.status = data.status;
    syncStatus.completedAt = data.completedAt ? new Date(data.completedAt) : undefined;
    syncStatus.progress = data.progress;
    syncStatus.result = data.result;
    syncStatus.error = data.error;

    // Restore timestamps
    (syncStatus as any).startedAt = new Date(data.startedAt);

    return syncStatus;
  }

  private validateInputs(
    syncId: string,
    compositeKey: CompositeKey,
    options: SyncOptions
  ): void {
    if (!syncId || syncId.trim() === '') {
      throw new Error('Sync ID cannot be empty');
    }

    if (!compositeKey.schemaId || compositeKey.schemaId.trim() === '') {
      throw new Error('Invalid composite key: schemaId cannot be empty');
    }

    if (!compositeKey.dataSourceId || compositeKey.dataSourceId.trim() === '') {
      throw new Error('Invalid composite key: dataSourceId cannot be empty');
    }

    if (!options) {
      throw new Error('Sync options are required');
    }
  }
}

export default SyncStatus;