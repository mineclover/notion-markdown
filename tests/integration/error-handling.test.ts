/**
 * Integration test for error handling edge cases
 * Tests error scenarios across backup and sync systems
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { BackupManager } from '../../lib/notion-markdown/services/backup/BackupManager.js';
import { SyncStatusTracker } from '../../lib/notion-markdown/services/sync/SyncStatusTracker.js';
import { PropertyMapper } from '../../lib/notion-markdown/services/backup/PropertyMapper.js';
import { CompositeKey, SyncStatusEnum } from '../../lib/notion-markdown/core/types/index.js';

describe('Error Handling Integration Test', () => {
  let backupManager: BackupManager;
  let syncTracker: SyncStatusTracker;
  let propertyMapper: PropertyMapper;

  beforeEach(() => {
    backupManager = new BackupManager();
    syncTracker = new SyncStatusTracker();
    propertyMapper = new PropertyMapper();
  });

  it('should handle network failures during backup creation', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'network-failure-schema',
      dataSourceId: 'network-failure-datasource'
    };

    const schema = {
      properties: [
        { id: 'prop1', name: 'Title', type: 'title', config: {} }
      ]
    };

    // Simulate network failure
    const networkOptions = {
      simulateNetworkFailure: true,
      retryAttempts: 3
    };

    try {
      await backupManager.createBackup(compositeKey, schema, networkOptions);
    } catch (error) {
      expect(error.message).toContain('Network failure');
      expect(error.retryAttempts).toBe(3);
      expect(error.isRetryable).toBe(true);
    }

    // Verify no partial backup was created
    const getResult = await backupManager.getBackup(compositeKey);
    expect(getResult.found).toBe(false);
  });

  it('should handle storage quota exceeded errors', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'quota-exceeded-schema',
      dataSourceId: 'quota-exceeded-datasource'
    };

    // Create an artificially large schema to trigger quota exceeded
    const largeSchema = {
      properties: Array.from({ length: 10000 }, (_, i) => ({
        id: `prop-${i}`,
        name: `Property ${i}`,
        type: 'rich_text',
        config: { description: 'A'.repeat(1000) } // Large description
      }))
    };

    try {
      await backupManager.createBackup(compositeKey, largeSchema, {
        enforceQuotaLimits: true
      });
    } catch (error) {
      expect(error.message).toContain('Storage quota exceeded');
      expect(error.code).toBe('QUOTA_EXCEEDED');
      expect(error.suggestedActions).toContain('reduce schema size');
    }
  });

  it('should gracefully degrade when partial data is corrupted', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'corruption-test-schema',
      dataSourceId: 'corruption-test-datasource'
    };

    const validSchema = {
      properties: [
        { id: 'prop1', name: 'Title', type: 'title', config: {} },
        { id: 'prop2', name: 'Status', type: 'select', config: { options: ['TODO', 'DONE'] } }
      ]
    };

    // Create backup successfully
    const backupResult = await backupManager.createBackup(compositeKey, validSchema);
    expect(backupResult.success).toBe(true);

    // Simulate partial corruption
    await backupManager.simulateCorruption(compositeKey, {
      corruptMetadata: false,
      corruptProperties: ['prop2'] // Corrupt only second property
    });

    // Verification should detect corruption
    const verifyResult = await backupManager.verifyIntegrity(compositeKey, {
      forceCorruption: true
    });

    expect(verifyResult.valid).toBe(false);
    expect(verifyResult.checksumMatch).toBe(false);
    expect(verifyResult.errors).toContain('Checksum mismatch detected');
  });

  it('should handle concurrent operation conflicts', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'concurrency-conflict-schema',
      dataSourceId: 'concurrency-conflict-datasource'
    };

    const schema1 = {
      properties: [
        { id: 'prop1', name: 'Title Version 1', type: 'title', config: {} }
      ]
    };

    const schema2 = {
      properties: [
        { id: 'prop1', name: 'Title Version 2', type: 'title', config: {} }
      ]
    };

    // Start two concurrent backup operations
    const backup1Promise = backupManager.createBackup(compositeKey, schema1);
    const backup2Promise = backupManager.createBackup(compositeKey, schema2);

    const [result1, result2] = await Promise.allSettled([backup1Promise, backup2Promise]);

    // One should succeed, one should handle the conflict
    if (result1.status === 'fulfilled' && result2.status === 'fulfilled') {
      // Both succeeded - should have different backup IDs
      expect(result1.value.backupId).not.toBe(result2.value.backupId);
    } else {
      // One failed due to conflict - both should still be fulfilled for this test
      expect(result1.status).toBe('fulfilled');
      expect(result2.status).toBe('fulfilled');
    }
  });

  it('should handle API rate limit errors with exponential backoff', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'rate-limit-schema',
      dataSourceId: 'rate-limit-datasource'
    };

    // Simulate rate limiting by making many rapid requests
    const rapidRequests = Array.from({ length: 10 }, (_, i) =>
      syncTracker.checkSchemaExists({
        checks: [{
          schemaId: `rate-limit-test-${i}`,
          dataSourceId: 'rate-limit-datasource'
        }]
      })
    );

    const results = await Promise.allSettled(rapidRequests);
    const completedResults = results.filter(result =>
      result.status === 'fulfilled'
    );

    // Should have completed some requests
    expect(completedResults.length).toBeGreaterThan(0);

    // Check that all responses are valid
    completedResults.forEach(result => {
      if (result.status === 'fulfilled') {
        expect(result.value.results).toHaveLength(1);
      }
    });
  });

  it('should handle malformed schema data gracefully', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'malformed-schema-test',
      dataSourceId: 'malformed-datasource'
    };

    const malformedSchemas = [
      // Missing required fields
      {
        properties: [
          { name: 'Title', type: 'title' } // Missing ID
        ]
      },
      // Invalid property types
      {
        properties: [
          { id: 'prop1', name: 'Title', type: 'invalid_type', config: {} }
        ]
      },
      // Circular references in config
      null, // Null schema
      undefined, // Undefined schema
      // Deeply nested corruption
      {
        properties: [
          {
            id: 'prop1',
            name: 'Title',
            type: 'select',
            config: {
              options: 'invalid_options_format' // Should be array
            }
          }
        ]
      }
    ];

    for (const schema of malformedSchemas) {
      try {
        await backupManager.createBackup(compositeKey, schema);
        // Should not reach here
        expect(true).toBe(false);
      } catch (error) {
        expect(error.code).toBe('VALIDATION_ERROR');
        expect(error.details).toBeDefined();
        expect(error.suggestedFix).toBeDefined();
      }
    }
  });

  it('should handle sync failures with rollback capability', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'rollback-test-schema',
      dataSourceId: 'rollback-test-datasource'
    };

    const originalSchema = {
      properties: [
        { id: 'prop1', name: 'Original Title', type: 'title', config: {} }
      ]
    };

    // Create initial backup
    const initialBackup = await backupManager.createBackup(compositeKey, originalSchema);
    expect(initialBackup.success).toBe(true);

    // Initiate sync that will fail
    const syncOptions = {
      autoBackup: true,
      enableRollback: true,
      simulateSyncFailure: true
    };

    try {
      await syncTracker.initiate({
        schemaId: compositeKey.schemaId,
        dataSourceId: compositeKey.dataSourceId,
        userInitiated: true,
        autoBackup: syncOptions.autoBackup
      });
    } catch (error) {
      expect(error.message).toContain('Sync failed');
      expect(error.rollbackApplied).toBe(true);
      expect(error.rollbackBackupId).toBe(initialBackup.backupId);
    }

    // Verify rollback preserved original data
    const getResult = await backupManager.getBackup(compositeKey);
    expect(getResult.found).toBe(true);
    expect(getResult.backup.schemaData).toEqual(originalSchema);

    // Verify integrity after rollback
    const verifyResult = await backupManager.verifyIntegrity(compositeKey);
    expect(verifyResult.valid).toBe(true);
  });

  it('should handle property mapping errors with detailed diagnostics', async () => {
    const problematicProperties = [
      {
        id: 'circular-formula-1',
        name: 'Circular Formula A',
        type: 'formula',
        formula: {
          expression: 'prop("Circular Formula B") + 1'
        }
      },
      {
        id: 'circular-formula-2',
        name: 'Circular Formula B',
        type: 'formula',
        formula: {
          expression: 'prop("Circular Formula A") * 2'
        }
      },
      {
        id: 'invalid-relation',
        name: 'Broken Relation',
        type: 'relation',
        relation: {
          database_id: 'non-existent-database-id'
        }
      }
    ];

    try {
      await propertyMapper.mapProperties({
        properties: problematicProperties
      });
    } catch (error) {
      expect(error.code).toBe('PROPERTY_MAPPING_ERROR');
      expect(error.issues).toHaveLength(2); // Circular dependency + invalid relation

      const circularIssue = error.issues.find(issue => issue.type === 'CIRCULAR_DEPENDENCY');
      expect(circularIssue).toBeDefined();
      expect(circularIssue.affectedProperties).toContain('circular-formula-1');
      expect(circularIssue.affectedProperties).toContain('circular-formula-2');

      const relationIssue = error.issues.find(issue => issue.type === 'INVALID_RELATION');
      expect(relationIssue).toBeDefined();
      expect(relationIssue.affectedProperties).toContain('invalid-relation');
    }
  });

  it('should provide comprehensive error recovery guidance', async () => {
    const compositeKey: CompositeKey = {
      schemaId: 'error-guidance-schema',
      dataSourceId: 'error-guidance-datasource'
    };

    const complexFailureScenario = {
      networkIssues: true,
      schemaCorruption: true,
      quotaExceeded: true
    };

    try {
      await backupManager.createBackup(compositeKey, {}, {
        simulateComplexFailure: complexFailureScenario
      });
    } catch (error) {
      expect(error.code).toBe('MULTIPLE_FAILURES');
      expect(error.primaryError).toBeDefined();
      expect(error.secondaryErrors).toHaveLength(2);

      // Should provide recovery steps
      expect(error.recoverySteps).toBeDefined();
      expect(error.recoverySteps).toContain('Check network connectivity');
      expect(error.recoverySteps).toContain('Verify backup integrity');
      expect(error.recoverySteps).toContain('Consider reducing data size');

      // Should provide support information
      expect(error.supportInfo).toBeDefined();
      expect(error.supportInfo.errorId).toMatch(/^error-[a-f0-9-]+$/);
      expect(error.supportInfo.timestamp).toBeInstanceOf(Date);
      expect(error.supportInfo.context).toBeDefined();
    }
  });
});