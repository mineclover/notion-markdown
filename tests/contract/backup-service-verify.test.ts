/**
 * Contract test for POST /backup/verify/{compositeKey} endpoint
 * Tests the BackupManager.verifyIntegrity method
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { BackupManager } from '../../lib/notion-markdown/services/backup/BackupManager.js';
import { CompositeKey } from '../../lib/notion-markdown/core/types/index.js';

describe('BackupManager.verifyIntegrity Contract Test', () => {
  let backupManager: BackupManager;

  beforeEach(() => {
    backupManager = new BackupManager();
  });

  it('should verify valid backup integrity successfully', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'test-schema-123',
      dataSourceId: 'test-datasource-456'
    };

    // Create backup first
    const schemaData = { properties: [{ id: 'prop1', name: 'Title', type: 'title', config: {} }] };
    await backupManager.createBackup(compositeKey, schemaData);

    // Verify integrity
    const verifyResult = await backupManager.verifyIntegrity(compositeKey);

    expect(verifyResult.valid).toBe(true);
    expect(verifyResult.checksumMatch).toBe(true);
    expect(verifyResult.verificationDate).toBeInstanceOf(Date);
    expect(verifyResult.errors).toEqual([]);
  });

  it('should detect backup corruption', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'test-schema-123',
      dataSourceId: 'test-datasource-456'
    };

    // Create backup first
    const schemaData = { properties: [{ id: 'prop1', name: 'Title', type: 'title', config: {} }] };
    await backupManager.createBackup(compositeKey, schemaData);

    // Simulate corruption (this would be handled internally by the backup manager)
    // For testing, we need to create a corrupted backup scenario

    const verifyResult = await backupManager.verifyIntegrity(compositeKey, { forceCorruption: true });

    expect(verifyResult.valid).toBe(false);
    expect(verifyResult.checksumMatch).toBe(false);
    expect(verifyResult.errors).toContain('Checksum mismatch detected');
  });

  it('should fail verification for non-existent backup', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'non-existent-schema',
      dataSourceId: 'non-existent-datasource'
    };

    await expect(backupManager.verifyIntegrity(compositeKey))
      .rejects
      .toThrow('Backup not found for verification');
  });

  it('should validate backup metadata structure', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'test-schema-123',
      dataSourceId: 'test-datasource-456'
    };

    // Create backup first
    const schemaData = {
      properties: [
        { id: 'prop1', name: 'Title', type: 'title', config: {} },
        { id: 'prop2', name: 'Status', type: 'select', config: { options: ['TODO', 'DONE'] } }
      ]
    };
    await backupManager.createBackup(compositeKey, schemaData);

    const verifyResult = await backupManager.verifyIntegrity(compositeKey);

    expect(verifyResult.valid).toBe(true);
    expect(verifyResult.structureValid).toBe(true);
    expect(verifyResult.metadataValid).toBe(true);
    expect(verifyResult.propertyCount).toBe(2);
    expect(verifyResult.schemaVersion).toBeDefined();
  });

  it('should handle verification with invalid composite key', async () => {
    const invalidKey: CompositeKey = {
      schemaId: '',
      dataSourceId: 'test-datasource-456'
    };

    await expect(backupManager.verifyIntegrity(invalidKey))
      .rejects
      .toThrow('Invalid composite key: schemaId cannot be empty');
  });
});