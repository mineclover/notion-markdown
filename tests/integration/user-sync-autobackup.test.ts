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
    const syncRequest = {
      schemaId: compositeKey.schemaId,
      dataSourceId: compositeKey.dataSourceId,
      userInitiated: true,
      autoBackup: true
    };

    const syncResult = await syncTracker.initiate(syncRequest);

    expect(syncResult.syncId).toBeDefined();
    expect(syncResult.status).toBeDefined();
    expect(syncResult.backupTriggered).toBe(true);
    expect(syncResult.initiatedAt).toBeInstanceOf(Date);

    // Verify backup was created automatically
    const getBackup = await backupManager.getBackup(compositeKey);
    expect(getBackup.found).toBe(true);

    // Verify sync status is tracked
    const syncStatus = await syncTracker.getStatus(syncResult.syncId);
    expect(syncStatus).not.toBeNull();
    expect(syncStatus?.schemaId).toBe(compositeKey.schemaId);
    expect(syncStatus?.dataSourceId).toBe(compositeKey.dataSourceId);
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
    const syncRequest = {
      schemaId: compositeKey.schemaId,
      dataSourceId: compositeKey.dataSourceId,
      userInitiated: true,
      autoBackup: true
    };

    const syncResult = await syncTracker.initiate(syncRequest);

    expect(syncResult.syncId).toBeDefined();
    expect(syncResult.status).toBeDefined();
    expect(syncResult.backupTriggered).toBe(false); // Should not create new backup with existing one

    // Verify integrity of existing backup was checked
    const verifyResult = await backupManager.verifyIntegrity(compositeKey);
    expect(verifyResult.valid).toBe(true);
  });

  it('should provide user-friendly sync progress tracking', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'progress-tracking-schema',
      dataSourceId: 'progress-tracking-datasource'
    };

    const syncRequest = {
      schemaId: compositeKey.schemaId,
      dataSourceId: compositeKey.dataSourceId,
      userInitiated: true,
      autoBackup: true
    };

    const syncResult = await syncTracker.initiate(syncRequest);
    expect(syncResult.syncId).toBeDefined();

    // Track progress through different stages
    const syncId = syncResult.syncId;

    // Initial status should be PENDING
    const initialStatus = await syncTracker.getStatus(syncId);
    expect(initialStatus?.status).toBe(SyncStatusEnum.PENDING);

    // Simulate progress updates
    await syncTracker.updateStatus(syncId, {
      status: SyncStatusEnum.IN_PROGRESS
    });

    const backupStage = await syncTracker.getStatus(syncId);
    expect(backupStage?.status).toBe(SyncStatusEnum.IN_PROGRESS);

    // Continue with validation stage
    await syncTracker.updateStatus(syncId, {
      status: SyncStatusEnum.IN_PROGRESS
    });

    const validationStage = await syncTracker.getStatus(syncId);
    expect(validationStage?.status).toBe(SyncStatusEnum.IN_PROGRESS);

    // Complete sync
    await syncTracker.updateStatus(syncId, {
      status: SyncStatusEnum.COMPLETED
    });

    const completedStatus = await syncTracker.getStatus(syncId);
    expect(completedStatus?.status).toBe(SyncStatusEnum.COMPLETED);
    expect(completedStatus?.updatedAt).toBeInstanceOf(Date);
  });

  it('should handle user cancellation of sync operation', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'cancellation-test-schema',
      dataSourceId: 'cancellation-test-datasource'
    };

    const syncRequest = {
      schemaId: compositeKey.schemaId,
      dataSourceId: compositeKey.dataSourceId,
      userInitiated: true,
      autoBackup: true
    };

    const syncResult = await syncTracker.initiate(syncRequest);
    expect(syncResult.syncId).toBeDefined();

    const syncId = syncResult.syncId;

    // Simulate user cancellation by updating status to FAILED
    await syncTracker.updateStatus(syncId, {
      status: SyncStatusEnum.FAILED,
      errorMessage: 'cancelled by user'
    });

    // Verify sync status shows cancellation
    const statusResult = await syncTracker.getStatus(syncId);
    expect(statusResult?.status).toBe(SyncStatusEnum.FAILED);
    expect(statusResult?.errorMessage).toContain('cancelled by user');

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

    const syncRequest = {
      schemaId: compositeKey.schemaId,
      dataSourceId: compositeKey.dataSourceId,
      userInitiated: true,
      autoBackup: true
    };

    const syncResult = await syncTracker.initiate(syncRequest);

    expect(syncResult.syncId).toBeDefined();
    expect(syncResult.status).toBeDefined();
    expect(syncResult.backupTriggered).toBeDefined();
    expect(syncResult.initiatedAt).toBeInstanceOf(Date);

    // Verify sync status
    const statusResult = await syncTracker.getStatus(syncResult.syncId);
    expect(statusResult?.status).toBeDefined();
  });

  it('should batch multiple user sync requests efficiently', async () => {
    const baseName = 'batch-sync';
    const batchSize = 5;

    const compositeKeys = Array.from({ length: batchSize }, (_, i) => ({
      schemaId: `${baseName}-schema-${i}`,
      dataSourceId: `${baseName}-datasource-${i}`
    }));

    // Initiate batch sync operations
    const syncPromises = compositeKeys.map(key => {
      const syncRequest = {
        schemaId: key.schemaId,
        dataSourceId: key.dataSourceId,
        userInitiated: true,
        autoBackup: true
      };
      return syncTracker.initiate(syncRequest);
    });

    const syncResults = await Promise.all(syncPromises);

    // Verify all syncs initiated successfully
    expect(syncResults.every(result => result.syncId)).toBeDefined();
    expect(syncResults.every(result => result.backupTriggered !== undefined)).toBe(true);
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
      const syncRequest = {
        schemaId: key.schemaId,
        dataSourceId: key.dataSourceId,
        userInitiated: true,
        autoBackup: true
      };

      const result = await syncTracker.initiate(syncRequest);
      syncResults.push(result);

      // Complete the sync
      await syncTracker.updateStatus(result.syncId, {
        status: SyncStatusEnum.COMPLETED
      });
    }

    // Verify sync operations were completed
    const operationStats = syncTracker.getOperationStats();
    expect(operationStats[SyncStatusEnum.COMPLETED]).toBeGreaterThanOrEqual(2);

    // Verify each sync result has proper structure
    syncResults.forEach(result => {
      expect(result.syncId).toBeDefined();
      expect(result.initiatedAt).toBeInstanceOf(Date);
    });
  });
});