/**
 * Contract test for GET /sync/operations endpoint
 * Tests the SyncStatusTracker.listOperations method
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  SyncStatusTracker,
  InitiateSyncRequest,
  UpdateSyncStatusRequest,
  ListSyncOperationsOptions,
  SyncOperationsList
} from '../../lib/notion-markdown/services/sync/SyncStatusTracker.js';
import { SyncStatusEnum } from '../../lib/notion-markdown/core/types/index.js';

describe('SyncStatusTracker.listOperations Contract Test', () => {
  let syncTracker: SyncStatusTracker;

  beforeEach(() => {
    syncTracker = new SyncStatusTracker();
  });

  it('should list all sync operations', async () => {
    // Create test sync operations
    const request1: InitiateSyncRequest = {
      schemaId: 'test-schema-1',
      dataSourceId: 'test-datasource-1',
      userInitiated: true
    };

    await syncTracker.initiate(request1);

    const result: SyncOperationsList = await syncTracker.listOperations();

    expect(result).toBeDefined();
    expect(result.operations).toBeDefined();
    expect(result.totalCount).toBeGreaterThan(0);
    expect(result.operations.length).toBeGreaterThan(0);
  });

  it('should support pagination', async () => {
    // Create multiple sync operations
    const request1: InitiateSyncRequest = {
      schemaId: 'test-schema-1',
      dataSourceId: 'test-datasource-1',
      userInitiated: true
    };
    const request2: InitiateSyncRequest = {
      schemaId: 'test-schema-2',
      dataSourceId: 'test-datasource-2',
      userInitiated: true
    };

    await syncTracker.initiate(request1);
    await syncTracker.initiate(request2);

    const options: ListSyncOperationsOptions = {
      limit: 1,
      offset: 0
    };

    const result: SyncOperationsList = await syncTracker.listOperations(options);

    expect(result.operations).toHaveLength(1);
    expect(result.totalCount).toBeGreaterThan(1);
  });

  it('should filter operations by status', async () => {
    // Create and update sync operations
    const request1: InitiateSyncRequest = {
      schemaId: 'test-schema-pending',
      dataSourceId: 'test-datasource-pending',
      userInitiated: true
    };
    const request2: InitiateSyncRequest = {
      schemaId: 'test-schema-completed',
      dataSourceId: 'test-datasource-completed',
      userInitiated: true
    };

    const sync1 = await syncTracker.initiate(request1);
    const sync2 = await syncTracker.initiate(request2);

    // Update one to completed status
    const updateRequest: UpdateSyncStatusRequest = {
      status: SyncStatusEnum.COMPLETED
    };
    await syncTracker.updateStatus(sync2.syncId, updateRequest);

    const options: ListSyncOperationsOptions = {
      status: SyncStatusEnum.COMPLETED
    };

    const result: SyncOperationsList = await syncTracker.listOperations(options);

    expect(result.operations.every(op => op.status === SyncStatusEnum.COMPLETED)).toBe(true);
  });

  it('should handle empty results', async () => {
    const options: ListSyncOperationsOptions = {
      status: SyncStatusEnum.FAILED // Likely no failed operations initially
    };

    const result: SyncOperationsList = await syncTracker.listOperations(options);

    expect(result).toBeDefined();
    expect(result.operations).toEqual([]);
    expect(result.totalCount).toBe(0);
  });

  it('should provide correct operation metadata', async () => {
    const request: InitiateSyncRequest = {
      schemaId: 'metadata-test-schema',
      dataSourceId: 'metadata-test-datasource',
      userInitiated: true
    };

    await syncTracker.initiate(request);

    const result: SyncOperationsList = await syncTracker.listOperations();
    const operation = result.operations[0];

    expect(operation.syncId).toBeDefined();
    expect(operation.schemaId).toBe('metadata-test-schema');
    expect(operation.dataSourceId).toBe('metadata-test-datasource');
    expect(operation.status).toBeDefined();
    expect(operation.startedAt).toBeInstanceOf(Date);
  });
});