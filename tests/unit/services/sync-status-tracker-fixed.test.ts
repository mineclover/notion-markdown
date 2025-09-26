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
 * Unit Tests for SyncStatusTracker (Fixed Interfaces)
 *
 * Tests sync operation tracking functionality matching actual implementation
 */

// Mock BackupManager
vi.mock('../../../lib/notion-markdown/services/backup/BackupManager.js', () => ({
  BackupManager: vi.fn().mockImplementation(() => ({
    getBackup: vi.fn().mockResolvedValue({
      found: false,
      success: true
    }),
    createBackup: vi.fn().mockResolvedValue({
      success: true,
      data: { backupId: 'backup-123' }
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

describe('SyncStatusTracker (Fixed)', () => {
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
        userInitiated: true,
        autoBackup: true
      };

      const result = await syncTracker.initiate(request);

      expect(result.syncId).toBeDefined();
      expect(result.status).toBe(SyncStatusEnum.PENDING);
      expect(result.initiatedAt).toBeInstanceOf(Date);
      expect(typeof result.backupTriggered).toBe('boolean');
      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('Initiating sync check'),
        expect.any(Object)
      );
    });

    it('should generate unique sync IDs', async () => {
      const request: InitiateSyncRequest = {
        schemaId: 'schema-123',
        dataSourceId: 'datasource-456',
        userInitiated: true
      };

      const result1 = await syncTracker.initiate(request);
      const result2 = await syncTracker.initiate(request);

      expect(result1.syncId).toBeDefined();
      expect(result2.syncId).toBeDefined();
      expect(result1.syncId).not.toBe(result2.syncId);
    });

    it('should handle autoBackup option', async () => {
      const request: InitiateSyncRequest = {
        schemaId: 'schema-123',
        dataSourceId: 'datasource-456',
        userInitiated: true,
        autoBackup: false
      };

      const result = await syncTracker.initiate(request);

      expect(result.backupTriggered).toBe(false);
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

      const initResult = await syncTracker.initiate(request);
      const syncId = initResult.syncId;

      // Now get the status
      const status = await syncTracker.getStatus(syncId);

      expect(status).toBeDefined();
      expect(status!.syncId).toBe(syncId);
      expect(status!.status).toBe(SyncStatusEnum.PENDING);
      expect(status!.schemaId).toBe('schema-123');
      expect(status!.dataSourceId).toBe('datasource-456');
    });

    it('should return null for non-existent sync operation', async () => {
      const status = await syncTracker.getStatus('non-existent-id');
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

      const initResult = await syncTracker.initiate(createRequest);
      const syncId = initResult.syncId;

      // Update the status
      const updateRequest: UpdateSyncStatusRequest = {
        status: SyncStatusEnum.IN_PROGRESS,
        errorMessage: 'Processing upload'
      };

      const result = await syncTracker.updateStatus(syncId, updateRequest);

      expect(result).toBeDefined();
      expect(result!.status).toBe(SyncStatusEnum.IN_PROGRESS);
      expect(result!.updatedAt).toBeInstanceOf(Date);
    });

    it('should return null for non-existent sync operation', async () => {
      const updateRequest: UpdateSyncStatusRequest = {
        status: SyncStatusEnum.COMPLETED
      };

      const result = await syncTracker.updateStatus('non-existent-id', updateRequest);
      expect(result).toBeNull();
    });
  });

  describe('listOperations', () => {
    beforeEach(async () => {
      // Create multiple sync operations for testing
      const operations = [
        { schemaId: 'schema-1', dataSourceId: 'ds-1', userInitiated: true },
        { schemaId: 'schema-2', dataSourceId: 'ds-2', userInitiated: true },
        { schemaId: 'schema-3', dataSourceId: 'ds-3', userInitiated: true }
      ];

      for (const op of operations) {
        await syncTracker.initiate(op);
      }
    });

    it('should list all operations with default options', async () => {
      const result = await syncTracker.listOperations();

      expect(result.operations).toHaveLength(3);
      expect(result.totalCount).toBe(3);
      expect(result.hasMore).toBe(false);
    });

    it('should support filtering by status', async () => {
      const options: ListSyncOperationsOptions = {
        status: SyncStatusEnum.PENDING
      };

      const result = await syncTracker.listOperations(options);

      expect(result.operations.length).toBeGreaterThan(0);
      result.operations.forEach(op => {
        expect(op.status).toBe(SyncStatusEnum.PENDING);
      });
    });

    it('should support pagination', async () => {
      const options: ListSyncOperationsOptions = {
        limit: 2,
        offset: 0
      };

      const result = await syncTracker.listOperations(options);

      expect(result.operations.length).toBeLessThanOrEqual(2);
      expect(result.totalCount).toBe(3);
    });
  });

  describe('checkSchemaExists', () => {
    it('should check if schema exists', async () => {
      // Create a sync operation first
      const request: InitiateSyncRequest = {
        schemaId: 'schema-123',
        dataSourceId: 'datasource-456',
        userInitiated: true
      };

      const initiatedResponse = await syncTracker.initiate(request);

      // Update status to COMPLETED so it shows as existing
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

      const result = await syncTracker.checkSchemaExists(checkRequest);

      expect(result.results).toHaveLength(1);
      expect(result.results[0].exists).toBe(true);
      expect(result.results[0].compositeKey).toContain('schema-123');
      expect(result.results[0].lastSyncAt).toBeDefined();
    });

    it('should return false for non-existent schemas', async () => {
      const checkRequest: ExistenceCheckRequest = {
        checks: [{
          schemaId: 'non-existent',
          dataSourceId: 'non-existent'
        }]
      };

      const result = await syncTracker.checkSchemaExists(checkRequest);

      expect(result.results).toHaveLength(1);
      expect(result.results[0].exists).toBe(false);
      expect(result.results[0].lastSyncAt).toBeUndefined();
    });
  });

  describe('error handling', () => {
    it('should throw error when logger fails', async () => {
      // Mock logger to throw error
      mockLogger.info.mockImplementation(() => {
        throw new Error('Logger error');
      });

      const request: InitiateSyncRequest = {
        schemaId: 'schema-123',
        dataSourceId: 'datasource-456',
        userInitiated: true
      };

      // Logger error is not caught internally, so it should throw
      await expect(syncTracker.initiate(request)).rejects.toThrow('Logger error');
    });

    it('should handle empty schema ID', async () => {
      const request: InitiateSyncRequest = {
        schemaId: '',
        dataSourceId: 'datasource-456',
        userInitiated: true
      };

      const result = await syncTracker.initiate(request);
      expect(result.syncId).toBeDefined();
    });
  });
});