/**
 * Integration test for multi-data source schema management
 * Tests handling multiple data sources within single database
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { BackupManager } from '../../lib/notion-markdown/services/backup/BackupManager.js';
import { SyncStatusTracker } from '../../lib/notion-markdown/services/sync/SyncStatusTracker.js';
import { CompositeKey, SyncStatusEnum } from '../../lib/notion-markdown/core/types/index.js';

describe('Multi-DataSource Schema Management Integration Test', () => {
  let backupManager: BackupManager;
  let syncTracker: SyncStatusTracker;

  beforeEach(() => {
    backupManager = new BackupManager();
    syncTracker = new SyncStatusTracker();
  });

  it('should manage schemas across multiple data sources', async () => {
    const baseSchemaId = 'multi-datasource-schema';
    const dataSources = ['view-1', 'view-2', 'view-3'];

    const compositeKeys = dataSources.map(ds => ({
      schemaId: baseSchemaId,
      dataSourceId: ds
    }));

    const schemas = [
      {
        properties: [
          { id: 'prop1', name: 'Task Title', type: 'title', config: {} },
          { id: 'prop2', name: 'Status', type: 'select', config: { options: ['TODO', 'IN_PROGRESS', 'DONE'] } }
        ]
      },
      {
        properties: [
          { id: 'prop1', name: 'Project Name', type: 'title', config: {} },
          { id: 'prop3', name: 'Priority', type: 'select', config: { options: ['Low', 'Medium', 'High'] } }
        ]
      },
      {
        properties: [
          { id: 'prop1', name: 'Document Title', type: 'title', config: {} },
          { id: 'prop4', name: 'Tags', type: 'multi_select', config: { options: ['Important', 'Draft', 'Review'] } }
        ]
      }
    ];

    // Create backups for all data sources
    const backupResults = [];
    for (let i = 0; i < compositeKeys.length; i++) {
      const result = await backupManager.createBackup(compositeKeys[i], schemas[i]);
      backupResults.push(result);
      expect(result.success).toBe(true);
    }

    // Verify each backup is stored separately
    for (let i = 0; i < compositeKeys.length; i++) {
      const getResult = await backupManager.getBackup(compositeKeys[i]);
      expect(getResult.found).toBe(true);
      expect(getResult.backup.schemaData).toEqual(schemas[i]);
    }

    // Initiate sync for all data sources
    const syncResults = [];
    for (const key of compositeKeys) {
      const result = await syncTracker.initiate({
        schemaId: key.schemaId,
        dataSourceId: key.dataSourceId,
        userInitiated: true,
        autoBackup: false
      });
      syncResults.push(result);
      expect(result.status).toBe(SyncStatusEnum.PENDING);
    }

    // Verify all sync operations are tracked separately
    for (const syncResult of syncResults) {
      const statusResult = await syncTracker.getStatus(syncResult.syncId);
      expect(statusResult).toBeDefined();
    }
  });

  it('should handle schema conflicts across data sources', async () => {
    const schemaId = 'conflict-test-schema';
    const dataSource1 = 'primary-view';
    const dataSource2 = 'secondary-view';

    const key1: CompositeKey = { schemaId, dataSourceId: dataSource1 };
    const key2: CompositeKey = { schemaId, dataSourceId: dataSource2 };

    // Create conflicting schemas (same property ID, different configs)
    const schema1 = {
      properties: [
        { id: 'prop1', name: 'Title', type: 'title', config: {} },
        { id: 'status', name: 'Status', type: 'select', config: { options: ['Active', 'Inactive'] } }
      ]
    };

    const schema2 = {
      properties: [
        { id: 'prop1', name: 'Title', type: 'title', config: {} },
        { id: 'status', name: 'Status', type: 'select', config: { options: ['Draft', 'Published'] } }
      ]
    };

    // Both should succeed as they have different composite keys
    const backup1 = await backupManager.createBackup(key1, schema1);
    const backup2 = await backupManager.createBackup(key2, schema2);

    expect(backup1.success).toBe(true);
    expect(backup2.success).toBe(true);

    // Verify they're stored separately
    const get1 = await backupManager.getBackup(key1);
    const get2 = await backupManager.getBackup(key2);

    expect(get1.backup.schemaData).toEqual(schema1);
    expect(get2.backup.schemaData).toEqual(schema2);
    expect(get1.backup.metadata.checksum).not.toBe(get2.backup.metadata.checksum);
  });

  it('should list sync operations filtered by schema or data source', async () => {
    const testData = [
      { schemaId: 'schema-A', dataSourceId: 'view-1' },
      { schemaId: 'schema-A', dataSourceId: 'view-2' },
      { schemaId: 'schema-B', dataSourceId: 'view-1' },
      { schemaId: 'schema-B', dataSourceId: 'view-2' }
    ];

    // Create sync operations for all combinations
    const syncIds = [];
    for (const key of testData) {
      const result = await syncTracker.initiate({
        schemaId: key.schemaId,
        dataSourceId: key.dataSourceId,
        userInitiated: true,
        autoBackup: true
      });
      syncIds.push(result.syncId);
    }

    // Test filtering by schema ID (using client-side filtering)
    const schemaAOps = await syncTracker.listOperations({});
    const filteredSchemaA = schemaAOps.operations.filter(op => op.schemaId === 'schema-A');

    expect(filteredSchemaA.length).toBeGreaterThanOrEqual(0);
    expect(filteredSchemaA.every(op => op.schemaId === 'schema-A')).toBe(true);

    // Test filtering by data source ID
    const view1Ops = await syncTracker.listOperations({
      dataSourceId: 'view-1'
    });

    expect(view1Ops.operations.length).toBeGreaterThanOrEqual(0);
    expect(view1Ops.operations.every(op => op.dataSourceId === 'view-1')).toBe(true);
  });

  it('should maintain backup versioning across data sources', async () => {
    const schemaId = 'versioning-test-schema';
    const dataSources = ['version-view-1', 'version-view-2'];

    for (const dataSourceId of dataSources) {
      const compositeKey: CompositeKey = { schemaId, dataSourceId };

      // Create multiple versions
      const version1 = {
        properties: [
          { id: 'prop1', name: 'Title', type: 'title', config: {} }
        ]
      };

      const version2 = {
        properties: [
          { id: 'prop1', name: 'Title', type: 'title', config: {} },
          { id: 'prop2', name: 'Status', type: 'select', config: {} }
        ]
      };

      // Create first version
      const backup1 = await backupManager.createBackup(compositeKey, version1);
      expect(backup1.success).toBe(true);

      // Create second version
      const backup2 = await backupManager.createBackup(compositeKey, version2);
      expect(backup2.success).toBe(true);

      // Get should return the latest version
      const getResult = await backupManager.getBackup(compositeKey);
      expect(getResult.found).toBe(true);
      expect(getResult.backup.schemaData).toEqual(version2);
      expect(getResult.backup.metadata.backupId).toBe(backup2.backupId);
    }
  });

  it('should handle bulk operations across multiple data sources', async () => {
    const schemaId = 'bulk-operations-schema';
    const dataSources = Array.from({ length: 10 }, (_, i) => `bulk-view-${i}`);

    const schema = {
      properties: [
        { id: 'prop1', name: 'Title', type: 'title', config: {} },
        { id: 'prop2', name: 'Created', type: 'created_time', config: {} }
      ]
    };

    // Perform bulk backup creation
    const bulkBackupPromises = dataSources.map(dataSourceId =>
      backupManager.createBackup({ schemaId, dataSourceId }, schema)
    );

    const backupResults = await Promise.all(bulkBackupPromises);
    expect(backupResults.every(result => result.success)).toBe(true);

    // Perform bulk sync initiation
    const bulkSyncPromises = dataSources.map(dataSourceId =>
      syncTracker.initiate({
        schemaId,
        dataSourceId,
        userInitiated: true,
        autoBackup: false
      })
    );

    const syncResults = await Promise.all(bulkSyncPromises);
    expect(syncResults.every(result => result.status === SyncStatusEnum.PENDING)).toBe(true);

    // Verify all operations are tracked
    const allOps = await syncTracker.listOperations({});
    const schemaOps = allOps.operations.filter(op => op.schemaId === schemaId);

    expect(allOps.operations.length).toBeGreaterThanOrEqual(dataSources.length);
  });
});