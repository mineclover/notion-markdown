# Bundled API Documentation

## 📦 Overview

The Notion Markdown bundled API provides a complete TypeScript/JavaScript library for uploading and downloading content to/from Notion. This documentation covers all available functions, their usage, and implementation examples.

## 🚀 Installation & Setup

### Installation

```bash
npm install @context-action/notion-markdown
```

### Environment Configuration

```bash
# Set your Notion API key
export NOTION_API_KEY="secret_your_notion_api_key_here"

# Optional: Additional configuration
export NOTION_TIMEOUT=30000
export BATCH_SIZE=10
export DRY_RUN=false
```

## 📋 API Reference

### Core Upload Functions

#### `sync(request)`

Core synchronization function for uploading markdown content to Notion pages.

```typescript
interface SyncRequest {
  markdownContent: string;
  notionPageId: string;
  overwrite?: boolean;
  validateBeforeSync?: boolean;
}

interface SyncResponse {
  success: boolean;
  error?: {
    code: string;
    message: string;
  };
}
```

**Example:**
```javascript
const { sync } = require('@context-action/notion-markdown');

const result = await sync({
  markdownContent: '# Hello World\n\nThis is a test.',
  notionPageId: 'your-page-id-here',
  overwrite: true
});

if (result.success) {
  console.log('✅ Upload successful');
} else {
  console.error('❌ Upload failed:', result.error.message);
}
```

#### `syncMarkdownToNotion(options)`

Upload markdown files or content to Notion pages with advanced options.

```typescript
interface SyncMarkdownOptions {
  markdownPath?: string;        // File path to markdown file
  markdownContent?: string;     // Direct markdown content
  notionPageId: string;        // Target Notion page ID
  overwrite?: boolean;         // Replace existing content
  validateBeforeSync?: boolean; // Validate before upload
}

interface SyncMarkdownResponse {
  success: boolean;
  blocksCreated?: number;
  blocksUpdated?: number;
  blocksSkipped?: number;
  metadata?: object;
  syncedAt?: string;
  error?: {
    code: string;
    message: string;
  };
}
```

**Example:**
```javascript
const { syncMarkdownToNotion } = require('@context-action/notion-markdown');

// Upload from file
const fileResult = await syncMarkdownToNotion({
  markdownPath: './document.md',
  notionPageId: 'your-page-id',
  overwrite: true,
  validateBeforeSync: true
});

// Upload from content
const contentResult = await syncMarkdownToNotion({
  markdownContent: '# Direct Content\n\nDirect upload example.',
  notionPageId: 'your-page-id',
  overwrite: true
});

console.log(`✅ Created ${fileResult.blocksCreated} blocks`);
```

#### `uploadToDatabase(request)`

Upload markdown files with YAML frontmatter to Notion databases.

```typescript
interface DatabaseUploadRequest {
  filePath: string;           // Path to markdown file with frontmatter
  databaseId: string;         // Target Notion database ID
  options?: {
    validateProperties?: boolean;    // Validate frontmatter properties
    dryRun?: boolean;               // Test without uploading
    propertyMappings?: object;      // Custom property mappings
  };
}

interface DatabaseUploadResponse {
  success: boolean;
  pageId?: string;           // Created page ID (if successful)
  propertiesSet?: string[];  // List of properties that were set
  error?: {
    code: string;
    message: string;
    context?: object;        // Additional error context
  };
}
```

**Example:**
```javascript
const { uploadToDatabase } = require('@context-action/notion-markdown');

// Create markdown file with frontmatter
const markdownWithFrontmatter = `---
title: "Project Update"
status: "In Progress"
priority: "High"
due_date: "2025-12-31"
tags: ["project", "urgent"]
completed: false
score: 95
---

# Project Content

Your markdown content here...
`;

const result = await uploadToDatabase({
  filePath: './project-update.md',
  databaseId: 'your-database-id',
  options: {
    validateProperties: true,
    dryRun: false
  }
});

if (result.success) {
  console.log(`✅ Created page: ${result.pageId}`);
} else {
  console.error('❌ Upload failed:', result.error.message);
}
```

### Download & Read Functions

#### `NotionClientService`

Core service for reading content from Notion.

```typescript
class NotionClientService {
  constructor(options: {
    apiKey: string;
    timeout?: number;
    retryAttempts?: number;
    retryDelay?: number;
    enableLogging?: boolean;
  });

  static fromEnvironment(envAdapter: EnvironmentAdapter): NotionClientService;

  // Page operations
  async getPage(pageId: string): Promise<NotionResponse<NotionPage>>;
  async getPageBlocks(pageId: string): Promise<NotionResponse<NotionBlock[]>>;
  async searchPages(request?: PageSearchRequest): Promise<NotionResponse<NotionPage[]>>;

  // Database operations
  async getDatabase(databaseId: string): Promise<NotionResponse<NotionDatabase>>;
  async queryDatabase(databaseId: string, query?: any): Promise<NotionResponse<NotionPage[]>>;

  // Connection testing
  async testConnection(): Promise<NotionResponse<any>>;
}
```

**Example:**
```javascript
const { NotionClientService, EnvironmentAdapter } = require('@context-action/notion-markdown');

// Create client from environment
const envAdapter = EnvironmentAdapter.createForTesting({
  NOTION_API_KEY: 'your-api-key'
});
const client = NotionClientService.fromEnvironment(envAdapter);

// Get page content
const pageResult = await client.getPage('your-page-id');
if (pageResult.success) {
  console.log('Page title:', pageResult.data.title);
}

// Get page blocks
const blocksResult = await client.getPageBlocks('your-page-id');
if (blocksResult.success) {
  console.log('Block count:', blocksResult.data.length);
}

// Search pages
const searchResult = await client.searchPages({
  query: 'project update'
});
if (searchResult.success) {
  console.log('Found pages:', searchResult.data.length);
}
```

#### `getDatabaseSchema(databaseId, apiKey?)`

Inspect database schema and properties.

```typescript
interface DatabaseSchemaResponse {
  success: boolean;
  databaseId?: string;
  title?: string;
  properties?: Array<{
    name: string;
    type: string;
    config?: object;
  }>;
  error?: {
    code: string;
    message: string;
  };
}
```

**Example:**
```javascript
const { getDatabaseSchema } = require('@context-action/notion-markdown');

const schema = await getDatabaseSchema('your-database-id');

if (schema.success) {
  console.log(`📊 Database: ${schema.title}`);
  schema.properties.forEach(prop => {
    console.log(`  📋 ${prop.name}: ${prop.type}`);
  });
}
```

### Environment Configuration

#### `EnvironmentAdapter`

Centralized environment variable management with type safety.

```typescript
class EnvironmentAdapter {
  constructor(envSource?: Record<string, string | undefined>);

  // Core access methods
  get(key: string): string | undefined;
  get(key: string, defaultValue: string): string;
  getRequired(key: string): string;

  // Type-safe getters
  getString(key: string, defaultValue?: string): string | undefined;
  getNumber(key: string, defaultValue?: number): number | undefined;
  getBoolean(key: string, defaultValue?: boolean): boolean | undefined;
  getStringArray(key: string, defaultValue?: string[]): string[] | undefined;

  // Validation
  has(key: string): boolean;
  validate(keys: string[]): { valid: boolean; missing: string[] };

  // Configuration sections
  getNotionConfig(): NotionEnvironmentConfig;
  getMarkdownConfig(): MarkdownEnvironmentConfig;
  getSyncConfig(): SyncEnvironmentConfig;

  // Factory methods
  static create(envSource?: Record<string, string>): EnvironmentAdapter;
  static createForTesting(testEnv: Record<string, string>): EnvironmentAdapter;
}
```

**Example:**
```javascript
const { EnvironmentAdapter, defaultEnvironmentAdapter } = require('@context-action/notion-markdown');

// Use default adapter (reads from process.env)
const apiKey = defaultEnvironmentAdapter.getRequired('NOTION_API_KEY');
const timeout = defaultEnvironmentAdapter.getNumber('NOTION_TIMEOUT', 30000);

// Create custom adapter
const customAdapter = EnvironmentAdapter.createForTesting({
  NOTION_API_KEY: 'test_key',
  NOTION_TIMEOUT: '5000',
  DRY_RUN: 'true'
});

// Get configuration sections
const notionConfig = customAdapter.getNotionConfig();
const syncConfig = customAdapter.getSyncConfig();

console.log('API Key:', notionConfig.apiKey);
console.log('Timeout:', notionConfig.timeout);
console.log('Dry Run:', syncConfig.dryRun);
```

### Utility Functions

#### `testNotionConnection(apiKey?)`

Test connectivity to Notion API.

```javascript
const { testNotionConnection } = require('@context-action/notion-markdown');

const connectionResult = await testNotionConnection();

if (connectionResult.success) {
  console.log('✅ Connection successful');
  console.log('Response time:', connectionResult.responseTime, 'ms');
} else {
  console.error('❌ Connection failed:', connectionResult.message);
}
```

## 🛠️ Advanced Usage

### Error Handling

All API functions return structured error responses:

```javascript
const result = await syncMarkdownToNotion(options);

if (!result.success) {
  const { code, message, context } = result.error;

  switch (code) {
    case 'FILE_NOT_FOUND':
      console.log('📁 Check your file path');
      break;
    case 'UNAUTHORIZED':
      console.log('🔑 Check your API key');
      break;
    case 'PAGE_NOT_FOUND':
      console.log('📄 Check your page ID and permissions');
      break;
    case 'DATABASE_NOT_FOUND':
      console.log('🗃️ Check your database ID and permissions');
      break;
    default:
      console.log(`❌ ${message}`);
  }
}
```

### Progress Tracking

For large uploads, you can track progress:

```javascript
const { SyncEngine } = require('@context-action/notion-markdown');

const engine = SyncEngine.create(apiKey);

const result = await engine.sync(request, (progress) => {
  console.log(`${progress.stage}: ${progress.progress}% - ${progress.message}`);
});
```

### Custom Property Mappings

For database uploads, customize property mappings:

```javascript
const result = await uploadToDatabase({
  filePath: './content.md',
  databaseId: 'database-id',
  options: {
    propertyMappings: {
      'custom_field': 'Database Property Name',
      'author': 'Created By',
      'date': 'Due Date'
    }
  }
});
```

### Batch Operations

For multiple files, use batch processing:

```javascript
const files = ['doc1.md', 'doc2.md', 'doc3.md'];
const results = [];

for (const file of files) {
  const result = await uploadToDatabase({
    filePath: file,
    databaseId: 'database-id',
    options: { validateProperties: true }
  });
  results.push(result);
}

console.log(`✅ Processed ${results.filter(r => r.success).length}/${files.length} files`);
```

## 📋 Complete Example

Here's a complete example demonstrating upload and download operations:

```javascript
const {
  syncMarkdownToNotion,
  uploadToDatabase,
  NotionClientService,
  EnvironmentAdapter,
  getDatabaseSchema
} = require('@context-action/notion-markdown');

async function completeExample() {
  // 1. Setup environment
  const envAdapter = EnvironmentAdapter.createForTesting({
    NOTION_API_KEY: process.env.NOTION_API_KEY,
    NOTION_TIMEOUT: '10000'
  });

  try {
    // 2. Upload to page
    console.log('📄 Uploading to page...');
    const pageResult = await syncMarkdownToNotion({
      markdownContent: '# Example Upload\n\nThis is an example.',
      notionPageId: 'your-page-id',
      overwrite: true
    });

    if (pageResult.success) {
      console.log(`✅ Page upload: ${pageResult.blocksCreated} blocks created`);
    }

    // 3. Upload to database
    console.log('🗃️ Uploading to database...');
    const dbResult = await uploadToDatabase({
      filePath: './example-with-frontmatter.md',
      databaseId: 'your-database-id',
      options: { validateProperties: true }
    });

    if (dbResult.success) {
      console.log(`✅ Database upload: Page ${dbResult.pageId} created`);
    }

    // 4. Download content
    console.log('📥 Downloading content...');
    const client = NotionClientService.fromEnvironment(envAdapter);

    const downloadedPage = await client.getPage('your-page-id');
    const downloadedBlocks = await client.getPageBlocks('your-page-id');

    if (downloadedPage.success && downloadedBlocks.success) {
      console.log(`✅ Downloaded: ${downloadedPage.data.title}`);
      console.log(`📋 Blocks: ${downloadedBlocks.data.length} blocks`);
    }

    // 5. Inspect database schema
    console.log('🔍 Inspecting database schema...');
    const schema = await getDatabaseSchema('your-database-id');

    if (schema.success) {
      console.log(`📊 Database: ${schema.title}`);
      schema.properties.forEach(prop => {
        console.log(`  📋 ${prop.name}: ${prop.type}`);
      });
    }

  } catch (error) {
    console.error('💥 Unexpected error:', error.message);
  }
}

completeExample();
```

## 🔧 Configuration Reference

### Environment Variables

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `NOTION_API_KEY` | string | - | **Required** Notion API key |
| `NOTION_API_VERSION` | string | `2022-06-28` | Notion API version |
| `NOTION_TIMEOUT` | number | `30000` | Request timeout (ms) |
| `NOTION_RETRY_ATTEMPTS` | number | `3` | Retry attempts |
| `NOTION_RETRY_DELAY` | number | `1000` | Retry delay (ms) |
| `DRY_RUN` | boolean | `false` | Test mode without uploading |
| `BATCH_SIZE` | number | - | Batch size for operations |
| `SYNC_OVERWRITE` | boolean | `false` | Overwrite existing content |

### Frontmatter Property Types

| Frontmatter Type | Notion Property Types | Example |
|------------------|----------------------|---------|
| `string` | `title`, `rich_text`, `url`, `email` | `"Text value"` |
| `number` | `number` | `42` |
| `boolean` | `checkbox` | `true` |
| `Date/ISO string` | `date` | `"2025-12-31"` |
| `string[]` | `multi_select` | `["tag1", "tag2"]` |
| `string` (predefined) | `select` | `"In Progress"` |

## 🚀 Performance & Best Practices

### Bundle Sizes
- **CommonJS**: ~496KB (unminified)
- **ES Module**: ~207KB (minified)
- **TypeScript Definitions**: ~103KB

### Best Practices

1. **Use Environment Adapter**: Always use the environment adapter instead of direct `process.env` access
2. **Handle Errors Gracefully**: Check `success` field and handle specific error codes
3. **Validate Before Upload**: Use validation options to catch issues early
4. **Use Dry Run**: Test with `dryRun: true` before actual uploads
5. **Batch Operations**: For multiple files, implement proper batch processing with rate limiting
6. **Connection Testing**: Use `testNotionConnection()` to verify API connectivity

### Performance Tips

```javascript
// ✅ Good - Reuse client instances
const client = NotionClientService.fromEnvironment(envAdapter);
const page1 = await client.getPage('page1');
const page2 = await client.getPage('page2');

// ❌ Bad - Creating new clients each time
const page1 = await new NotionClientService(options).getPage('page1');
const page2 = await new NotionClientService(options).getPage('page2');
```

---

*This documentation covers the complete bundled API. For additional examples and advanced usage, see the [examples directory](../examples/) and [API test files](../tests/api/).*