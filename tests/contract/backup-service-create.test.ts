/**
 * Contract test for POST /backup/schema endpoint
 * Tests the BackupManager.createBackup method
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { BackupManager } from '../../lib/notion-markdown/services/backup/BackupManager.js';
import { CompositeKey, BackupMetadata } from '../../lib/notion-markdown/core/types/index.js';

describe('BackupManager.createBackup Contract Test', () => {
  let backupManager: BackupManager;

  beforeEach(() => {
    backupManager = new BackupManager();
  });

  it('should create backup with valid schema data', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'test-schema-123',
      dataSourceId: 'test-datasource-456'
    };

    const schemaData = {
      properties: [
        { id: 'prop1', name: 'Title', type: 'title', config: {} },
        { id: 'prop2', name: 'Status', type: 'select', config: { options: ['TODO', 'DONE'] } }
      ]
    };

    const result = await backupManager.createBackup(compositeKey, schemaData);

    expect(result).toBeDefined();
    expect(result.success).toBe(true);
    expect(result.backupId).toMatch(/^backup-[a-f0-9-]+$/);
    expect(result.metadata).toBeDefined();
    expect(result.metadata.createdAt).toBeInstanceOf(Date);
    expect(result.metadata.checksum).toMatch(/^[a-f0-9]{64}$/);
    expect(result.metadata.backupSize).toBeGreaterThan(0);
  });

  it('should reject backup with invalid composite key', async () => {
    const invalidKey: CompositeKey = {
      schemaId: '',
      dataSourceId: 'test-datasource-456'
    };

    const schemaData = { properties: [] };

    await expect(backupManager.createBackup(invalidKey, schemaData))
      .rejects
      .toThrow('Invalid composite key: schemaId cannot be empty');
  });

  it('should reject backup with empty schema data', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'test-schema-123',
      dataSourceId: 'test-datasource-456'
    };

    await expect(backupManager.createBackup(compositeKey, null))
      .rejects
      .toThrow('Schema data cannot be null or undefined');
  });

  it('should handle duplicate backup creation gracefully', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'test-schema-123',
      dataSourceId: 'test-datasource-456'
    };

    const schemaData = { properties: [] };

    // Create first backup
    const result1 = await backupManager.createBackup(compositeKey, schemaData);
    expect(result1.success).toBe(true);

    // Attempt to create duplicate
    const result2 = await backupManager.createBackup(compositeKey, schemaData);
    expect(result2.success).toBe(true);
    expect(result2.backupId).not.toBe(result1.backupId); // Should create new backup
  });
});