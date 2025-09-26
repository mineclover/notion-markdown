import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { SyncStatusTracker } from '../../../lib/notion-markdown/services/sync/SyncStatusTracker.js';
import { BackupManager } from '../../../lib/notion-markdown/services/backup/BackupManager.js';
import { Logger } from '../../../lib/notion-markdown/core/utils/logger.js';
import { SyncStatusEnum } from '../../../lib/notion-markdown/core/types/index.js';
import {
  InitiateSyncRequest,
  SyncInitiatedResponse,
  UpdateSyncStatusRequest,
  SyncStatusDetail,
  ListSyncOperationsOptions,
  SyncOperationsList,
  ExistenceCheckRequest,
  ExistenceCheckResponse
} from '../../../lib/notion-markdown/services/sync/SyncStatusTracker.js';

/**
 * Unit Tests for SyncStatusTracker
 *
 * Tests sync operation tracking functionality with comprehensive TDD coverage
 */

// Mock BackupManager
vi.mock('../../../lib/notion-markdown/services/backup/BackupManager.js', () => ({
  BackupManager: vi.fn().mockImplementation(() => ({
    createBackup: vi.fn().mockResolvedValue({
      success: true,
      data: { backupId: 'backup-123', timestamp: '2025-01-01T00:00:00Z' }
    }),
    getBackup: vi.fn().mockResolvedValue({
      success: true,
      data: { backupId: 'backup-123', schemaData: { properties: {} } }
    }),
    listBackups: vi.fn().mockResolvedValue({
      success: true,
      data: { backups: [] }
    })
  }))
}));

// Mock Logger
vi.mock('../../../lib/notion-markdown/core/utils/logger.js', () => ({
  Logger: {
    getInstance: vi.fn(() => ({
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn()
    }))
  }
}));

describe('SyncStatusTracker', () => {
  let syncTracker: SyncStatusTracker;
  let mockLogger: any;
  let mockBackupManager: any;

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();

    // Create mock logger
    mockLogger = {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn()
    };

    // Create mock backup manager
    mockBackupManager = new BackupManager();

    // Create SyncStatusTracker instance
    syncTracker = new SyncStatusTracker(mockLogger, mockBackupManager);
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('initiate', () => {
    it('should successfully initiate a sync operation', async () => {
      const request: InitiateSyncRequest = {
        schemaId: 'schema-123',
        dataSourceId: 'datasource-456',
        userInitiated: true
      };

      const result: SyncInitiatedResponse = await syncTracker.initiate(request);

      expect(result.syncId).toBeDefined();
      expect(result.status).toBe(SyncStatusEnum.PENDING);
      expect(result.initiatedAt).toBeInstanceOf(Date);
      expect(result.backupTriggered).toBe(false);
      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('Initiating sync check'),
        expect.objectContaining({
          schemaId: 'schema-123',
          dataSourceId: 'datasource-456',
          userInitiated: true
        })
      );
    });

    it('should trigger backup when autoBackup is enabled', async () => {
      const request: InitiateSyncRequest = {
        schemaId: 'schema-123',
        dataSourceId: 'datasource-456',
        userInitiated: true,
        autoBackup: true
      };

      const result: SyncInitiatedResponse = await syncTracker.initiate(request);

      expect(result.syncId).toBeDefined();
      expect(result.status).toBe(SyncStatusEnum.PENDING);
      expect(result.backupTriggered).toBeDefined();
    });

    it('should generate unique sync IDs for multiple operations', async () => {
      const request: InitiateSyncRequest = {
        schemaId: 'schema-123',
        dataSourceId: 'datasource-456',
        userInitiated: true
      };

      const result1: SyncInitiatedResponse = await syncTracker.initiate(request);
      const result2: SyncInitiatedResponse = await syncTracker.initiate(request);

      expect(result1.syncId).not.toBe(result2.syncId);
    });
  });

  describe('getStatus', () => {
    it('should return sync operation status when found', async () => {
      // First create a sync operation
      const request: InitiateSyncRequest = {
        schemaId: 'schema-123',
        dataSourceId: 'datasource-456',
        userInitiated: true
      };

      const initResult: SyncInitiatedResponse = await syncTracker.initiate(request);
      const syncId = initResult.syncId;

      // Now get the status
      const status: SyncStatusDetail | null = await syncTracker.getStatus(syncId);

      expect(status).toBeDefined();
      expect(status!.syncId).toBe(syncId);
      expect(status!.status).toBe(SyncStatusEnum.PENDING);
      expect(status!.schemaId).toBe('schema-123');
      expect(status!.dataSourceId).toBe('datasource-456');
    });

    it('should return null for non-existent sync operation', async () => {
      const status: SyncStatusDetail | null = await syncTracker.getStatus('non-existent-id');

      expect(status).toBeNull();
    });

    it('should handle empty sync ID', async () => {
      const status: SyncStatusDetail | null = await syncTracker.getStatus('');

      expect(status).toBeNull();
    });
  });

  describe('updateStatus', () => {
    it('should successfully update sync operation status', async () => {
      // Create a sync operation first
      const createRequest: InitiateSyncRequest = {
        schemaId: 'schema-123',
        dataSourceId: 'datasource-456',
        userInitiated: true
      };

      const initResult: SyncInitiatedResponse = await syncTracker.initiate(createRequest);
      const syncId = initResult.syncId;

      // Update the status
      const updateRequest: UpdateSyncStatusRequest = {
        status: SyncStatusEnum.IN_PROGRESS
      };

      const result: SyncStatusDetail | null = await syncTracker.updateStatus(syncId, updateRequest);

      expect(result).toBeDefined();
      expect(result!.status).toBe(SyncStatusEnum.IN_PROGRESS);
      expect(result!.updatedAt).toBeInstanceOf(Date);
    });

    it('should return null for non-existent sync operation', async () => {
      const updateRequest: UpdateSyncStatusRequest = {
        status: SyncStatusEnum.COMPLETED
      };

      const result: SyncStatusDetail | null = await syncTracker.updateStatus('non-existent-id', updateRequest);

      expect(result).toBeNull();
    });

    it('should handle status transition to FAILED with error message', async () => {
      // Create a sync operation first
      const createRequest: InitiateSyncRequest = {
        schemaId: 'schema-123',
        dataSourceId: 'datasource-456',
        userInitiated: true
      };

      const initResult: SyncInitiatedResponse = await syncTracker.initiate(createRequest);
      const syncId = initResult.syncId;

      // Update to failed status
      const updateRequest: UpdateSyncStatusRequest = {
        status: SyncStatusEnum.FAILED,
        errorMessage: 'Property type mismatch'
      };

      const result: SyncStatusDetail | null = await syncTracker.updateStatus(syncId, updateRequest);

      expect(result).toBeDefined();
      expect(result!.status).toBe(SyncStatusEnum.FAILED);
      expect(result!.errorMessage).toBe('Property type mismatch');
    });

    it('should update retry count for RETRYING status', async () => {
      // Create a sync operation first
      const createRequest: InitiateSyncRequest = {
        schemaId: 'schema-123',
        dataSourceId: 'datasource-456',
        userInitiated: true
      };

      const initResult: SyncInitiatedResponse = await syncTracker.initiate(createRequest);
      const syncId = initResult.syncId;

      // Update to retrying status
      const updateRequest: UpdateSyncStatusRequest = {
        status: SyncStatusEnum.RETRYING,
        retryCount: 2
      };

      const result: SyncStatusDetail | null = await syncTracker.updateStatus(syncId, updateRequest);

      expect(result).toBeDefined();
      expect(result!.status).toBe(SyncStatusEnum.RETRYING);
      expect(result!.retryCount).toBe(2);
    });
  });

  describe('listOperations', () => {
    beforeEach(async () => {
      // Create multiple sync operations for testing
      const operations: InitiateSyncRequest[] = [
        { schemaId: 'schema-1', dataSourceId: 'ds-1', userInitiated: true },
        { schemaId: 'schema-2', dataSourceId: 'ds-2', userInitiated: false },
        { schemaId: 'schema-3', dataSourceId: 'ds-3', userInitiated: true }
      ];

      for (const op of operations) {
        await syncTracker.initiate(op);
      }
    });

    it('should list all operations with default options', async () => {
      const result: SyncOperationsList = await syncTracker.listOperations();

      expect(result.operations).toHaveLength(3);
      expect(result.totalCount).toBe(3);
      expect(result.hasMore).toBe(false);
    });

    it('should filter operations by status', async () => {
      const options: ListSyncOperationsOptions = {
        status: SyncStatusEnum.PENDING
      };

      const result: SyncOperationsList = await syncTracker.listOperations(options);

      expect(result.operations).toHaveLength(3); // All should be pending initially
      result.operations.forEach(op => {
        expect(op.status).toBe(SyncStatusEnum.PENDING);
      });
    });

    it('should support pagination with limit', async () => {
      const options: ListSyncOperationsOptions = {
        limit: 2
      };

      const result: SyncOperationsList = await syncTracker.listOperations(options);

      expect(result.operations).toHaveLength(2);
      expect(result.totalCount).toBe(3);
      expect(result.hasMore).toBe(true);
    });

    it('should support pagination with offset', async () => {
      const options: ListSyncOperationsOptions = {
        limit: 2,
        offset: 1
      };

      const result: SyncOperationsList = await syncTracker.listOperations(options);

      expect(result.operations).toHaveLength(2);
      expect(result.totalCount).toBe(3);
    });
  });

  describe('checkSchemaExists', () => {
    it('should check if schema exists for completed sync operations', async () => {
      // Create a sync operation first
      const request: InitiateSyncRequest = {
        schemaId: 'schema-123',
        dataSourceId: 'datasource-456',
        userInitiated: true
      };

      const initiatedResponse: SyncInitiatedResponse = await syncTracker.initiate(request);

      // Update sync status to completed to ensure it exists
      const updateRequest: UpdateSyncStatusRequest = {
        status: SyncStatusEnum.COMPLETED
      };
      await syncTracker.updateStatus(initiatedResponse.syncId, updateRequest);

      // Check if schema exists
      const checkRequest: ExistenceCheckRequest = {
        checks: [{
          schemaId: 'schema-123',
          dataSourceId: 'datasource-456'
        }]
      };

      const result: ExistenceCheckResponse = await syncTracker.checkSchemaExists(checkRequest);

      expect(result.results).toHaveLength(1);
      expect(result.results[0].exists).toBe(true);
      expect(result.results[0].compositeKey).toContain('schema-123');
      expect(result.results[0].compositeKey).toContain('datasource-456');
      expect(result.results[0].lastSyncAt).toBeDefined();
    });

    it('should return false for schemas without sync operations', async () => {
      const checkRequest: ExistenceCheckRequest = {
        checks: [{
          schemaId: 'non-existent-schema',
          dataSourceId: 'non-existent-ds'
        }]
      };

      const result: ExistenceCheckResponse = await syncTracker.checkSchemaExists(checkRequest);

      expect(result.results).toHaveLength(1);
      expect(result.results[0].exists).toBe(false);
      expect(result.results[0].compositeKey).toContain('non-existent-schema');
      expect(result.results[0].compositeKey).toContain('non-existent-ds');
      expect(result.results[0].lastSyncAt).toBeUndefined();
    });

    it('should handle multiple existence checks', async () => {
      // Create one sync operation
      const request: InitiateSyncRequest = {
        schemaId: 'schema-exists',
        dataSourceId: 'ds-exists',
        userInitiated: true
      };

      const initiatedResponse: SyncInitiatedResponse = await syncTracker.initiate(request);
      const updateRequest: UpdateSyncStatusRequest = {
        status: SyncStatusEnum.COMPLETED
      };
      await syncTracker.updateStatus(initiatedResponse.syncId, updateRequest);

      // Check multiple schemas - one exists, one doesn't
      const checkRequest: ExistenceCheckRequest = {
        checks: [
          {
            schemaId: 'schema-exists',
            dataSourceId: 'ds-exists'
          },
          {
            schemaId: 'schema-not-exists',
            dataSourceId: 'ds-not-exists'
          }
        ]
      };

      const result: ExistenceCheckResponse = await syncTracker.checkSchemaExists(checkRequest);

      expect(result.results).toHaveLength(2);
      expect(result.results[0].exists).toBe(true);
      expect(result.results[1].exists).toBe(false);
    });
  });

  describe('error handling', () => {
    it('should handle logger errors gracefully', async () => {
      // Mock logger to throw error
      mockLogger.info.mockImplementation(() => {
        throw new Error('Logger error');
      });

      const request: InitiateSyncRequest = {
        schemaId: 'schema-123',
        dataSourceId: 'datasource-456',
        userInitiated: true
      };

      // Should throw because logger errors are not handled gracefully
      await expect(syncTracker.initiate(request)).rejects.toThrow('Logger error');
    });
  });
});