# Notion Markdown

Simple CLI tool to upload markdown files to Notion pages with **real API integration**.

## Features

- ✅ **Real Notion API Integration**: Direct integration with Notion API, no mock data
- ✅ **Markdown Parsing**: Support for headers, lists, code blocks, and other markdown elements
- ✅ **Command Line Interface**: Easy-to-use CLI commands
- ✅ **File Validation**: Pre-upload file and API validation
- ✅ **Dry Run Mode**: Preview changes before uploading
- ✅ **TypeScript Support**: Complete type safety and intellisense
- ✅ **Programmatic API**: Use as a library in your own projects

## Installation

```bash
npm install
npm run build
```

## Quick Start

1. **Get your Notion API key**:
   - Go to [Notion Developers](https://www.notion.so/my-integrations)
   - Create a new integration and copy the API key

2. **Set up environment**:
   ```bash
   export NOTION_API_KEY=secret_your_integration_token_here
   ```

3. **Connect to a Notion page**:
   - In your Notion page, click "Share" → "Add connection" → Select your integration

4. **Upload a markdown file**:
   ```bash
   npm run start sync -f your-document.md -p your-page-id
   ```

## CLI Usage

### Basic Commands

```bash
# Test API connection
npm run start test -k your_api_key

# Validate a markdown file
npm run start validate -f document.md

# Preview upload (dry run)
npm run start sync -f document.md -p page_id --dry-run

# Upload to Notion
npm run start sync -f document.md -p page_id
```

### Environment Configuration

Create a `.env` file in your project root:

```env
NOTION_API_KEY=secret_your_integration_token_here
NOTION_DEFAULT_PAGE_ID=your-default-page-id
```

### Command Reference

| Command | Description | Required Options |
|---------|-------------|------------------|
| `test` | Test Notion API connection | `-k` or `NOTION_API_KEY` |
| `validate` | Validate markdown file | `-f` (file path) |
| `sync` | Upload to Notion | `-f` (file), `-p` (page ID) |

**Common Options:**
- `-f, --file`: Markdown file path
- `-p, --page-id`: Target Notion page ID  
- `-k, --api-key`: Notion API key (or use env var)
- `--dry-run`: Preview without uploading
- `--verbose`: Detailed output
- `--help`: Show help information

## Programmatic API

Use notion-markdown as a library in your Node.js projects:

```javascript
import { syncMarkdownToNotion, validateMarkdown, testNotionConnection } from 'notion-markdown';

// Test API connection
const connectionResult = await testNotionConnection(apiKey);
console.log(connectionResult.success ? '✅ Connected' : '❌ Failed');

// Validate a file
const validation = await validateMarkdown({
  markdownPath: 'document.md',
  notionCompatibility: true,
  notionApiKey: apiKey
});

// Upload markdown to Notion
const result = await syncMarkdownToNotion({
  markdownPath: 'document.md',
  notionPageId: 'your-page-id',
  notionApiKey: apiKey,
  overwrite: true
});

if (result.success) {
  console.log(`✅ Uploaded ${result.blocksCreated} blocks`);
}
```

## Testing

Run the test suite to verify functionality:

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Type checking
npm run typecheck
```

### Manual Testing

Test with real Notion API:

```bash
# Test API connection
NOTION_API_KEY=your_api_key npm run start test

# Test file validation
npm run start validate -f your-test-file.md

# Test upload (dry run first)
npm run start sync -f your-test-file.md -p your-page-id --dry-run
```

## Supported Markdown Features

### ✅ Fully Supported
- **Headers**: `# ## ###` (H1, H2, H3)
- **Text formatting**: **bold**, *italic*, `inline code`
- **Lists**: Unordered (`-`, `*`) and ordered (`1.`, `2.`)
- **Links**: `[text](url)`
- **Code blocks**: ```language with syntax highlighting
- **Blockquotes**: `> quoted text`
- **Horizontal rules**: `---`
- **Paragraphs**: Regular text blocks

### ⚠️ Partially Supported  
- **Tables**: Converted to simple text format
- **Images**: Converted to links (Notion API limitation)
- **Strikethrough**: Converted to regular text

### ❌ Not Supported
- **Math equations**: `$$` blocks
- **Footnotes**
- **Definition lists**
- **Custom HTML elements**

## Project Structure

```
lib/notion-markdown/
├── index.ts              # Main API exports
├── cli/index.ts          # Command line interface
├── models/              # TypeScript type definitions
│   ├── api-config.ts    # Configuration types
│   ├── markdown-file.ts # Markdown file model
│   ├── notion-page.ts   # Notion page model
│   └── notion-block.ts  # Notion block types
├── services/            # Core business logic
│   ├── file-reader.ts   # File system operations
│   ├── markdown-parser.ts # Markdown parsing
│   ├── notion-client.ts # Notion API client
│   └── block-converter.ts # Markdown to Notion blocks
├── sync/                # Synchronization logic
│   ├── sync-engine.ts   # Main sync orchestrator
│   └── validator.ts     # Pre-sync validation
├── config/              # Configuration management
│   └── config-loader.ts # Environment config loading
└── utils/               # Utility functions
    ├── logger.ts        # Structured logging
    └── error-handler.ts # Error handling
```

## API Reference

### Core Functions

#### `syncMarkdownToNotion(options)`

Upload markdown content to a Notion page using the real Notion API.

**Parameters:**
- `options.markdownPath` (string, optional): Path to markdown file
- `options.markdownContent` (string, optional): Inline markdown content
- `options.notionPageId` (string, required): Target Notion page ID
- `options.notionApiKey` (string, required): Notion API key
- `options.overwrite` (boolean, default: true): Overwrite existing page content
- `options.dryRun` (boolean, default: false): Preview mode without uploading
- `options.validateBeforeSync` (boolean, default: true): Validate before upload

**Returns:** `Promise<SyncResult>`

```typescript
interface SyncResult {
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

#### `validateMarkdown(options)`

Validate markdown content and check Notion API connectivity.

**Parameters:**
- `options.markdownPath` (string, optional): Path to markdown file
- `options.markdownContent` (string, optional): Inline markdown content
- `options.notionApiKey` (string, optional): API key for Notion validation
- `options.strictMarkdown` (boolean, default: false): Enable strict parsing
- `options.notionCompatibility` (boolean, default: false): Check Notion compatibility

**Returns:** `Promise<ValidationResult>`

#### `testNotionConnection(apiKey)`

Test connectivity to the Notion API.

**Parameters:**
- `apiKey` (string, required): Notion API key to test

**Returns:** `Promise<ConnectionTestResult>`

### Advanced Usage

```javascript
import { createSyncEngine, createValidator, createConfig } from 'notion-markdown';

// Create configured instances
const config = createConfig();
const syncEngine = createSyncEngine('your-api-key');
const validator = createValidator('your-api-key');

// Advanced sync with custom configuration
const result = await syncEngine.sync({
  markdownPath: 'document.md',
  notionPageId: 'page-id',
  config,
  options: {
    overwriteExisting: false,
    validateBeforeSync: true,
    dryRun: false
  }
});
```

## Configuration

### Environment Variables

The following environment variables can be used to configure the tool:

```env
# Required
NOTION_API_KEY=secret_your_integration_token_here

# Optional defaults
NOTION_DEFAULT_PAGE_ID=your-default-page-id
NOTION_LOG_LEVEL=info
NOTION_VERBOSE=false
NOTION_DEBUG=false
```

### Configuration Files

You can also use a `.env` file in your project root for configuration:

```env
# .env file
NOTION_API_KEY=secret_your_integration_token_here
NOTION_DEFAULT_PAGE_ID=abc123def456ghi789
```

### Programmatic Configuration

```typescript
import { createConfig, createSyncEngine } from 'notion-markdown';

// Load configuration from environment
const config = createConfig();

// Or create with explicit values
const syncEngine = createSyncEngine('your-api-key');

// Custom configuration for advanced usage
import { APIConfig, SyncEngine } from 'notion-markdown';

const customConfig = APIConfig.fromEnvironment();
customConfig.setNotionApiKey('your-api-key');

const engine = new SyncEngine(customConfig);
```

## Error Handling

The library provides clear error messages and helpful suggestions:

```bash
❌ Sync failed: Invalid page ID format

💡 Suggestions:
  1. Verify the page ID is correct (32 characters, no dashes)
  2. Ensure the integration has access to the page
  3. Check that the page exists and is accessible

🔍 Details:
  File: document.md
  Page ID: invalid-id
  Code: INVALID_PAGE_ID
```

Common error scenarios:
- **Invalid API Key**: Check your integration token
- **Page Access**: Ensure integration is connected to the page
- **File Not Found**: Verify the markdown file path
- **Parse Errors**: Check markdown syntax and formatting

## Development

### Getting Started

```bash
# Clone and install dependencies
git clone <repository-url>
cd notion-markdown
npm install

# Build the project
npm run build

# Run in development mode
npm run dev
```

### Testing

```bash
# Run all tests
npm test

# Run tests in watch mode for development
npm run test:watch

# Type checking only
npm run typecheck
```

### Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Make your changes and add tests
4. Run tests and type checking: `npm test && npm run typecheck`
5. Commit your changes: `git commit -am 'Add my feature'`
6. Push to the branch: `git push origin feature/my-feature`
7. Create a Pull Request

## Examples

### 📤 Upload Demos

#### Basic File Upload

```bash
# Upload a README file to a Notion page
npm run start sync -f README.md -p your-page-id
```

#### Database Upload with Frontmatter

```bash
# Create a markdown file with frontmatter
cat > example.md << 'EOF'
---
title: "Project Status Report"
status: "In Progress"
priority: "High"
due_date: "2025-12-31"
tags: ["urgent", "project"]
completed: false
---

# Project Status Report

## Overview
This project is progressing well with the following updates:

- ✅ Phase 1 completed
- 🔄 Phase 2 in progress
- 📅 Phase 3 scheduled

## Next Steps
1. Complete testing phase
2. Deploy to staging
3. User acceptance testing
EOF

# Upload to database with property mapping
npm run start upload-to-database -f example.md -d database-id
```

### 📥 Download & Sync Demos

#### Round-trip Upload/Download

```javascript
import {
  syncMarkdownToNotion,
  DatabaseService,
  PropertyTypeMapper
} from 'notion-markdown';

// Upload to database demo
async function uploadToDatabase() {
  const databaseService = new DatabaseService({
    apiKey: process.env.NOTION_API_KEY
  });

  // Create markdown with Korean properties
  const markdownContent = `---
이름: "한국어 프로젝트"
상태: "진행중"
우선순위: "높음"
완료여부: false
---

# 한국어 프로젝트 문서

이것은 한국어 속성을 가진 프로젝트 문서입니다.

## 주요 기능
- 다국어 속성 지원
- 자동 타입 매핑
- 검증 및 오류 처리
`;

  const result = await databaseService.uploadMarkdownToDatabase({
    databaseId: 'your-database-id',
    markdownContent,
    filename: 'korean-project.md'
  });

  console.log('📤 Upload Result:', {
    success: result.success,
    pageId: result.page?.id,
    properties: result.page?.properties
  });
}

// Download and validate demo
async function downloadAndValidate() {
  const databaseService = new DatabaseService({
    apiKey: process.env.NOTION_API_KEY
  });

  // Get database schema
  const schemaResult = await databaseService.getDatabaseSchema('database-id');

  if (schemaResult.success) {
    console.log('📥 Database Schema:', {
      title: schemaResult.data.title,
      properties: schemaResult.data.getProperties().map(p => ({
        name: p.name,
        type: p.type
      }))
    });
  }

  // Validate frontmatter against schema
  const frontmatter = {
    '이름': '테스트 프로젝트',
    '상태': '완료',
    '우선순위': '중간'
  };

  const mappings = PropertyTypeMapper.mapPropertiesFromFrontmatter(
    frontmatter,
    schemaResult.data
  );

  console.log('🔍 Property Mappings:', mappings);
}

// Run demos
uploadToDatabase().then(() => downloadAndValidate());
```

### Batch Processing

```javascript
import { syncMarkdownToNotion, DatabaseService } from 'notion-markdown';

// Batch upload multiple files
async function batchUpload() {
  const files = [
    { path: 'docs/api.md', pageId: 'api-page-id' },
    { path: 'docs/guide.md', pageId: 'guide-page-id' },
    { path: 'docs/faq.md', pageId: 'faq-page-id' }
  ];

  const results = await Promise.all(
    files.map(async ({ path, pageId }) => {
      try {
        const result = await syncMarkdownToNotion({
          markdownPath: path,
          notionPageId: pageId,
          notionApiKey: process.env.NOTION_API_KEY
        });
        return { path, success: true, blocks: result.blocksCreated };
      } catch (error) {
        return { path, success: false, error: error.message };
      }
    })
  );

  const successful = results.filter(r => r.success);
  console.log(`📤 Uploaded ${successful.length}/${results.length} files`);

  results.forEach(result => {
    if (result.success) {
      console.log(`  ✅ ${result.path} - ${result.blocks} blocks`);
    } else {
      console.log(`  ❌ ${result.path} - ${result.error}`);
    }
  });
}

// Batch database upload with different property mappings
async function batchDatabaseUpload() {
  const databaseService = new DatabaseService({
    apiKey: process.env.NOTION_API_KEY
  });

  const documents = [
    {
      content: `---
title: "API Documentation"
category: "Development"
priority: "High"
---
# API Documentation
...`,
      filename: 'api-docs.md'
    },
    {
      content: `---
title: "User Guide"
category: "Documentation"
priority: "Medium"
---
# User Guide
...`,
      filename: 'user-guide.md'
    }
  ];

  for (const doc of documents) {
    const result = await databaseService.uploadMarkdownToDatabase({
      databaseId: 'your-database-id',
      markdownContent: doc.content,
      filename: doc.filename
    });

    console.log(`📄 ${doc.filename}:`, {
      success: result.success,
      pageId: result.page?.id,
      errors: result.validationErrors.getAllErrors()
    });
  }
}

batchUpload().then(() => batchDatabaseUpload());
```

### Custom Validation

```javascript
import { validateMarkdown, DatabaseService, PropertyTypeMapper } from 'notion-markdown';

// Validate file before upload
async function validateBeforeUpload() {
  const result = await validateMarkdown({
    markdownPath: 'document.md',
    strictMarkdown: true,
    notionCompatibility: true,
    notionApiKey: process.env.NOTION_API_KEY
  });

  if (!result.isValid) {
    console.error('❌ Validation errors:', result.errors);
    return false;
  }

  console.log('✅ Markdown validation passed');
  return true;
}

// Validate database properties
async function validateDatabaseProperties() {
  const databaseService = new DatabaseService({
    apiKey: process.env.NOTION_API_KEY
  });

  // Get schema
  const schemaResult = await databaseService.getDatabaseSchema('database-id');
  if (!schemaResult.success) {
    console.error('❌ Schema fetch failed:', schemaResult.error);
    return;
  }

  // Test property mappings
  const testFrontmatter = {
    'title': 'Test Document',
    'status': 'Draft',
    'priority': 'Low',
    'due_date': '2025-06-01',
    'tags': ['test', 'validation'],
    'completed': false
  };

  const mappings = PropertyTypeMapper.mapPropertiesFromFrontmatter(
    testFrontmatter,
    schemaResult.data
  );

  console.log('🔍 Property Validation Results:');
  Object.entries(mappings).forEach(([key, result]) => {
    if (result.success) {
      console.log(`  ✅ ${key}: ${result.propertyValue?.getValue()}`);
    } else {
      console.log(`  ❌ ${key}: ${result.error}`);
    }

    if (result.warnings?.length) {
      result.warnings.forEach(warning => {
        console.log(`  ⚠️  ${key}: ${warning}`);
      });
    }
  });
}

// Run validation demos
validateBeforeUpload()
  .then(valid => valid && validateDatabaseProperties());
```

### Real-time Monitoring Demo

```javascript
import { DatabaseService } from 'notion-markdown';

// Monitor upload progress
async function monitorUpload() {
  const databaseService = new DatabaseService({
    apiKey: process.env.NOTION_API_KEY,
    enableLogging: true
  });

  const markdownContent = `---
title: "Live Upload Demo"
status: "Processing"
created_at: "${new Date().toISOString()}"
---

# Live Upload Demonstration

This document demonstrates real-time upload monitoring.

## Progress
- [x] Document created
- [x] Properties validated
- [ ] Upload in progress
- [ ] Upload completed
`;

  console.log('🚀 Starting monitored upload...');

  try {
    const result = await databaseService.uploadMarkdownToDatabase({
      databaseId: 'your-database-id',
      markdownContent,
      filename: 'live-demo.md',
      validateOnly: false
    });

    if (result.success) {
      console.log('✅ Upload completed successfully!');
      console.log(`📄 Page ID: ${result.page?.id}`);
      console.log(`🔗 Page URL: https://notion.so/${result.page?.id?.replace(/-/g, '')}`);
    } else {
      console.error('❌ Upload failed:', result.validationErrors.getAllErrors());
    }
  } catch (error) {
    console.error('💥 Upload error:', error.message);
  }
}

monitorUpload();
```

## Troubleshooting

### Common Issues

**"Invalid API key"**
- Verify your integration token from [Notion Developers](https://www.notion.so/my-integrations)
- Check that NOTION_API_KEY environment variable is set correctly
- Ensure the token starts with `secret_`

**"Page not found" or "Access denied"**
- Make sure the integration is connected to the target page
- In Notion, go to page → Share → Add connection → Select your integration
- Verify the page ID is correct (32 character string)

**"File not found"**
- Check the file path is correct and accessible
- Ensure the file has `.md` extension
- Verify file permissions allow reading

**"Markdown parsing errors"**
- Check markdown syntax is valid
- Use `npm run start validate -f your-file.md` to identify issues
- Ensure proper heading structure (start with #)

## License

MIT License - see [LICENSE](LICENSE) for details.

## Support

- 🐛 **Issues**: Report bugs and request features
- 💬 **Questions**: Ask questions about usage and integration
- 📖 **Documentation**: This README covers all core functionality

---

**notion-markdown** - Simple, reliable markdown-to-Notion synchronization