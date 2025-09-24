# Notion Markdown API Documentation

A comprehensive TypeScript library for uploading markdown files to Notion pages and databases with frontmatter support.

## Table of Contents

- [Installation](#installation)
- [Quick Start](#quick-start)
- [Core Functions](#core-functions)
- [Classes](#classes)
- [Types & Interfaces](#types--interfaces)
- [Database Operations](#database-operations)
- [CLI Usage](#cli-usage)
- [Error Handling](#error-handling)

## Installation

```bash
npm install notion-markdown
```

## Quick Start

### CommonJS
```javascript
const { syncMarkdownToNotion, uploadToDatabase } = require('notion-markdown');
```

### ES Modules
```javascript
import { syncMarkdownToNotion, uploadToDatabase } from 'notion-markdown';
```

### Basic Usage
```javascript
// Set your Notion API key
process.env.NOTION_API_KEY = 'your-notion-api-key';

// Upload markdown to a page
const result = await syncMarkdownToNotion({
  markdownPath: './document.md',
  notionPageId: 'your-page-id',
  notionApiKey: process.env.NOTION_API_KEY,
  overwrite: true
});

console.log('Upload result:', result);
```

## Core Functions

### `syncMarkdownToNotion(options)`

Upload markdown content to a Notion page.

**Parameters:**
- `options: SyncOptionsLegacy`
  - `markdownPath?: string` - Path to markdown file
  - `markdownContent?: string` - Raw markdown content
  - `notionPageId?: string` - Target Notion page ID
  - `notionDatabaseId?: string` - Target Notion database ID
  - `notionApiKey: string` - Notion API key
  - `overwrite?: boolean` - Whether to replace existing content (default: false)
  - `validateBeforeSync?: boolean` - Validate before upload (default: true)
  - `dryRun?: boolean` - Test run without uploading (default: false)

**Returns:** `Promise<SyncResultLegacy>`

**Example:**
```javascript
const result = await syncMarkdownToNotion({
  markdownPath: './README.md',
  notionPageId: 'abc123...',
  notionApiKey: 'secret_...',
  overwrite: true,
  validateBeforeSync: true
});

if (result.success) {
  console.log(`Created ${result.blocksCreated} blocks`);
} else {
  console.error('Upload failed:', result.error);
}
```

### `uploadToDatabase(request)`

Upload markdown with frontmatter to a Notion database.

**Parameters:**
- `request: DatabaseUploadRequest`
  - `filePath: string` - Path to markdown file with frontmatter
  - `databaseId: string` - Target Notion database ID
  - `options?: object`
    - `validateProperties?: boolean` - Validate frontmatter properties
    - `dryRun?: boolean` - Test run without uploading
    - `propertyMappings?: Record<string, string>` - Custom property mappings

**Returns:** `Promise<DatabaseUploadResponse>`

**Example:**
```javascript
// markdown file with frontmatter:
// ---
// title: "My Document"
// status: "Published"
// tags: ["important", "draft"]
// ---
// # Content here...

const result = await uploadToDatabase({
  filePath: './document.md',
  databaseId: 'database-id-here',
  options: {
    validateProperties: true,
    dryRun: false
  }
});

if (result.success) {
  console.log('Page created:', result.result?.pageId);
} else {
  console.error('Upload failed:', result.error?.message);
}
```

### `validateMarkdown(options)`

Validate markdown content and Notion connectivity.

**Parameters:**
- `options: ValidationOptions`
  - `markdownPath?: string` - Path to markdown file
  - `markdownContent?: string` - Raw markdown content
  - `requireTitle?: boolean` - Require title in content
  - `maxFileSize?: number` - Maximum file size in bytes
  - `strictMarkdown?: boolean` - Strict markdown parsing
  - `notionCompatibility?: boolean` - Check Notion compatibility
  - `notionApiKey?: string` - API key for connection test
  - `notionPageId?: string` - Page ID for access test

**Returns:** `Promise<ValidationResultLegacy>`

**Example:**
```javascript
const validation = await validateMarkdown({
  markdownPath: './document.md',
  notionApiKey: process.env.NOTION_API_KEY,
  strictMarkdown: true,
  notionCompatibility: true
});

if (validation.isValid) {
  console.log('Markdown is valid');
} else {
  console.log('Errors:', validation.errors);
  console.log('Warnings:', validation.warnings);
}
```

### `testNotionConnection(apiKey)`

Test connection to Notion API.

**Parameters:**
- `apiKey: string` - Notion API key

**Returns:** `Promise<ConnectionTestResult>`

**Example:**
```javascript
const test = await testNotionConnection('secret_...');

if (test.success) {
  console.log(`Connected in ${test.responseTime}ms`);
} else {
  console.error('Connection failed:', test.message);
}
```

### `getDatabaseSchema(databaseId, apiKey)`

Retrieve database schema information.

**Parameters:**
- `databaseId: string` - Notion database ID
- `apiKey: string` - Notion API key

**Returns:** `Promise<DatabaseSchemaResult>`

**Example:**
```javascript
const schema = await getDatabaseSchema(databaseId, apiKey);

if (schema.success) {
  console.log('Database:', schema.title);
  schema.properties.forEach(prop => {
    console.log(`- ${prop.name}: ${prop.type}`);
  });
}
```

## Classes

### `SyncEngine`

Advanced synchronization engine with progress tracking.

**Constructor:**
```javascript
const engine = new SyncEngine(config);
// or
const engine = SyncEngine.create(apiKey);
```

**Methods:**

#### `sync(request, progressCallback?)`
Perform synchronization with optional progress tracking.

```javascript
const request = {
  markdownPath: './document.md',
  notionPageId: 'page-id',
  options: {
    dryRun: false,
    validateBeforeSync: true
  }
};

const result = await engine.sync(request, (progress) => {
  console.log(`${progress.stage}: ${progress.progress}% - ${progress.message}`);
});
```

#### `validateOnly(request)`
Validate markdown without syncing.

```javascript
const validation = await engine.validateOnly({
  markdownContent: '# Test content'
});

console.log('Valid:', validation.isValid);
console.log('Errors:', validation.errors);
```

### `DatabaseService`

Service for database-specific operations.

**Constructor:**
```javascript
const service = new DatabaseService({
  apiKey: 'secret_...',
  apiVersion: '2022-06-28',
  timeout: 30000
});
```

**Methods:**

#### `uploadToDatabase(request)`
Upload with enhanced database features.

#### `getDatabaseSchema(databaseId)`
Get detailed database schema.

#### `validateFrontmatter(databaseId, yamlContent, filename?)`
Validate frontmatter against schema.

#### `generateTestData(databaseId, scenarios?)`
Generate test markdown files.

## Types & Interfaces

### `SyncOptionsLegacy`
```typescript
interface SyncOptionsLegacy {
  markdownPath?: string;
  markdownContent?: string;
  notionPageId?: string;
  notionDatabaseId?: string;
  notionApiKey: string;
  overwrite?: boolean;
  validateBeforeSync?: boolean;
  dryRun?: boolean;
}
```

### `SyncResultLegacy`
```typescript
interface SyncResultLegacy {
  success: boolean;
  notionPageId?: string;
  blocksCreated: number;
  blocksUpdated: number;
  blocksSkipped: number;
  metadata: {
    syncDuration: number;
    originalFile: string;
  };
  syncedAt: Date;
  error?: string;
}
```

### `DatabaseUploadRequest`
```typescript
interface DatabaseUploadRequest {
  filePath: string;
  databaseId: string;
  options?: {
    validateProperties?: boolean;
    dryRun?: boolean;
    propertyMappings?: Record<string, string>;
  };
}
```

### `DatabaseUploadResponse`
```typescript
interface DatabaseUploadResponse {
  success: boolean;
  result?: {
    pageId?: string;
    databaseId: string;
    uploadedProperties?: Array<string>;
    title: string;
    url?: string;
    duration: number;
    dryRun?: boolean;
  };
  error?: {
    code: string;
    message: string;
    context?: Record<string, any>;
  };
}
```

## Database Operations

### Frontmatter Property Mapping

The library automatically maps YAML frontmatter to Notion database properties:

```yaml
---
title: "Document Title"           # → title property
status: "In Progress"            # → select property
priority: "High"                 # → select property
due_date: "2025-12-31"          # → date property
tags: ["urgent", "important"]   # → multi_select property
completed: false                # → checkbox property
score: 85                       # → number property
url: "https://example.com"      # → url property
email: "test@example.com"       # → email property
---

# Document Content

This content will be added as blocks to the database page.
```

### Property Type Support

| Frontmatter Type | Notion Property | Example |
|------------------|-----------------|---------|
| `string` | `title`, `rich_text`, `url`, `email` | `"Text value"` |
| `number` | `number` | `42` |
| `boolean` | `checkbox` | `true` |
| `Date/ISO string` | `date` | `"2025-12-31"` |
| `string[]` | `multi_select` | `["tag1", "tag2"]` |
| `string` (options) | `select` | `"Option Name"` |

### Custom Property Mappings

```javascript
const result = await uploadToDatabase({
  filePath: './document.md',
  databaseId: 'database-id',
  options: {
    propertyMappings: {
      'custom_field': 'Database Property Name',
      'author': 'Created By'
    }
  }
});
```

## CLI Usage

Install globally to use the CLI:

```bash
npm install -g notion-markdown
```

### Available Commands

```bash
# Upload to page
notion-markdown sync ./document.md --page-id abc123

# Upload to database
notion-markdown upload-to-database ./document.md --database-id xyz789

# Validate markdown
notion-markdown validate ./document.md

# Inspect database schema
notion-markdown inspect-database --database-id xyz789

# Generate test data
notion-markdown generate-test-data --database-id xyz789
```

### Environment Variables

Set your Notion API key:

```bash
export NOTION_API_KEY="secret_your_api_key_here"
```

## Error Handling

### Common Error Codes

- `INVALID_REQUEST` - Missing required parameters
- `UNAUTHORIZED` - Invalid or missing API key
- `FILE_NOT_FOUND` - Markdown file not found
- `MISSING_FRONTMATTER` - Database upload requires frontmatter
- `DATABASE_NOT_FOUND` - Database ID invalid or inaccessible
- `PROPERTY_VALIDATION_FAILED` - Frontmatter validation errors
- `UPLOAD_FAILED` - Generic upload failure

### Error Response Format

```typescript
interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    context?: Record<string, any>;
  };
}
```

### Handling Errors

```javascript
try {
  const result = await uploadToDatabase(request);

  if (!result.success) {
    switch (result.error?.code) {
      case 'MISSING_FRONTMATTER':
        console.log('Add YAML frontmatter to your markdown file');
        break;
      case 'PROPERTY_VALIDATION_FAILED':
        console.log('Check your frontmatter properties');
        break;
      default:
        console.log('Upload failed:', result.error?.message);
    }
  }
} catch (error) {
  console.error('Unexpected error:', error.message);
}
```

## Advanced Configuration

### Custom Sync Engine

```javascript
import { APIConfig, SyncEngine } from 'notion-markdown';

const config = new APIConfig();
config.setNotionApiKey(apiKey);
config.setSyncConfig({
  overwriteExisting: true,
  validateBeforeSync: true,
  batchSize: 10,
  createBackup: false
});

const engine = new SyncEngine(config);
```

### Progress Tracking

```javascript
const result = await engine.sync(request, (progress) => {
  console.log(`Stage: ${progress.stage}`);
  console.log(`Progress: ${progress.progress}%`);
  console.log(`Message: ${progress.message}`);

  // Stages: validating, parsing, converting, uploading, verifying, completed
});
```

### Validation Options

```javascript
const validation = await engine.validateOnly({
  markdownContent: content
});

if (!validation.isValid) {
  console.log('Markdown issues:');
  validation.errors.forEach(error => {
    console.log(`- ${error}`);
  });
}
```

## Examples

See the `/examples` directory for more usage examples:

- `examples/usage.cjs` - CommonJS examples
- `examples/usage.mjs` - ES module examples

---

For more information, visit the [GitHub repository](https://github.com/your-username/notion-markdown).