# Quickstart Guide: Database Schema Synchronization & Backup System

## Prerequisites

- Node.js 16+ installed
- Existing Notion database access
- Valid Notion API token with database permissions
- TypeScript/JavaScript development environment

## Installation & Setup

```bash
# Install dependencies (if not already installed)
npm install @context-action/notion-markdown

# Set up environment variables
export NOTION_TOKEN="your_notion_token_here"
export NOTION_DATABASE_URL="https://www.notion.so/your-database-url"
```

## Quick Test Scenarios

### 1. Basic Schema Backup & Sync Test

```typescript
import { DatabaseService, BackupManager, SyncStatusTracker } from '@context-action/notion-markdown';

// Test Case: Create backup for database schema
const testBasicBackupSync = async () => {
  // Step 1: Initialize services
  const dbService = new DatabaseService();
  const backupManager = new BackupManager();
  const syncTracker = new SyncStatusTracker();

  // Step 2: Get database schema
  const schema = await dbService.getSchema('test-schema-id', 'test-datasource-id');
  console.log('Retrieved schema:', schema.compositeKey);

  // Step 3: Create backup
  const backup = await backupManager.createBackup({
    schemaId: schema.schemaId,
    dataSourceId: schema.dataSourceId,
    propertyValues: schema.properties,
    metadata: {
      source: 'user',
      reason: 'quickstart test'
    }
  });
  console.log('Backup created:', backup.backupId);

  // Step 4: Verify existence
  const exists = await backupManager.checkExists(schema.compositeKey);
  console.log('Backup exists:', exists);

  // Step 5: Initiate sync check
  const syncOp = await syncTracker.initiate({
    schemaId: schema.schemaId,
    dataSourceId: schema.dataSourceId,
    userInitiated: true,
    autoBackup: true
  });
  console.log('Sync initiated:', syncOp.syncId);
};
```

### 2. Multi-Data Source Schema Management

```typescript
// Test Case: Handle multiple schemas with same ID across different data sources
const testMultiDataSourceManagement = async () => {
  const backupManager = new BackupManager();

  // Create schemas with same ID but different data sources
  const schema1 = {
    schemaId: 'shared-schema-id',
    dataSourceId: 'datasource-1',
    properties: { title: 'Title 1', status: 'active' }
  };

  const schema2 = {
    schemaId: 'shared-schema-id', // Same schema ID
    dataSourceId: 'datasource-2', // Different data source
    properties: { title: 'Title 2', priority: 'high' }
  };

  // Should create two separate backups
  const backup1 = await backupManager.createBackup(schema1);
  const backup2 = await backupManager.createBackup(schema2);

  console.log('Schema 1 composite key:', backup1.compositeKey);
  console.log('Schema 2 composite key:', backup2.compositeKey);

  // Verify both exist independently
  const exists1 = await backupManager.checkExists(backup1.compositeKey);
  const exists2 = await backupManager.checkExists(backup2.compositeKey);

  console.log('Both schemas exist independently:', exists1 && exists2);
};
```

### 3. CLI Command Testing

```bash
# Test CLI commands for schema sync and backup

# Backup database schema
notion-markdown backup-schema \
  --schema-id "test-schema-id" \
  --data-source-id "test-datasource-id" \
  --reason "CLI test"

# Check schema existence
notion-markdown check-schema-exists \
  --composite-key "test-schema-id:test-datasource-id"

# Initiate sync check with auto-backup
notion-markdown sync-check \
  --schema-id "test-schema-id" \
  --data-source-id "test-datasource-id" \
  --auto-backup

# List sync operations
notion-markdown list-sync-operations \
  --status "COMPLETED" \
  --limit 10

# Verify backup integrity
notion-markdown verify-backup \
  --composite-key "test-schema-id:test-datasource-id"
```

### 4. Error Handling Validation

```typescript
// Test Case: Validate error handling for edge cases
const testErrorHandling = async () => {
  const backupManager = new BackupManager();

  try {
    // Should fail: Invalid composite key format
    await backupManager.getBackup('invalid-key-format');
  } catch (error) {
    console.log('Expected error for invalid key:', error.message);
  }

  try {
    // Should fail: Duplicate backup creation
    const schema = { schemaId: 'test', dataSourceId: 'test-ds', propertyValues: {} };
    await backupManager.createBackup(schema);
    await backupManager.createBackup(schema); // Should throw conflict error
  } catch (error) {
    console.log('Expected duplicate error:', error.message);
  }

  try {
    // Should fail: Non-existent backup retrieval
    await backupManager.getBackup('non-existent:backup-key');
  } catch (error) {
    console.log('Expected not found error:', error.message);
  }
};
```

### 5. Property Type Mapping Test

```typescript
// Test Case: Direct Notion API property mapping without conversion
const testPropertyMapping = async () => {
  const propertyMapper = new PropertyMapper();

  // Test mapping for different Notion property types
  const testProperties = {
    title: { type: 'title', title: {} },
    status: {
      type: 'select',
      select: { options: [{ name: 'Active', color: 'green' }] }
    },
    priority: {
      type: 'number',
      number: { format: 'number' }
    },
    tags: {
      type: 'multi_select',
      multi_select: { options: [{ name: 'urgent', color: 'red' }] }
    }
  };

  // Map properties with dependency categories
  const mappings = await propertyMapper.mapProperties({
    schemaId: 'test-schema',
    dataSourceId: 'test-datasource',
    properties: testProperties,
    dependencyCategories: {
      title: 'PATH_SPECIFIC',
      status: 'INTERNAL_DEPS',
      priority: 'TODO_COUNT',
      tags: 'LIBRARY_DEPS'
    }
  });

  console.log('Property mappings created:', mappings.length);
  mappings.forEach(mapping => {
    console.log(`${mapping.propertyName}: ${mapping.dependencyCategory}`);
  });
};
```

## Expected Results

### Success Indicators
- ✅ All backup operations complete without errors
- ✅ Composite keys generated correctly (format: `schemaId:dataSourceId`)
- ✅ Schema existence checks return accurate results
- ✅ Sync operations initiate and track status properly
- ✅ Property mappings preserve Notion API types exactly
- ✅ CLI commands execute successfully with proper output
- ✅ Error handling provides clear, actionable messages

### Validation Checklist

- [ ] Backup records contain complete property values
- [ ] Composite keys prevent duplication across data sources
- [ ] User-initiated sync triggers automatic backup
- [ ] Property type mapping uses direct Notion API interface
- [ ] Dependency categories are correctly assigned
- [ ] Error messages include resolution suggestions
- [ ] CLI commands support both JSON and human-readable output
- [ ] Memory usage stays within expected bounds for test data
- [ ] API rate limiting is respected during operations

## Integration Points

### With Existing Services
- **DatabaseService**: Extends with backup and sync methods
- **PropertyMapper**: Enhanced with direct API property handling
- **CLI Interface**: Adds new commands for sync and backup operations
- **Validation System**: Leverages existing patterns for error handling

### With External Systems
- **Notion API**: Direct integration without wrapper layers
- **File System**: Optional backup persistence for large datasets
- **Environment Configuration**: Uses existing dotenv patterns

## Performance Expectations

- **Memory Usage**: <50MB for 1000 schema backups
- **Backup Creation**: <2s for typical database schema
- **Existence Checks**: <100ms for cached schemas
- **Sync Operations**: <5s for single schema sync
- **CLI Response Time**: <3s for most operations

## Troubleshooting

### Common Issues

1. **Composite Key Format Error**
   - Ensure format: `schemaId:dataSourceId`
   - No spaces or special characters except hyphen/underscore

2. **Backup Already Exists**
   - Check existing backups before creation
   - Use update operation for existing schemas

3. **API Rate Limiting**
   - Operations automatically retry with exponential backoff
   - Consider batch operations for large datasets

4. **Memory Usage High**
   - Clear backup cache periodically
   - Use streaming for large property sets

---

**Quickstart Status**: Ready for testing
**Next Step**: Execute tests and validate against feature requirements