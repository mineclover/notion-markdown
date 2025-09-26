/**
 * Contract test for DELETE /backup/schema/{compositeKey} endpoint
 * Tests the BackupManager.deleteBackup method
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { BackupManager } from '../../lib/notion-markdown/services/backup/BackupManager.js';
import { CompositeKey } from '../../lib/notion-markdown/core/types/index.js';

describe('BackupManager.deleteBackup Contract Test', () => {
  let backupManager: BackupManager;

  beforeEach(() => {
    backupManager = new BackupManager();
  });

  it('should delete existing backup successfully', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'test-schema-123',
      dataSourceId: 'test-datasource-456'
    };

    // Create backup first
    const schemaData = { properties: [{ id: 'prop1', name: 'Title', type: 'title', config: {} }] };
    await backupManager.createBackup(compositeKey, schemaData);

    // Verify it exists
    const getResult = await backupManager.getBackup(compositeKey);
    expect(getResult.found).toBe(true);

    // Delete the backup
    const deleteResult = await backupManager.deleteBackup(compositeKey);
    expect(deleteResult.success).toBe(true);
    expect(deleteResult.deleted).toBe(true);

    // Verify it's gone
    const getAfterDelete = await backupManager.getBackup(compositeKey);
    expect(getAfterDelete.found).toBe(false);
  });

  it('should handle deletion of non-existent backup gracefully', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'non-existent-schema',
      dataSourceId: 'non-existent-datasource'
    };

    const deleteResult = await backupManager.deleteBackup(compositeKey);
    expect(deleteResult.success).toBe(true);
    expect(deleteResult.deleted).toBe(false);
    expect(deleteResult.message).toBe('No backup found for the given composite key');
  });

  it('should reject invalid composite key', async () => {
    const invalidKey: CompositeKey = {
      schemaId: 'test-schema-123',
      dataSourceId: '' // Invalid empty dataSourceId
    };

    await expect(backupManager.deleteBackup(invalidKey))
      .rejects
      .toThrow('Invalid composite key: dataSourceId cannot be empty');
  });

  it('should delete all versions when multiple backups exist', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'test-schema-123',
      dataSourceId: 'test-datasource-456'
    };

    // Create multiple backups
    const schemaData1 = { properties: [{ id: 'prop1', name: 'Title', type: 'title', config: {} }] };
    const schemaData2 = { properties: [{ id: 'prop2', name: 'Status', type: 'select', config: {} }] };

    await backupManager.createBackup(compositeKey, schemaData1);
    await backupManager.createBackup(compositeKey, schemaData2);

    // Delete should remove all versions
    const deleteResult = await backupManager.deleteBackup(compositeKey);
    expect(deleteResult.success).toBe(true);
    expect(deleteResult.deleted).toBe(true);
    expect(deleteResult.deletedCount).toBeGreaterThanOrEqual(2);

    // Verify all are gone
    const getResult = await backupManager.getBackup(compositeKey);
    expect(getResult.found).toBe(false);
  });
});