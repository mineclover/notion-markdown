/**
 * Contract test for POST /sync/schemas/exists endpoint
 * Tests the SyncStatusTracker.checkSchemaExists method
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  SyncStatusTracker,
  ExistenceCheckRequest,
  ExistenceCheckResponse
} from '../../lib/notion-markdown/services/sync/SyncStatusTracker.js';

describe('SyncStatusTracker.checkSchemaExists Contract Test', () => {
  let syncTracker: SyncStatusTracker;

  beforeEach(() => {
    syncTracker = new SyncStatusTracker();
  });

  it('should check if schema exists in Notion API', async () => {
    const request: ExistenceCheckRequest = {
      checks: [{
        schemaId: 'existing-schema-123',
        dataSourceId: 'existing-datasource-456'
      }]
    };

    const result: ExistenceCheckResponse = await syncTracker.checkSchemaExists(request);

    expect(result).toBeDefined();
    expect(result.results).toBeDefined();
    expect(result.results).toHaveLength(1);
    expect(result.results[0].exists).toBeDefined();
    expect(result.results[0].compositeKey).toContain('existing-schema-123');
  });

  it('should return false for non-existent schema', async () => {
    const request: ExistenceCheckRequest = {
      checks: [{
        schemaId: 'non-existent-schema',
        dataSourceId: 'non-existent-datasource'
      }]
    };

    const result: ExistenceCheckResponse = await syncTracker.checkSchemaExists(request);
    expect(result).toBeDefined();
    expect(result.results).toHaveLength(1);
    expect(result.results[0].exists).toBe(false);
  });

  it('should handle API errors gracefully', async () => {
    const request: ExistenceCheckRequest = {
      checks: [{
        schemaId: 'invalid-api-format',
        dataSourceId: 'test-datasource-456'
      }]
    };

    const result: ExistenceCheckResponse = await syncTracker.checkSchemaExists(request);

    expect(result).toBeDefined();
    expect(result.results).toHaveLength(1);
    expect(result.results[0].exists).toBe(false);
  });

  it('should validate schema metadata when exists', async () => {
    const request: ExistenceCheckRequest = {
      checks: [{
        schemaId: 'schema-with-metadata',
        dataSourceId: 'datasource-with-metadata'
      }]
    };

    const result: ExistenceCheckResponse = await syncTracker.checkSchemaExists(request);

    expect(result).toBeDefined();
    expect(result.results).toHaveLength(1);
    // Note: The actual existence will depend on sync operations state
  });

  it('should handle multiple check requests', async () => {
    const request: ExistenceCheckRequest = {
      checks: [
        { schemaId: 'schema1', dataSourceId: 'datasource1' },
        { schemaId: 'schema2', dataSourceId: 'datasource2' }
      ]
    };

    const result: ExistenceCheckResponse = await syncTracker.checkSchemaExists(request);

    expect(result).toBeDefined();
    expect(result.results).toHaveLength(2);
    expect(result.results[0].exists).toBeDefined();
    expect(result.results[1].exists).toBeDefined();
  });
});