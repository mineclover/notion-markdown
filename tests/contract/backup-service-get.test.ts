/**
 * Contract test for GET /backup/schema/{compositeKey} endpoint
 * Tests the BackupManager.getBackup method
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { BackupManager } from '../../lib/notion-markdown/services/backup/BackupManager.js';
import { CompositeKey } from '../../lib/notion-markdown/core/types/index.js';

describe('BackupManager.getBackup Contract Test', () => {
  let backupManager: BackupManager;

  beforeEach(() => {
    backupManager = new BackupManager();
  });

  it('should retrieve existing backup by composite key', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'test-schema-123',
      dataSourceId: 'test-datasource-456'
    };

    // First create a backup
    const schemaData = { properties: [{ id: 'prop1', name: 'Title', type: 'title', config: {} }] };
    const createResult = await backupManager.createBackup(compositeKey, schemaData);
    expect(createResult.success).toBe(true);

    // Then retrieve it
    const getResult = await backupManager.getBackup(compositeKey);

    expect(getResult).toBeDefined();
    expect(getResult.found).toBe(true);
    expect(getResult.backup).toBeDefined();
    expect(getResult.backup.schemaData).toEqual(schemaData);
    expect(getResult.backup.metadata.backupId).toBe(createResult.backupId);
  });

  it('should return not found for non-existent backup', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'non-existent-schema',
      dataSourceId: 'non-existent-datasource'
    };

    const result = await backupManager.getBackup(compositeKey);

    expect(result).toBeDefined();
    expect(result.found).toBe(false);
    expect(result.backup).toBeNull();
    expect(result.error).toBeUndefined();
  });

  it('should handle invalid composite key gracefully', async () => {
    const invalidKey: CompositeKey = {
      schemaId: '',
      dataSourceId: 'test-datasource-456'
    };

    await expect(backupManager.getBackup(invalidKey))
      .rejects
      .toThrow('Invalid composite key: schemaId cannot be empty');
  });

  it('should return latest backup when multiple exist', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'test-schema-123',
      dataSourceId: 'test-datasource-456'
    };

    // Create first backup
    const schemaData1 = { properties: [{ id: 'prop1', name: 'Title', type: 'title', config: {} }] };
    const result1 = await backupManager.createBackup(compositeKey, schemaData1);

    // Wait a bit to ensure different timestamps
    await new Promise(resolve => setTimeout(resolve, 10));

    // Create second backup
    const schemaData2 = { properties: [{ id: 'prop1', name: 'Name', type: 'title', config: {} }] };
    const result2 = await backupManager.createBackup(compositeKey, schemaData2);

    // Get should return the latest
    const getResult = await backupManager.getBackup(compositeKey);
    expect(getResult.found).toBe(true);
    expect(getResult.backup.metadata.backupId).toBe(result2.backupId);
    expect(getResult.backup.schemaData).toEqual(schemaData2);
  });
});