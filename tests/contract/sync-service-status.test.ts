/**
 * Contract test for GET /sync/status/{syncId} endpoint
 * Tests the SyncStatusTracker.getStatus method
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  SyncStatusTracker,
  InitiateSyncRequest,
  SyncInitiatedResponse,
  UpdateSyncStatusRequest,
  SyncStatusDetail
} from '../../lib/notion-markdown/services/sync/SyncStatusTracker.js';
import { SyncStatusEnum } from '../../lib/notion-markdown/core/types/index.js';

describe('SyncStatusTracker.getStatus Contract Test', () => {
  let syncTracker: SyncStatusTracker;

  beforeEach(() => {
    syncTracker = new SyncStatusTracker();
  });

  it('should retrieve status for existing sync operation', async () => {
    const request: InitiateSyncRequest = {
      schemaId: 'test-schema-123',
      dataSourceId: 'test-datasource-456',
      userInitiated: true
    };

    // Initiate sync first
    const initResult: SyncInitiatedResponse = await syncTracker.initiate(request);

    // Get status
    const statusResult: SyncStatusDetail | null = await syncTracker.getStatus(initResult.syncId);

    expect(statusResult).toBeDefined();
    expect(statusResult!.syncId).toBe(initResult.syncId);
    expect(statusResult!.status).toBe(SyncStatusEnum.PENDING);
    expect(statusResult!.startedAt).toBeInstanceOf(Date);
    expect(statusResult!.schemaId).toBe('test-schema-123');
    expect(statusResult!.dataSourceId).toBe('test-datasource-456');
  });

  it('should return null for non-existent sync operation', async () => {
    const statusResult: SyncStatusDetail | null = await syncTracker.getStatus('non-existent-sync-id');

    expect(statusResult).toBeNull();
  });

  it('should track status updates over time', async () => {
    const request: InitiateSyncRequest = {
      schemaId: 'status-update-schema',
      dataSourceId: 'status-update-datasource',
      userInitiated: true
    };

    const initResult: SyncInitiatedResponse = await syncTracker.initiate(request);

    // Check initial status
    const initialStatus = await syncTracker.getStatus(initResult.syncId);
    expect(initialStatus!.status).toBe(SyncStatusEnum.PENDING);

    // Update to IN_PROGRESS
    const updateRequest1: UpdateSyncStatusRequest = {
      status: SyncStatusEnum.IN_PROGRESS
    };
    await syncTracker.updateStatus(initResult.syncId, updateRequest1);

    const progressStatus = await syncTracker.getStatus(initResult.syncId);
    expect(progressStatus!.status).toBe(SyncStatusEnum.IN_PROGRESS);

    // Update to COMPLETED
    const updateRequest2: UpdateSyncStatusRequest = {
      status: SyncStatusEnum.COMPLETED
    };
    await syncTracker.updateStatus(initResult.syncId, updateRequest2);

    const completedStatus = await syncTracker.getStatus(initResult.syncId);
    expect(completedStatus!.status).toBe(SyncStatusEnum.COMPLETED);
    expect(completedStatus!.completedAt).toBeInstanceOf(Date);
  });

  it('should handle error status updates', async () => {
    const request: InitiateSyncRequest = {
      schemaId: 'error-test-schema',
      dataSourceId: 'error-test-datasource',
      userInitiated: true
    };

    const initResult: SyncInitiatedResponse = await syncTracker.initiate(request);

    // Update to FAILED with error message
    const updateRequest: UpdateSyncStatusRequest = {
      status: SyncStatusEnum.FAILED,
      errorMessage: 'Test error occurred'
    };

    await syncTracker.updateStatus(initResult.syncId, updateRequest);

    const errorStatus = await syncTracker.getStatus(initResult.syncId);
    expect(errorStatus!.status).toBe(SyncStatusEnum.FAILED);
    expect(errorStatus!.error).toBe('Test error occurred');
    expect(errorStatus!.completedAt).toBeInstanceOf(Date);
  });
});