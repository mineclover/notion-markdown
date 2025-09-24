# Notion Markdown Library

[![npm version](https://badge.fury.io/js/notion-markdown.svg)](https://badge.fury.io/js/notion-markdown)
[![TypeScript](https://img.shields.io/badge/%3C%2F%3E-TypeScript-%230074c1.svg)](http://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A powerful TypeScript library for uploading markdown files to Notion pages and databases with frontmatter support. Built with clean architecture for reliability, extensibility, and type safety.

## ✨ Features

- 📝 **Markdown to Notion**: Upload markdown files to Notion pages and databases
- 🏷️ **Frontmatter Support**: Automatic YAML frontmatter property mapping for databases
- 🔒 **Type-Safe**: Full TypeScript support with comprehensive type definitions
- 🛡️ **Robust Validation**: Comprehensive validation and error handling
- 🏗️ **Clean Architecture**: Modular design with dependency injection
- 🧪 **Well Tested**: Extensive test coverage (unit, integration, contract)
- 📦 **Multiple Formats**: ESM, CommonJS, and CLI support
- 🚀 **Easy to Use**: Simple API with powerful advanced features

## 📦 Installation

### As a Library
```bash
npm install @context-action/notion-markdown
```

### As a CLI Tool
```bash
npm install -g @context-action/notion-markdown
```

## 🚀 Quick Start

### Environment Setup

```bash
export NOTION_API_KEY="secret_your_notion_api_key_here"
```

Or create a `.env` file:
```bash
NOTION_API_KEY=secret_your_notion_api_key_here
```

### 📦 Bundled API Usage

The library provides a complete bundled API with upload/download functionality and centralized environment configuration. See [Bundled API Documentation](./docs/BUNDLED_API_DOCUMENTATION.md) for complete reference.

#### CommonJS
```javascript
const {
  syncMarkdownToNotion,
  uploadToDatabase,
  NotionClientService,
  EnvironmentAdapter
} = require('@context-action/notion-markdown');
```

#### ES Modules
```javascript
import {
  syncMarkdownToNotion,
  uploadToDatabase,
  NotionClientService,
  EnvironmentAdapter
} from '@context-action/notion-markdown';
```

#### Quick Start Example
```javascript
// 1. Setup environment (recommended approach)
const { EnvironmentAdapter } = require('@context-action/notion-markdown');

const envAdapter = EnvironmentAdapter.createForTesting({
  NOTION_API_KEY: process.env.NOTION_API_KEY,
  NOTION_TIMEOUT: '10000'
});

// 2. Upload markdown to a page
const { syncMarkdownToNotion } = require('@context-action/notion-markdown');

const uploadResult = await syncMarkdownToNotion({
  markdownPath: './document.md',
  notionPageId: 'your-page-id',
  overwrite: true
});

if (uploadResult.success) {
  console.log(`✅ Created ${uploadResult.blocksCreated} blocks`);
}

// 3. Download page content
const { NotionClientService } = require('@context-action/notion-markdown');

const client = NotionClientService.fromEnvironment(envAdapter);
const pageData = await client.getPage('your-page-id');
const pageBlocks = await client.getPageBlocks('your-page-id');

if (pageData.success && pageBlocks.success) {
  console.log(`📄 Downloaded: ${pageData.data.title}`);
  console.log(`📋 Blocks: ${pageBlocks.data.length} blocks`);
}
```

#### Environment Configuration

The library provides centralized environment configuration with type-safe access:

```javascript
import { defaultEnvironmentAdapter, EnvironmentAdapter } from '@context-action/notion-markdown';

// Use default adapter (reads from process.env)
const apiKey = defaultEnvironmentAdapter.getRequired('NOTION_API_KEY');
const timeout = defaultEnvironmentAdapter.getNumber('NOTION_TIMEOUT', 30000);

// Create custom adapter for testing
const testAdapter = EnvironmentAdapter.createForTesting({
  NOTION_API_KEY: 'test_key',
  NOTION_TIMEOUT: '5000'
});

// Get configuration sections
const notionConfig = testAdapter.getNotionConfig();
const syncConfig = testAdapter.getSyncConfig();
```

See [Environment Configuration Guide](./docs/ENVIRONMENT.md) for complete documentation.

### CLI Usage

```bash
# Upload markdown to a page
notion-markdown sync document.md --page-id your-page-id

# Upload to database with frontmatter
notion-markdown upload-to-database document.md --database-id your-database-id

# Validate markdown
notion-markdown validate document.md

# Inspect database schema
notion-markdown inspect-database --database-id your-database-id
```

## 🗃️ Database Upload with Frontmatter

Create markdown files with YAML frontmatter for automatic property mapping:

```markdown
---
title: "Project Update"
status: "In Progress"
priority: "High"
due_date: "2025-12-31"
tags: ["urgent", "project"]
completed: false
score: 95
url: "https://example.com"
email: "contact@example.com"
---

# Project Content

Your markdown content here will become the page content...

## Features Completed
- [x] Database integration
- [x] Frontmatter parsing
- [ ] Advanced validation
```

### Property Type Mapping

| Frontmatter Type | Notion Property Types | Example |
|------------------|----------------------|---------|
| `string` | `title`, `rich_text`, `url`, `email`, `phone_number` | `"Text value"` |
| `number` | `number` | `42` |
| `boolean` | `checkbox` | `true` |
| `Date/ISO string` | `date` | `"2025-12-31"` |
| `string[]` | `multi_select` | `["tag1", "tag2"]` |
| `string` (predefined) | `select` | `"In Progress"` |

## 📚 API Reference

### Core Functions

#### `uploadToDatabase(request)`
Upload markdown with frontmatter to a Notion database.

```javascript
const result = await uploadToDatabase({
  filePath: './document.md',
  databaseId: 'your-database-id',
  options: {
    validateProperties: true,
    dryRun: false,
    propertyMappings: {
      'custom_field': 'Database Property Name'
    }
  }
});
```

#### `syncMarkdownToNotion(options)`
Upload markdown content to a Notion page.

```javascript
const result = await syncMarkdownToNotion({
  markdownContent: '# Hello World\n\nThis is a test.',
  notionPageId: 'page-id-here',
  notionApiKey: 'your-api-key',
  overwrite: true,
  validateBeforeSync: true
});
```

#### `validateMarkdown(options)`
Validate markdown content and Notion connectivity.

```javascript
const validation = await validateMarkdown({
  markdownPath: './document.md',
  notionApiKey: process.env.NOTION_API_KEY,
  strictMarkdown: true,
  notionCompatibility: true
});

if (!validation.isValid) {
  console.log('Issues found:');
  validation.errors.forEach(error => console.log(`❌ ${error}`));
  validation.warnings.forEach(warning => console.log(`⚠️  ${warning}`));
}
```

### Advanced Usage

#### Progress Tracking
```javascript
import { SyncEngine } from '@context-action/notion-markdown';

const engine = SyncEngine.create(apiKey);

const result = await engine.sync(request, (progress) => {
  console.log(`${progress.stage}: ${progress.progress}% - ${progress.message}`);
});
```

#### Database Schema Inspection
```javascript
import { getDatabaseSchema } from '@context-action/notion-markdown';

const schema = await getDatabaseSchema(databaseId, apiKey);

if (schema.success) {
  console.log(`📊 Database: ${schema.title}`);
  schema.properties.forEach(prop => {
    console.log(`  📋 ${prop.name}: ${prop.type}`);
  });
}
```

## 🛠️ CLI Commands

### Page Operations
```bash
# Upload to page
notion-markdown sync <file> --page-id <id> [options]

# Options:
#   --overwrite          Replace existing content
#   --dry-run           Test without uploading
#   --validate          Validate before upload
```

### Database Operations
```bash
# Upload to database
notion-markdown upload-to-database <file> --database-id <id> [options]

# Inspect database schema
notion-markdown inspect-database --database-id <id>

# Validate frontmatter
notion-markdown validate-database --database-id <id> --yaml <content>

# Generate test data
notion-markdown generate-test-data --database-id <id>
```

### Validation & Testing
```bash
# Validate markdown
notion-markdown validate <file> [options]

# Test connection
notion-markdown test-connection
```

## 🏗️ Architecture

Built with clean architecture principles for maintainability and extensibility:

```
📁 lib/notion-markdown/
├── 🧠 core/              # Domain models and types
│   ├── 📊 models/        # Data models (MarkdownFile, NotionPage, etc.)
│   ├── 🏷️ types/         # Shared TypeScript interfaces
│   └── 🔌 interfaces/    # Adapter contracts
├── ⚙️ services/          # Business logic services
│   ├── 🔄 sync/          # Sync engine and validation
│   ├── 📝 markdown/      # Markdown processing
│   └── 🗃️ database/      # Database operations
├── 🔗 adapters/          # External API adapters
│   └── 📡 notion-official/ # Notion API client
└── 💻 cli/               # Command-line interface
```

### Key Components

- **🚀 SyncEngine**: Core synchronization with progress tracking
- **🗃️ DatabaseService**: Database operations and schema management
- **📝 MarkdownParserService**: Markdown parsing and validation
- **📡 NotionClientService**: Notion API communication
- **🛡️ ValidationEngine**: Content and schema validation
- **🏷️ FrontmatterParser**: YAML frontmatter processing

## ⚠️ Error Handling

Comprehensive error handling with detailed context:

```javascript
try {
  const result = await uploadToDatabase(request);

  if (!result.success) {
    const { code, message, context } = result.error;

    switch (code) {
      case 'MISSING_FRONTMATTER':
        console.log('💡 Add YAML frontmatter to your markdown file');
        break;
      case 'PROPERTY_VALIDATION_FAILED':
        console.log('📋 Check your frontmatter properties');
        console.log('Context:', context);
        break;
      case 'DATABASE_NOT_FOUND':
        console.log('🔍 Verify your database ID and permissions');
        break;
      default:
        console.log(`❌ ${message}`);
    }
  }
} catch (error) {
  console.error('💥 Unexpected error:', error.message);
}
```

### Common Error Codes

| Code | Description | Solution |
|------|-------------|----------|
| `MISSING_FRONTMATTER` | Database upload requires frontmatter | Add YAML frontmatter to your markdown |
| `PROPERTY_VALIDATION_FAILED` | Invalid frontmatter properties | Check property names and types |
| `FILE_NOT_FOUND` | Markdown file not found | Verify file path |
| `UNAUTHORIZED` | Invalid Notion API key | Check your API key |
| `DATABASE_NOT_FOUND` | Database not accessible | Verify database ID and permissions |

## 🧪 Development

### Setup
```bash
git clone <repository>
cd notion-markdown
npm install
cp .env.sample .env
# Edit .env with your Notion API key
```

### Available Scripts
```bash
npm run build          # 📦 Build the project
npm run dev            # 🔄 Build in watch mode
npm run test           # 🧪 Run all tests
npm run test:unit      # 🔬 Run unit tests
npm run test:integration # 🔗 Run integration tests
npm run test:contract  # 📋 Run contract tests
npm run lint           # 🧹 Lint code
npm run lint:fix       # 🔧 Fix lint issues
npm run typecheck      # 🏷️ Type checking
npm run quality        # ✅ Run all quality checks
```

### Testing Strategy
- **🔬 Unit Tests**: Business logic and models
- **🔗 Integration Tests**: Real Notion API interactions
- **📋 Contract Tests**: API contract validation
- **🎯 TDD Approach**: Tests before implementation

## 📖 Documentation

### Core Documentation
- **[📦 Bundled API Documentation](./docs/BUNDLED_API_DOCUMENTATION.md)** - Complete bundled API reference with examples
- **[✅ Bundled API Success Criteria](./docs/BUNDLED_API_SUCCESS_CRITERIA.md)** - Testing results and success verification
- **[🌍 Environment Configuration Guide](./docs/ENVIRONMENT.md)** - Centralized environment management

### Additional Resources
- **[🏗️ Architecture Guide](./CLAUDE.md)** - Technical architecture details
- **[💻 Examples](./examples/)** - Usage examples for different scenarios

## 🤝 Contributing

We welcome contributions! Please see our contributing guidelines:

1. 🍴 Fork the repository
2. 🌟 Create a feature branch (`git checkout -b feature/amazing-feature`)
3. ✍️ Make your changes with tests
4. ✅ Run quality checks (`npm run quality`)
5. 📤 Submit a pull request

### Development Guidelines

- 🧪 **Test-Driven Development**: Write tests first
- 🏗️ **Clean Architecture**: Follow existing patterns
- 🏷️ **Type Safety**: Maintain TypeScript coverage
- 📚 **Documentation**: Update docs for new features
- 🛡️ **Backward Compatibility**: Don't break existing APIs

## 📄 License

MIT License. See [LICENSE](./LICENSE) for details.

## 🆘 Support & Links

- **📚 [API Documentation](./docs/API.md)**
- **🐛 [Report Issues](https://github.com/your-username/notion-markdown/issues)**
- **💬 [Discussions](https://github.com/your-username/notion-markdown/discussions)**
- **📦 [npm Package](https://www.npmjs.com/package/notion-markdown)**
- **⭐ [GitHub Repository](https://github.com/your-username/notion-markdown)**

## 🙏 Acknowledgments

- **[Notion API](https://developers.notion.com/)** - For the powerful API
- **[TypeScript](https://www.typescriptlang.org/)** - For type safety
- **[Vitest](https://vitest.dev/)** - For fast testing
- **[Rollup](https://rollupjs.org/)** - For efficient bundling

---

**🚀 Built with ❤️ for seamless Notion integration**

*Made by developers, for developers who love organized documentation and seamless workflows.*