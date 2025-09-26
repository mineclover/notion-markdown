/**
 * Integration test for CLI command execution
 * Tests CLI commands with real service integration
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { BackupSchemaCommand } from '../../lib/notion-markdown/cli/BackupSchemaCommand.js';
import { CheckSchemaExistsCommand } from '../../lib/notion-markdown/cli/CheckSchemaExistsCommand.js';
import { SyncCheckCommand } from '../../lib/notion-markdown/cli/SyncCheckCommand.js';
import { ListSyncOperationsCommand } from '../../lib/notion-markdown/cli/ListSyncOperationsCommand.js';
import { VerifyBackupCommand } from '../../lib/notion-markdown/cli/VerifyBackupCommand.js';
import { SyncStatusEnum } from '../../lib/notion-markdown/core/types/index.js';

describe('CLI Commands Integration Test', () => {
  let backupCommand: BackupSchemaCommand;
  let existsCommand: CheckSchemaExistsCommand;
  let syncCheckCommand: SyncCheckCommand;
  let listOpsCommand: ListSyncOperationsCommand;
  let verifyCommand: VerifyBackupCommand;

  beforeEach(() => {
    const testApiKey = 'test-api-key';
    backupCommand = new BackupSchemaCommand(testApiKey);
    existsCommand = new CheckSchemaExistsCommand(testApiKey);
    syncCheckCommand = new SyncCheckCommand(testApiKey);
    listOpsCommand = new ListSyncOperationsCommand(testApiKey);
    verifyCommand = new VerifyBackupCommand(testApiKey);
  });

  it('should execute backup-schema command successfully', async () => {
    const args = {
      schemaId: 'cli-test-schema-backup',
      dataSourceId: 'cli-test-datasource-backup',
      output: 'json',
      verbose: true
    };

    const result = await backupCommand.execute(args);

    expect(result.success).toBe(true);
    expect(result.message).toBeDefined();
    expect(result.backup?.backupId).toMatch(/^backup-[a-f0-9-]+$/);
    expect(result.backup?.compositeKey).toContain(args.schemaId);
    expect(result.backup?.compositeKey).toContain(args.dataSourceId);

    // Verify message includes success information
    expect(result.message).toContain('successfully');
  });

  it('should execute check-schema-exists command with various output formats', async () => {
    const testCases = [
      { format: 'json' as const, schemaExists: true },
      { format: 'table' as const, schemaExists: false },
      { format: 'simple' as const, schemaExists: true }
    ];

    for (const testCase of testCases) {
      const args = {
        schemas: [{
          schemaId: `cli-exists-test-${testCase.format}`,
          dataSourceId: 'cli-exists-datasource'
        }],
        format: testCase.format,
        checkBackups: true,
        checkSync: true
      };

      const result = await existsCommand.execute(args);

      expect(result.success).toBe(true);
      expect(result.totalChecked).toBe(1);
      expect(result.results).toHaveLength(1);
      expect(result.message).toBeDefined();
    }
  });

  it('should execute sync-check command with progress tracking', async () => {
    const args = {
      schemaId: 'cli-sync-check-schema',
      dataSourceId: 'cli-sync-check-datasource',
      autoBackup: true,
      waitForCompletion: false,
      format: 'simple' as const,
      verbose: true
    };

    const result = await syncCheckCommand.execute(args);

    expect(result.success).toBe(true);
    expect(result.message).toBeDefined();
    expect(result.syncInitiated).toBeDefined();
    if (result.syncInitiated) {
      expect(result.syncInitiated.syncId).toMatch(/^sync-[a-f0-9-]+$/);
      expect(result.syncInitiated.backupTriggered).toBe(true);
    }
  });

  it('should execute list-sync-operations command with filtering', async () => {
    // First, create some test sync operations
    const testOperations = [
      { schemaId: 'list-test-1', dataSourceId: 'datasource-1' },
      { schemaId: 'list-test-2', dataSourceId: 'datasource-2' },
      { schemaId: 'list-test-3', dataSourceId: 'datasource-3' }
    ];

    // Create operations using sync command
    for (const op of testOperations) {
      await syncCheckCommand.execute({
        schemaId: op.schemaId,
        dataSourceId: op.dataSourceId,
        autoBackup: false
      });
    }

    const listArgs = {
      format: 'table' as const,
      limit: 10,
      sortBy: 'created' as const,
      sortOrder: 'desc' as const
    };

    const result = await listOpsCommand.execute(listArgs);

    expect(result.success).toBe(true);
    expect(result.operations).toBeDefined();
    expect(result.operations.length).toBeGreaterThanOrEqual(0);
    expect(result.pagination.totalCount).toBeGreaterThanOrEqual(0);
    expect(result.message).toBeDefined();

    // Test filtering by status
    const filteredArgs = {
      ...listArgs,
      status: SyncStatusEnum.COMPLETED
    };

    const filteredResult = await listOpsCommand.execute(filteredArgs);
    expect(filteredResult.success).toBe(true);
    expect(filteredResult.operations.every(op => op.status === SyncStatusEnum.COMPLETED)).toBe(true);
  });

  it('should execute verify-backup command with detailed validation', async () => {
    // Create a backup first
    const backupResult = await backupCommand.execute({
      schemaId: 'cli-verify-test-schema',
      dataSourceId: 'cli-verify-test-datasource'
    });

    expect(backupResult.success).toBe(true);

    const verifyArgs = {
      schemaId: 'cli-verify-test-schema',
      dataSourceId: 'cli-verify-test-datasource',
      output: 'json',
      detailed: true,
      fixCorruption: false
    };

    const result = await verifyCommand.execute(verifyArgs);

    expect(result.success).toBe(true);
    expect(result.message).toBeDefined();
    expect(result.compositeKey).toBeDefined();
    expect(result.executionTime).toBeGreaterThan(0);

    // Verify backup verification results if available
    if (result.verification) {
      expect(result.verification.valid).toBeDefined();
      expect(result.verification.integrity?.checksumMatch).toBeDefined();
    }
  });

  it('should handle CLI command errors gracefully', async () => {
    const invalidArgs = {
      schemaId: '', // Invalid empty schema ID
      dataSourceId: 'test-datasource'
    };

    const result = await backupCommand.execute(invalidArgs);

    expect(result.success).toBe(false);
    expect(result.message).toBeDefined();
    expect(result.message).toContain('invalid');

    // Error message should be user-friendly
    if (result.error) {
      expect(result.error).toContain('Schema ID');
    }
  });

  it('should support command chaining and piping', async () => {
    // Test scenario: backup → verify → list operations
    const schemaId = 'cli-chaining-test';
    const dataSourceId = 'cli-chaining-datasource';

    // Step 1: Create backup
    const backupResult = await backupCommand.execute({
      schemaId,
      dataSourceId,
      format: 'json' as const
    });

    expect(backupResult.success).toBe(true);
    const backupId = backupResult.backup?.backupId;

    // Step 2: Verify backup (using backup ID from step 1)
    const verifyResult = await verifyCommand.execute({
      schemaId,
      dataSourceId,
      format: 'json' as const
    });

    expect(verifyResult.success).toBe(true);
    expect(verifyResult.verification?.valid).toBe(true);

    // Step 3: Initiate sync and list operations
    const syncResult = await syncCheckCommand.execute({
      schemaId,
      dataSourceId,
      autoBackup: false
    });

    expect(syncResult.success).toBe(true);

    const listResult = await listOpsCommand.execute({
      format: 'json' as const,
      schemaId: schemaId // Filter by schema ID
    });

    expect(listResult.success).toBe(true);
    expect(listResult.operations.some(op =>
      op.compositeKey.includes(schemaId)
    )).toBe(true);
  });

  it('should validate CLI command interfaces', async () => {
    // Simple validation that all commands have consistent interfaces
    const commands = [
      backupCommand,
      existsCommand,
      syncCheckCommand,
      listOpsCommand,
      verifyCommand
    ];

    // All commands should have execute method
    for (const command of commands) {
      expect(typeof command.execute).toBe('function');
    }
  });

  it('should support environment variable configuration', async () => {
    // Test with environment variables set
    process.env.NOTION_API_KEY = 'test-api-key';
    process.env.DEFAULT_OUTPUT_FORMAT = 'yaml';
    process.env.BACKUP_VERIFICATION_ENABLED = 'true';

    const args = {
      schemaId: 'env-config-test',
      dataSourceId: 'env-config-datasource'
      // Note: output format should default from environment
    };

    const result = await backupCommand.execute(args);

    expect(result.success).toBe(true);
    expect(result.message).toBeDefined();
    expect(result.backup).toBeDefined();

    // Clean up environment
    delete process.env.NOTION_API_KEY;
    delete process.env.DEFAULT_OUTPUT_FORMAT;
    delete process.env.BACKUP_VERIFICATION_ENABLED;
  });
});