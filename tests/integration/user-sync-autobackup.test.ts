/**
 * Integration test for user-initiated sync with auto-backup
 * Tests user workflow scenarios with backup integration
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { BackupManager } from '../../lib/notion-markdown/services/backup/BackupManager.js';
import { SyncStatusTracker } from '../../lib/notion-markdown/services/sync/SyncStatusTracker.js';
import { CompositeKey, SyncStatusEnum } from '../../lib/notion-markdown/core/types/index.js';

describe('User-Initiated Sync with Auto-Backup Integration Test', () => {
  let backupManager: BackupManager;
  let syncTracker: SyncStatusTracker;

  beforeEach(() => {
    backupManager = new BackupManager();
    syncTracker = new SyncStatusTracker();
  });

  it('should create automatic backup before user-initiated sync', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'user-sync-schema',
      dataSourceId: 'user-sync-datasource'
    };

    const currentSchema = {
      properties: [
        { id: 'prop1', name: 'Task Title', type: 'title', config: {} },
        { id: 'prop2', name: 'Status', type: 'select', config: { options: ['TODO', 'DONE'] } }
      ]
    };

    // Simulate user initiating sync with auto-backup enabled
    const syncOptions = {
      autoBackup: true,
      validateBeforeSync: true,
      userInitiated: true,
      overwrite: false
    };

    const syncResult = await syncTracker.initiate(compositeKey, syncOptions);

    expect(syncResult.success).toBe(true);
    expect(syncResult.backupCreated).toBe(true);
    expect(syncResult.backupId).toMatch(/^backup-[a-f0-9-]+$/);
    expect(syncResult.userInitiated).toBe(true);

    // Verify backup was created automatically
    const getBackup = await backupManager.getBackup(compositeKey);
    expect(getBackup.found).toBe(true);
    expect(getBackup.backup.metadata.backupId).toBe(syncResult.backupId);

    // Verify sync status is tracked
    const syncStatus = await syncTracker.getStatus(syncResult.syncId);
    expect(syncStatus.found).toBe(true);
    expect(syncStatus.status.compositeKey).toEqual(compositeKey);
  });

  it('should handle user sync with existing backup verification', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'existing-backup-schema',
      dataSourceId: 'existing-backup-datasource'
    };

    const existingSchema = {
      properties: [
        { id: 'prop1', name: 'Title', type: 'title', config: {} }
      ]
    };

    // Create existing backup first
    const existingBackup = await backupManager.createBackup(compositeKey, existingSchema);
    expect(existingBackup.success).toBe(true);

    // User initiates sync - should verify existing backup first
    const syncOptions = {
      autoBackup: true,
      verifyExistingBackup: true,
      userInitiated: true
    };

    const syncResult = await syncTracker.initiate(compositeKey, syncOptions);

    expect(syncResult.success).toBe(true);
    expect(syncResult.existingBackupVerified).toBe(true);
    expect(syncResult.backupCreated).toBe(true); // Should create new backup even with existing one

    // Verify integrity of existing backup was checked
    const verifyResult = await backupManager.verifyIntegrity(compositeKey);
    expect(verifyResult.valid).toBe(true);
  });

  it('should provide user-friendly sync progress tracking', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'progress-tracking-schema',
      dataSourceId: 'progress-tracking-datasource'
    };

    const syncOptions = {
      autoBackup: true,
      userInitiated: true,
      trackProgress: true
    };

    const syncResult = await syncTracker.initiate(compositeKey, syncOptions);
    expect(syncResult.success).toBe(true);

    // Track progress through different stages
    const syncId = syncResult.syncId;

    // Initial status should be PENDING
    const initialStatus = await syncTracker.getStatus(syncId);
    expect(initialStatus.status.status).toBe(SyncStatusEnum.PENDING);

    // Simulate progress updates
    await syncTracker.updateStatus(syncId, SyncStatusEnum.IN_PROGRESS, {
      stage: 'backup_creation',
      progress: 25
    });

    const backupStage = await syncTracker.getStatus(syncId);
    expect(backupStage.status.status).toBe(SyncStatusEnum.IN_PROGRESS);
    expect(backupStage.status.progress).toBe(25);
    expect(backupStage.status.stage).toBe('backup_creation');

    // Continue with validation stage
    await syncTracker.updateStatus(syncId, SyncStatusEnum.IN_PROGRESS, {
      stage: 'schema_validation',
      progress: 50
    });

    const validationStage = await syncTracker.getStatus(syncId);
    expect(validationStage.status.progress).toBe(50);
    expect(validationStage.status.stage).toBe('schema_validation');

    // Complete sync
    await syncTracker.updateStatus(syncId, SyncStatusEnum.COMPLETED, {
      stage: 'completed',
      progress: 100
    });

    const completedStatus = await syncTracker.getStatus(syncId);
    expect(completedStatus.status.status).toBe(SyncStatusEnum.COMPLETED);
    expect(completedStatus.status.progress).toBe(100);
    expect(completedStatus.status.completedAt).toBeInstanceOf(Date);
  });

  it('should handle user cancellation of sync operation', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'cancellation-test-schema',
      dataSourceId: 'cancellation-test-datasource'
    };

    const syncOptions = {
      autoBackup: true,
      userInitiated: true,
      allowCancellation: true
    };

    const syncResult = await syncTracker.initiate(compositeKey, syncOptions);
    expect(syncResult.success).toBe(true);

    const syncId = syncResult.syncId;

    // Simulate user cancellation
    const cancelResult = await syncTracker.cancelSync(syncId, {
      reason: 'user_requested',
      preserveBackup: true
    });

    expect(cancelResult.cancelled).toBe(true);
    expect(cancelResult.backupPreserved).toBe(true);

    // Verify sync status shows cancellation
    const statusResult = await syncTracker.getStatus(syncId);
    expect(statusResult.status.status).toBe(SyncStatusEnum.FAILED);
    expect(statusResult.status.error).toContain('cancelled by user');

    // Verify backup was preserved
    const getBackup = await backupManager.getBackup(compositeKey);
    expect(getBackup.found).toBe(true);
  });

  it('should support dry-run mode for user validation', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'dry-run-schema',
      dataSourceId: 'dry-run-datasource'
    };

    const testSchema = {
      properties: [
        { id: 'prop1', name: 'Title', type: 'title', config: {} },
        { id: 'prop2', name: 'Priority', type: 'select', config: { options: ['Low', 'High'] } }
      ]
    };

    const syncOptions = {
      autoBackup: true,
      userInitiated: true,
      dryRun: true,
      validateOnly: true
    };

    const syncResult = await syncTracker.initiate(compositeKey, syncOptions);

    expect(syncResult.success).toBe(true);
    expect(syncResult.dryRun).toBe(true);
    expect(syncResult.validationResults).toBeDefined();
    expect(syncResult.validationResults.valid).toBe(true);
    expect(syncResult.estimatedChanges).toBeDefined();

    // In dry-run mode, no actual changes should be made
    expect(syncResult.actualChangesApplied).toBe(0);

    // But backup should still be created for safety
    expect(syncResult.backupCreated).toBe(true);

    // Verify sync status reflects dry-run mode
    const statusResult = await syncTracker.getStatus(syncResult.syncId);
    expect(statusResult.status.dryRun).toBe(true);
    expect(statusResult.status.status).toBe(SyncStatusEnum.COMPLETED);
  });

  it('should batch multiple user sync requests efficiently', async () => {
    const baseName = 'batch-sync';
    const batchSize = 5;

    const compositeKeys = Array.from({ length: batchSize }, (_, i) => ({
      schemaId: `${baseName}-schema-${i}`,
      dataSourceId: `${baseName}-datasource-${i}`
    }));

    const syncOptions = {
      autoBackup: true,
      userInitiated: true,
      batchMode: true
    };

    // Initiate batch sync operations
    const syncPromises = compositeKeys.map(key =>
      syncTracker.initiate(key, syncOptions)
    );

    const syncResults = await Promise.all(syncPromises);

    // Verify all syncs initiated successfully
    expect(syncResults.every(result => result.success)).toBe(true);
    expect(syncResults.every(result => result.backupCreated)).toBe(true);

    // Verify they can be listed as a batch
    const batchOperations = await syncTracker.listOperations({
      userInitiated: true,
      batchId: syncResults[0].batchId // Should be same for all
    });

    expect(batchOperations.operations.length).toBe(batchSize);
    expect(batchOperations.operations.every(op => op.userInitiated)).toBe(true);
  });

  it('should maintain user sync history and statistics', async () => {
    const userId = 'test-user-123';
    const compositeKeys = [
      { schemaId: 'history-schema-1', dataSourceId: 'history-datasource-1' },
      { schemaId: 'history-schema-2', dataSourceId: 'history-datasource-2' }
    ];

    // Perform multiple user syncs
    const syncResults = [];
    for (const key of compositeKeys) {
      const result = await syncTracker.initiate(key, {
        autoBackup: true,
        userInitiated: true,
        userId: userId
      });

      syncResults.push(result);

      // Complete the sync
      await syncTracker.updateStatus(result.syncId, SyncStatusEnum.COMPLETED);
    }

    // Get user sync history
    const userHistory = await syncTracker.getUserSyncHistory(userId);

    expect(userHistory.totalSyncs).toBeGreaterThanOrEqual(2);
    expect(userHistory.successfulSyncs).toBeGreaterThanOrEqual(2);
    expect(userHistory.backupsCreated).toBeGreaterThanOrEqual(2);
    expect(userHistory.recentSyncs.length).toBeGreaterThanOrEqual(2);

    // Verify timestamps are recent
    userHistory.recentSyncs.forEach(sync => {
      expect(sync.startedAt).toBeInstanceOf(Date);
      expect(sync.completedAt).toBeInstanceOf(Date);
    });
  });
});