/**
 * Contract test for PUT /sync/status/{syncId} endpoint
 * Tests the SyncStatusTracker.updateStatus method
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

describe('SyncStatusTracker.updateStatus Contract Test', () => {
  let syncTracker: SyncStatusTracker;

  beforeEach(() => {
    syncTracker = new SyncStatusTracker();
  });

  it('should update sync status successfully', async () => {
    // Create sync operation first
    const request: InitiateSyncRequest = {
      schemaId: 'test-schema-123',
      dataSourceId: 'test-datasource-456',
      userInitiated: true
    };

    const initResult: SyncInitiatedResponse = await syncTracker.initiate(request);

    // Update status
    const updateRequest: UpdateSyncStatusRequest = {
      status: SyncStatusEnum.IN_PROGRESS
    };

    const result: SyncStatusDetail | null = await syncTracker.updateStatus(initResult.syncId, updateRequest);

    expect(result).toBeDefined();
    expect(result!.status).toBe(SyncStatusEnum.IN_PROGRESS);
    expect(result!.syncId).toBe(initResult.syncId);
    expect(result!.updatedAt).toBeInstanceOf(Date);
  });

  it('should update status with error message', async () => {
    const request: InitiateSyncRequest = {
      schemaId: 'error-test-schema',
      dataSourceId: 'error-test-datasource',
      userInitiated: true
    };

    const initResult: SyncInitiatedResponse = await syncTracker.initiate(request);

    const updateRequest: UpdateSyncStatusRequest = {
      status: SyncStatusEnum.FAILED,
      errorMessage: 'Connection timeout occurred'
    };

    const result: SyncStatusDetail | null = await syncTracker.updateStatus(initResult.syncId, updateRequest);

    expect(result).toBeDefined();
    expect(result!.status).toBe(SyncStatusEnum.FAILED);
    expect(result!.error).toBe('Connection timeout occurred');
    expect(result!.completedAt).toBeInstanceOf(Date);
  });

  it('should update status with retry count', async () => {
    const request: InitiateSyncRequest = {
      schemaId: 'retry-test-schema',
      dataSourceId: 'retry-test-datasource',
      userInitiated: true
    };

    const initResult: SyncInitiatedResponse = await syncTracker.initiate(request);

    const updateRequest: UpdateSyncStatusRequest = {
      status: SyncStatusEnum.RETRYING,
      errorMessage: 'Temporary failure',
      retryCount: 2
    };

    const result: SyncStatusDetail | null = await syncTracker.updateStatus(initResult.syncId, updateRequest);

    expect(result).toBeDefined();
    expect(result!.status).toBe(SyncStatusEnum.RETRYING);
    expect(result!.retryCount).toBe(2);
    expect(result!.error).toBe('Temporary failure');
  });

  it('should return null for non-existent sync operation', async () => {
    const updateRequest: UpdateSyncStatusRequest = {
      status: SyncStatusEnum.COMPLETED
    };

    const result: SyncStatusDetail | null = await syncTracker.updateStatus('non-existent-id', updateRequest);

    expect(result).toBeNull();
  });

  it('should complete sync operation successfully', async () => {
    const request: InitiateSyncRequest = {
      schemaId: 'completion-test-schema',
      dataSourceId: 'completion-test-datasource',
      userInitiated: true
    };

    const initResult: SyncInitiatedResponse = await syncTracker.initiate(request);

    // Update to completed
    const updateRequest: UpdateSyncStatusRequest = {
      status: SyncStatusEnum.COMPLETED
    };

    const result: SyncStatusDetail | null = await syncTracker.updateStatus(initResult.syncId, updateRequest);

    expect(result).toBeDefined();
    expect(result!.status).toBe(SyncStatusEnum.COMPLETED);
    expect(result!.completedAt).toBeInstanceOf(Date);
    expect(result!.error).toBeUndefined();
  });
});