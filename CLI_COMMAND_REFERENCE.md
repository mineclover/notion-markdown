# CLI Command Reference - Notion Markdown Library

This comprehensive reference documents all available CLI commands for the notion-markdown library, including the new database schema synchronization and backup system commands.

## Table of Contents

1. [Core Commands](#core-commands)
2. [Database Schema & Sync Commands](#database-schema--sync-commands)
3. [Backup Management Commands](#backup-management-commands)
4. [Output Formats](#output-formats)
5. [Global Options](#global-options)
6. [Examples](#examples)

## Core Commands

### `test`
Test connectivity to the Notion API.

```bash
npm run start -- test
```

**Example Output:**
```
✅ Connection successful!
Response time: 759ms
```

### `upload-to-database`
Upload a markdown file to a Notion database with property mapping.

```bash
npm run start -- upload-to-database -f <file> -d <database-id> [options]
```

**Options:**
- `-f, --file <path>` - Path to markdown file (required)
- `-d, --database <id>` - Database ID (required)
- `--dry-run` - Preview upload without making changes
- `--verbose` - Enable verbose output
- `--format <type>` - Output format (simple, json, structured)

**Example:**
```bash
npm run start -- upload-to-database -f project.md -d 26d48583746080d68428d0656175b5b8 --verbose
```

### `download-page`
Download a Notion page as markdown.

```bash
npm run start -- download-page -p <page-id> [options]
```

**Options:**
- `-p, --page <id>` - Page ID (required)
- `-f, --file <path>` - Output file path (optional)
- `--dry-run` - Preview download without creating files
- `--format <type>` - Output format (simple, json, structured)

**Example:**
```bash
npm run start -- download-page -p 27848583746081cea029fa2ca71dd076 -f downloaded.md
```

### `inspect-database`
Inspect a Notion database schema and properties.

```bash
npm run start -- inspect-database -d <database-id> [options]
```

**Options:**
- `-d, --database <id>` - Database ID (required)
- `--show-properties` - Display detailed property information
- `--verbose` - Enable verbose output
- `--format <type>` - Output format (simple, json, structured)

**Example:**
```bash
npm run start -- inspect-database -d 26d48583746080d68428d0656175b5b8 --show-properties --verbose
```

### `validate-database`
Validate frontmatter properties against database schema.

```bash
npm run start -- validate-database -f <file> -d <database-id> [options]
```

**Options:**
- `-f, --file <path>` - Path to markdown file (required)
- `-d, --database <id>` - Database ID (required)
- `--strict` - Enable strict validation mode
- `--format <type>` - Output format (simple, json, structured)

**Example:**
```bash
npm run start -- validate-database -f project.md -d 26d48583746080d68428d0656175b5b8 --strict
```

### `generate-test-data`
Generate test markdown files with appropriate frontmatter for a database.

```bash
npm run start -- generate-test-data -d <database-id> [options]
```

**Options:**
- `-d, --database <id>` - Database ID (required)
- `-o, --output <path>` - Output directory (default: current directory)
- `--count <number>` - Number of test files to generate (default: 3)
- `--format <type>` - Output format (simple, json, structured)

**Example:**
```bash
npm run start -- generate-test-data -d 26d48583746080d68428d0656175b5b8 --count 5 -o test-files/
```

## Database Schema & Sync Commands

### `backup-schema`
Create a backup of a database schema for synchronization purposes.

```bash
npm run start -- backup-schema -d <database-id> -s <data-source-id> [options]
```

**Options:**
- `-d, --database <id>` - Database ID (required)
- `-s, --data-source <id>` - Data source ID (required)
- `--include-metadata` - Include additional metadata in backup
- `--validate` - Validate schema before backup
- `--format <type>` - Output format (simple, json, structured, compact)

**Example:**
```bash
npm run start -- backup-schema -d 26d48583746080d68428d0656175b5b8 -s ds-456789 --include-metadata --format structured
```

**Example Output (Structured Format):**
```json
{
  "success": true,
  "data": {
    "backupId": "backup_123456789",
    "timestamp": "2025-01-15T14:30:00Z",
    "schemaChecksum": "a1b2c3d4e5f6",
    "compositeKey": "26d48583746080d68428d0656175b5b8:ds-456789"
  },
  "metadata": {
    "propertyCount": 8,
    "backupSize": "2.3 KB"
  }
}
```

### `check-schema-exists`
Check if a schema exists in the backup system.

```bash
npm run start -- check-schema-exists -d <database-id> -s <data-source-id> [options]
```

**Options:**
- `-d, --database <id>` - Database ID (required)
- `-s, --data-source <id>` - Data source ID (required)
- `--show-details` - Show additional existence details
- `--format <type>` - Output format (simple, json, structured, compact)

**Example:**
```bash
npm run start -- check-schema-exists -d 26d48583746080d68428d0656175b5b8 -s ds-456789 --show-details
```

**Example Output:**
```
✅ Schema exists
📅 Last sync: 2025-01-15T14:30:00Z
🔄 Sync operations: 3 total (2 successful, 1 pending)
```

### `sync-check`
Check synchronization status for database schemas.

```bash
npm run start -- sync-check [options]
```

**Options:**
- `-d, --database <id>` - Filter by database ID (optional)
- `-s, --data-source <id>` - Filter by data source ID (optional)
- `--status <status>` - Filter by sync status (PENDING, IN_PROGRESS, COMPLETED, FAILED, CANCELLED, RETRYING)
- `--recent` - Show only recent sync operations (last 24 hours)
- `--format <type>` - Output format (simple, json, structured, compact, table)

**Example:**
```bash
npm run start -- sync-check --status IN_PROGRESS --recent --format table
```

**Example Output (Table Format):**
```
┌─────────────┬──────────────┬─────────────┬─────────────────────┬──────────┬─────────┐
│ Sync ID     │ Database     │ Data Source │ Status              │ Progress │ Started │
├─────────────┼──────────────┼─────────────┼─────────────────────┼──────────┼─────────┤
│ sync_123    │ 26d48583...  │ ds-456789   │ IN_PROGRESS         │ 65%      │ 2m ago  │
│ sync_124    │ 87654321...  │ ds-987654   │ RETRYING            │ 30%      │ 5m ago  │
└─────────────┴──────────────┴─────────────┴─────────────────────┴──────────┴─────────┘
```

### `list-sync-operations`
List all synchronization operations with filtering options.

```bash
npm run start -- list-sync-operations [options]
```

**Options:**
- `--status <status>` - Filter by status (PENDING, IN_PROGRESS, COMPLETED, FAILED, CANCELLED, RETRYING)
- `--operation-type <type>` - Filter by operation type (UPLOAD, SYNC, BACKUP)
- `--limit <number>` - Limit number of results (default: 50)
- `--page <number>` - Page number for pagination (default: 1)
- `--format <type>` - Output format (simple, json, structured, compact, table)

**Example:**
```bash
npm run start -- list-sync-operations --status COMPLETED --operation-type UPLOAD --limit 10 --format table
```

**Example Output (Simple Format):**
```
📋 Sync Operations (10 of 25 total)

🆔 sync_120 | 📊 COMPLETED | ⬆️  UPLOAD | ✅ 2025-01-15T14:25:00Z
🆔 sync_119 | 📊 COMPLETED | ⬆️  UPLOAD | ✅ 2025-01-15T14:20:00Z
🆔 sync_118 | 📊 COMPLETED | 🔄 SYNC   | ✅ 2025-01-15T14:15:00Z

💡 Use --page 2 to see more results
```

### `verify-backup`
Verify the integrity of a schema backup.

```bash
npm run start -- verify-backup -d <database-id> -s <data-source-id> [options]
```

**Options:**
- `-d, --database <id>` - Database ID (required)
- `-s, --data-source <id>` - Data source ID (required)
- `--checksum <hash>` - Expected checksum for verification (optional)
- `--deep` - Perform deep integrity verification
- `--format <type>` - Output format (simple, json, structured, compact)

**Example:**
```bash
npm run start -- verify-backup -d 26d48583746080d68428d0656175b5b8 -s ds-456789 --deep --format structured
```

**Example Output (Structured Format):**
```json
{
  "success": true,
  "data": {
    "verified": true,
    "checksumMatch": true,
    "dataIntegrity": true,
    "backupId": "backup_123456789",
    "verifiedAt": "2025-01-15T15:00:00Z"
  },
  "verification": {
    "structure": "✅ Valid",
    "properties": "✅ All 8 properties verified",
    "metadata": "✅ Complete",
    "checksum": "✅ Matches expected (a1b2c3d4e5f6)"
  },
  "details": []
}
```

## Output Formats

The CLI supports multiple output formats for different use cases:

### `simple` (Default)
Human-readable output with emojis and clear formatting.
```
✅ Upload completed successfully
📄 Page ID: 27848583746081cea029fa2ca71dd076
📊 Properties: 3
```

### `json`
Raw JSON output for programmatic use.
```json
{
  "success": true,
  "data": {
    "pageId": "27848583746081cea029fa2ca71dd076",
    "propertyCount": 3
  }
}
```

### `structured`
Enhanced JSON with additional metadata and context.
```json
{
  "success": true,
  "data": {
    "pageId": "27848583746081cea029fa2ca71dd076",
    "propertyCount": 3,
    "url": "https://www.notion.so/page-27848583746081cea029fa2ca71dd076"
  },
  "metadata": {
    "timestamp": "2025-01-15T15:00:00Z",
    "processingTime": "1.2s"
  }
}
```

### `compact`
Minimal output for scripting and automation.
```
SUCCESS:page:27848583746081cea029fa2ca71dd076:properties:3
```

### `table`
Tabular format for list operations (where applicable).
```
┌─────────────┬──────────────┬─────────────┐
│ Property    │ Type         │ Required    │
├─────────────┼──────────────┼─────────────┤
│ Title       │ title        │ Yes         │
│ Status      │ select       │ No          │
└─────────────┴──────────────┴─────────────┘
```

## Global Options

### Environment Variables

Set these environment variables for authentication:

```bash
export NOTION_API_KEY="secret_xxxxxxxxxxxxx"
export NOTION_DATABASE_ID="26d48583746080d68428d0656175b5b8"  # Optional default
```

### Common Flags

- `--verbose` - Enable detailed logging and output
- `--quiet` - Minimize output (only show errors and essential information)
- `--dry-run` - Preview operations without making changes
- `--help` - Show command-specific help
- `--version` - Show version information

### Configuration

The CLI can be configured using:
1. Command-line arguments (highest priority)
2. Environment variables
3. Configuration files (lowest priority)

## Examples

### Basic Workflow

1. **Test connection:**
   ```bash
   npm run start -- test
   ```

2. **Inspect database schema:**
   ```bash
   npm run start -- inspect-database -d 26d48583746080d68428d0656175b5b8 --show-properties
   ```

3. **Create schema backup:**
   ```bash
   npm run start -- backup-schema -d 26d48583746080d68428d0656175b5b8 -s ds-main --validate
   ```

4. **Upload with validation:**
   ```bash
   npm run start -- validate-database -f project.md -d 26d48583746080d68428d0656175b5b8
   npm run start -- upload-to-database -f project.md -d 26d48583746080d68428d0656175b5b8
   ```

### Automation Scripts

**Check sync status and alert on failures:**
```bash
#!/bin/bash
FAILED_SYNCS=$(npm run start -- list-sync-operations --status FAILED --format json | jq '.data.operations | length')
if [ "$FAILED_SYNCS" -gt 0 ]; then
  echo "Alert: $FAILED_SYNCS failed sync operations found"
  npm run start -- list-sync-operations --status FAILED --format table
fi
```

**Backup all schemas before maintenance:**
```bash
#!/bin/bash
DATABASES=("26d48583746080d68428d0656175b5b8" "87654321876543218765432187654321")
for db in "${DATABASES[@]}"; do
  echo "Backing up database: $db"
  npm run start -- backup-schema -d "$db" -s "ds-main" --format compact
done
```

**Batch upload with validation:**
```bash
#!/bin/bash
for file in docs/*.md; do
  echo "Validating: $file"
  npm run start -- validate-database -f "$file" -d 26d48583746080d68428d0656175b5b8 --format json
  if [ $? -eq 0 ]; then
    echo "Uploading: $file"
    npm run start -- upload-to-database -f "$file" -d 26d48583746080d68428d0656175b5b8
  fi
done
```

### Advanced Usage

**Monitor sync operations in real-time:**
```bash
watch -n 30 'npm run start -- sync-check --recent --format table'
```

**Generate comprehensive database report:**
```bash
npm run start -- inspect-database -d 26d48583746080d68428d0656175b5b8 --show-properties --format structured > database-report.json
npm run start -- list-sync-operations --format structured >> sync-report.json
```

**Verify all backups:**
```bash
npm run start -- list-sync-operations --operation-type BACKUP --status COMPLETED --format json | \
jq -r '.data.operations[] | .schemaId + " " + .dataSourceId' | \
while read schema_id data_source_id; do
  npm run start -- verify-backup -d "$schema_id" -s "$data_source_id" --deep
done
```

## Error Handling

### Common Error Scenarios

1. **Authentication Errors:**
   ```
   ❌ Authentication failed: Invalid API key
   💡 Check your NOTION_API_KEY environment variable
   ```

2. **Database Not Found:**
   ```
   ❌ Database not found: 26d48583746080d68428d0656175b5b8
   💡 Verify the database ID and ensure you have access
   ```

3. **Property Validation Errors:**
   ```
   ❌ Validation failed: Property 'priority' expects select value
   💡 Valid options: Low, Medium, High
   ```

4. **Network Errors:**
   ```
   ⚠️  Network timeout - retrying in 2 seconds... (attempt 2/3)
   ❌ Upload failed after 3 attempts
   💡 Check your internet connection and Notion API status
   ```

5. **Backup Integrity Errors:**
   ```
   ❌ Backup verification failed: Checksum mismatch
   💡 Expected: a1b2c3d4, Got: x9y8z7w6
   💡 Consider creating a new backup
   ```

### Exit Codes

- `0` - Success
- `1` - General error
- `2` - Authentication error
- `3` - Validation error
- `4` - Network error
- `5` - File system error

## Support

For additional help and troubleshooting:

1. **Command-specific help:** `npm run start -- <command> --help`
2. **Verbose output:** Add `--verbose` to any command for detailed logs
3. **Debug mode:** Set `DEBUG=notion-markdown:*` environment variable
4. **Dry-run testing:** Use `--dry-run` to safely test operations

## Version History

- **v2.1.0** - Added database schema synchronization and backup commands
- **v2.0.0** - Added database upload functionality with property mapping
- **v1.0.0** - Initial CLI with basic upload/download functionality

---

*Last updated: 2025-01-15*