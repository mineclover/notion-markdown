/**
 * Contract test for POST /sync/initiate endpoint
 * Tests the SyncStatusTracker.initiate method
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  SyncStatusTracker,
  InitiateSyncRequest,
  SyncInitiatedResponse
} from '../../lib/notion-markdown/services/sync/SyncStatusTracker.js';
import { SyncStatusEnum } from '../../lib/notion-markdown/core/types/index.js';

describe('SyncStatusTracker.initiate Contract Test', () => {
  let syncTracker: SyncStatusTracker;

  beforeEach(() => {
    syncTracker = new SyncStatusTracker();
  });

  it('should initiate sync operation successfully', async () => {
    const request: InitiateSyncRequest = {
      schemaId: 'test-schema-123',
      dataSourceId: 'test-datasource-456',
      userInitiated: true,
      autoBackup: true
    };

    const result: SyncInitiatedResponse = await syncTracker.initiate(request);

    expect(result.syncId).toMatch(/^sync-[a-f0-9-]+$/);
    expect(result.status).toBe(SyncStatusEnum.PENDING);
    expect(result.initiatedAt).toBeInstanceOf(Date);
    expect(result.backupTriggered).toBeDefined();
  });

  it('should reject initiation with invalid schema ID', async () => {
    const invalidRequest: InitiateSyncRequest = {
      schemaId: '',
      dataSourceId: 'test-datasource-456',
      userInitiated: true
    };

    await expect(syncTracker.initiate(invalidRequest)).rejects.toThrow();
  });

  it('should initiate sync without auto backup', async () => {
    const request: InitiateSyncRequest = {
      schemaId: 'test-schema-without-backup',
      dataSourceId: 'test-datasource-456',
      userInitiated: false,
      autoBackup: false
    };

    const result: SyncInitiatedResponse = await syncTracker.initiate(request);

    expect(result.syncId).toBeDefined();
    expect(result.status).toBe(SyncStatusEnum.PENDING);
    expect(result.backupTriggered).toBe(false);
  });

  it('should handle system initiated sync', async () => {
    const request: InitiateSyncRequest = {
      schemaId: 'system-schema-123',
      dataSourceId: 'system-datasource-456',
      userInitiated: false
    };

    const result: SyncInitiatedResponse = await syncTracker.initiate(request);

    expect(result.syncId).toBeDefined();
    expect(result.status).toBe(SyncStatusEnum.PENDING);
    expect(result.initiatedAt).toBeInstanceOf(Date);
  });
});