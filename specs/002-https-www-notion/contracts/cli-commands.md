# CLI Commands Contract

## Database Upload Command

### Command: `upload-to-database`

Upload markdown files to a Notion database with frontmatter property mapping.

#### Syntax
```bash
notion-markdown upload-to-database [options] <markdown-file> <database-id>
```

#### Arguments
- `<markdown-file>` - Path to markdown file with frontmatter
- `<database-id>` - Notion database ID or URL

#### Options
- `--api-key <key>` - Notion API key (or use NOTION_API_KEY env var)
- `--dry-run` - Validate and preview without uploading
- `--validate` - Perform validation only
- `--overwrite` - Overwrite existing pages
- `--create-properties` - Auto-create missing database properties
- `--format <format>` - Output format: json, table, minimal (default: table)
- `--help` - Show help information
- `--version` - Show version information

#### Examples
```bash
# Basic database upload
notion-markdown upload-to-database test-page.md 26d48583746080d68428d0656175b5b8

# Dry run with validation
notion-markdown upload-to-database --dry-run test-page.md https://www.notion.so/graph-mcp/26d48583746080d68428d0656175b5b8

# Upload with property creation
notion-markdown upload-to-database --create-properties page.md database-id

# JSON output format
notion-markdown upload-to-database --format json page.md database-id
```

#### Input Contract
**Markdown File Format:**
```markdown
---
title: "Test Page"
status: "In Progress"
priority: "High"
due_date: "2025-12-31"
tags: ["urgent", "test"]
completed: false
---

# Page Content

This is the page content in markdown format.
```

**Environment Variables:**
- `NOTION_API_KEY` - Notion API key (required if --api-key not provided)

#### Output Contract

**Success (Table Format):**
```
✅ Successfully uploaded to database
Database: Test Database
Page ID: 12345678-90ab-cdef-1234-567890abcdef
Properties uploaded: 5
Warnings: 1
```

**Success (JSON Format):**
```json
{
  "success": true,
  "pageId": "12345678-90ab-cdef-1234-567890abcdef",
  "databaseId": "26d48583746080d68428d0656175b5b8",
  "uploadedProperties": [
    {
      "name": "title",
      "value": "Test Page",
      "type": "title",
      "isValid": true
    }
  ],
  "warnings": ["Property 'tags' was converted to multi_select"]
}
```

**Validation Error:**
```
❌ Validation failed
Error: Property 'status' is required but missing
Error: Property 'priority' has invalid value 'High' (expected: Low, Medium, High)
Suggestion: Add missing properties to frontmatter
```

**Upload Error:**
```
❌ Upload failed
Error: Permission denied to database 26d48583746080d68428d0656175b5b8
Suggestion: Check API key permissions
```

#### Exit Codes
- `0` - Success
- `1` - Validation error
- `2` - Upload error
- `3` - Permission error
- `4` - Network error
- `5` - Invalid arguments

## Validation Command

### Command: `validate-database`

Validate markdown frontmatter against database schema without uploading.

#### Syntax
```bash
notion-markdown validate-database [options] <markdown-file> <database-id>
```

#### Arguments
- `<markdown-file>` - Path to markdown file with frontmatter
- `<database-id>` - Notion database ID or URL

#### Options
- `--api-key <key>` - Notion API key
- `--format <format>` - Output format: json, table, minimal
- `--help` - Show help information

#### Output Contract

**Validation Success:**
```
✅ Validation passed
Database: Test Database
Properties validated: 5
All required properties present
No type mismatches found
```

**Validation Failure:**
```
❌ Validation failed
Errors:
  - Property 'status' is required but missing
  - Property 'priority' type mismatch (expected: select, got: string)
Warnings:
  - Unknown property 'extra_field' will be ignored
```

## Schema Inspection Command

### Command: `inspect-database`

Inspect and display database schema information.

#### Syntax
```bash
notion-markdown inspect-database [options] <database-id>
```

#### Arguments
- `<database-id>` - Notion database ID or URL

#### Options
- `--api-key <key>` - Notion API key
- `--format <format>` - Output format: json, table, yaml
- `--help` - Show help information

#### Output Contract

**Schema Display (Table Format):**
```
Database: Test Database
ID: 26d48583746080d68428d0656175b5b8

Properties:
┌─────────────┬─────────────┬──────────┬─────────────────────┐
│ Name        │ Type        │ Required │ Options             │
├─────────────┼─────────────┼──────────┼─────────────────────┤
│ Name        │ title       │ Yes      │                     │
│ Status      │ select      │ Yes      │ Not Started, In Pr… │
│ Priority    │ select      │ No       │ Low, Medium, High   │
│ Due Date    │ date        │ No       │                     │
│ Tags        │ multi_select│ No       │ urgent, test, docs  │
│ Completed   │ checkbox    │ No       │                     │
└─────────────┴─────────────┴──────────┴─────────────────────┘
```

## Test Generation Command

### Command: `generate-test-data`

Generate test markdown files for database upload testing.

#### Syntax
```bash
notion-markdown generate-test-data [options] <database-id> <output-dir>
```

#### Arguments
- `<database-id>` - Notion database ID to generate test data for
- `<output-dir>` - Directory to create test files

#### Options
- `--api-key <key>` - Notion API key
- `--count <number>` - Number of test files to generate (default: 5)
- `--scenarios <list>` - Test scenarios: valid,missing,invalid,unknown (default: all)
- `--help` - Show help information

#### Output Contract
```
✅ Generated 5 test files in ./test-data/
Files created:
  - valid-page-1.md (valid properties)
  - valid-page-2.md (valid properties)
  - missing-required.md (missing required properties)
  - invalid-types.md (invalid property types)
  - unknown-properties.md (unknown properties)
```

## Error Handling

### Common Error Patterns

**Invalid Database ID:**
```
❌ Error: Invalid database ID format
Expected: UUID or Notion URL
Got: invalid-id
```

**Network Error:**
```
❌ Network error connecting to Notion API
Details: Connection timeout after 30s
Suggestion: Check internet connection and try again
```

**Permission Error:**
```
❌ Permission denied
Details: API key does not have access to database
Suggestion: Check integration permissions in Notion
```

**File Not Found:**
```
❌ File not found: /path/to/file.md
Suggestion: Check file path and permissions
```

### Help Text Contract

Each command must support `--help` and provide:
1. Command description
2. Usage syntax
3. Argument descriptions
4. Option descriptions with defaults
5. Example usage
6. Related commands

### Version Information

Each command must support `--version` and display:
- Package version
- Node.js version compatibility
- Notion API version supported