# Environment Configuration Guide

The Notion Markdown library provides a centralized environment configuration system through the `EnvironmentAdapter` for consistent and type-safe access to environment variables.

## Overview

The environment adapter pattern provides:

- **Centralized Configuration**: Single point of truth for all environment variables
- **Type Safety**: Type-safe getters with validation and default values
- **Consistency**: Uniform access pattern across the entire library
- **Testing Support**: Easy mocking and testing with custom environment sources

## Environment Adapter Usage

### Basic Usage

```typescript
import { defaultEnvironmentAdapter, EnvironmentAdapter } from 'notion-markdown';

// Using the default adapter (reads from process.env)
const apiKey = defaultEnvironmentAdapter.getRequired('NOTION_API_KEY');
const timeout = defaultEnvironmentAdapter.getNumber('NOTION_TIMEOUT', 30000);

// Create custom adapter
const customAdapter = new EnvironmentAdapter({
  NOTION_API_KEY: 'secret_test_key',
  NOTION_TIMEOUT: '5000'
});
```

### Type-Safe Getters

```typescript
// String values
const apiKey = envAdapter.getString('NOTION_API_KEY');
const apiKeyWithDefault = envAdapter.getString('NOTION_API_KEY', 'default_key');

// Number values
const timeout = envAdapter.getNumber('NOTION_TIMEOUT');
const timeoutWithDefault = envAdapter.getNumber('NOTION_TIMEOUT', 30000);

// Boolean values
const debugMode = envAdapter.getBoolean('DEBUG_MODE');
const debugWithDefault = envAdapter.getBoolean('DEBUG_MODE', false);

// Array values (comma-separated)
const tags = envAdapter.getStringArray('TAGS');
const tagsWithDefault = envAdapter.getStringArray('TAGS', ['default']);

// Required values (throws if not found)
const requiredKey = envAdapter.getRequired('NOTION_API_KEY');
```

### Configuration Sections

The adapter provides pre-configured section getters:

```typescript
// Notion API configuration
const notionConfig = envAdapter.getNotionConfig();
console.log(notionConfig.apiKey, notionConfig.timeout);

// Markdown processing configuration
const markdownConfig = envAdapter.getMarkdownConfig();
console.log(markdownConfig.strictMarkdown, markdownConfig.enableTables);

// Sync operation configuration
const syncConfig = envAdapter.getSyncConfig();
console.log(syncConfig.dryRun, syncConfig.batchSize);

// Logging configuration
const loggingConfig = envAdapter.getLoggingConfig();
console.log(loggingConfig.level, loggingConfig.enableFileLogging);

// Security configuration
const securityConfig = envAdapter.getSecurityConfig();
console.log(securityConfig.validateApiKey, securityConfig.enableApiKeyMasking);

// Performance configuration
const performanceConfig = envAdapter.getPerformanceConfig();
console.log(performanceConfig.enableCaching, performanceConfig.maxConcurrentRequests);
```

## Environment Variables Reference

### Notion API Configuration

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `NOTION_API_KEY` | string | - | **Required** Notion API key (secret_xxx or ntn_xxx) |
| `NOTION_API_VERSION` | string | `2022-06-28` | Notion API version |
| `NOTION_BASE_URL` | string | - | Custom Notion API base URL |
| `NOTION_TIMEOUT` | number | `30000` | Request timeout in milliseconds |
| `NOTION_RETRY_ATTEMPTS` | number | `3` | Number of retry attempts |
| `NOTION_RETRY_DELAY` | number | `1000` | Delay between retries in milliseconds |
| `NOTION_RATE_LIMITING` | boolean | `true` | Enable rate limiting |
| `NOTION_REQUEST_LOGGING` | boolean | `false` | Enable request logging |

### Markdown Processing Configuration

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `MD_PRESERVE_FORMATTING` | boolean | `true` | Preserve original formatting |
| `MD_STRICT_MODE` | boolean | `false` | Enable strict markdown parsing |
| `MD_MAX_FILE_SIZE` | number | - | Maximum file size in bytes |
| `MD_DEFAULT_CODE_LANG` | string | - | Default code block language |
| `MD_ENABLE_TABLES` | boolean | `true` | Enable table processing |
| `MD_ENABLE_CHECKBOXES` | boolean | `true` | Enable checkbox processing |
| `MD_IMAGE_HANDLING` | string | `embed` | Image handling mode (embed/link/skip) |
| `MD_UNSUPPORTED_ELEMENTS` | string | `convert_to_text` | Unsupported element handling |

### Sync Configuration

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `SYNC_OVERWRITE` | boolean | `false` | Overwrite existing content |
| `SYNC_VALIDATE` | boolean | `true` | Validate before sync |
| `DRY_RUN` | boolean | `false` | Perform dry run without uploading |
| `SYNC_CREATE_BACKUP` | boolean | `false` | Create backup before sync |
| `BATCH_SIZE` | number | - | Batch size for operations |
| `SYNC_PARALLEL` | boolean | `false` | Enable parallel uploads |
| `SYNC_CONTINUE_ON_ERROR` | boolean | `false` | Continue sync on errors |

### Validation Configuration

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `VALIDATE_REQUIRE_TITLE` | boolean | `false` | Require title in content |
| `VALIDATE_MAX_FILE_SIZE` | number | - | Maximum file size for validation |
| `VALIDATE_STRICT_MD` | boolean | `false` | Strict markdown validation |
| `VALIDATE_NOTION_COMPAT` | boolean | `true` | Notion compatibility validation |
| `VALIDATE_PAGE_ACCESS` | boolean | `true` | Validate page access |
| `VALIDATE_DB_SCHEMA` | boolean | `false` | Validate database schema |


## Integration with Services

### Using with NotionClientService

```typescript
import { NotionClientService, defaultEnvironmentAdapter } from 'notion-markdown';

// Create client from environment adapter
const client = NotionClientService.fromEnvironment(defaultEnvironmentAdapter);

// Or create with custom adapter
const customAdapter = EnvironmentAdapter.createForTesting({
  NOTION_API_KEY: 'test_key',
  NOTION_TIMEOUT: '5000'
});
const testClient = NotionClientService.fromEnvironment(customAdapter);
```

### Using with APIConfig

```typescript
import { APIConfig, defaultEnvironmentAdapter } from 'notion-markdown';

// Create config from environment adapter
const config = APIConfig.fromEnvironmentAdapter(defaultEnvironmentAdapter);

// Use with services
const syncEngine = new SyncEngine(config);
```

**Core Environment Variables for Basic Usage:**
```bash
# Required
NOTION_API_KEY=secret_your_api_key_here

# Optional - all other settings use sensible defaults
NOTION_TIMEOUT=30000
BATCH_SIZE=10
DRY_RUN=false
```

## Testing

### Custom Environment for Testing

```typescript
import { EnvironmentAdapter } from 'notion-markdown';

// Create test environment
const testEnv = EnvironmentAdapter.createForTesting({
  NOTION_API_KEY: 'secret_test_key_123',
  NOTION_TIMEOUT: '5000',
  DEBUG_MODE: 'true',
  DRY_RUN: 'true'
});

// Use in tests
const apiKey = testEnv.getRequired('NOTION_API_KEY');
const isDebug = testEnv.getBoolean('DEBUG_MODE');
```

### Validation

```typescript
// Validate required variables
const validation = envAdapter.validate(['NOTION_API_KEY', 'DATABASE_ID']);
if (!validation.valid) {
  console.error('Missing variables:', validation.missing);
}

// Validate common configuration
const commonValidation = envAdapter.validateCommon();
if (!commonValidation.valid) {
  console.error('Errors:', commonValidation.errors);
  console.warn('Warnings:', commonValidation.warnings);
}
```

## Best Practices

### 1. Use Type-Safe Getters

```typescript
// ✅ Good - Type-safe with default
const timeout = envAdapter.getNumber('TIMEOUT', 30000);

// ❌ Bad - Direct process.env access
const timeout = parseInt(process.env.TIMEOUT || '30000');
```

### 2. Use Configuration Sections

```typescript
// ✅ Good - Use configuration sections
const notionConfig = envAdapter.getNotionConfig();
const client = new NotionClientService(notionConfig);

// ❌ Bad - Manual environment access
const client = new NotionClientService({
  apiKey: process.env.NOTION_API_KEY,
  timeout: parseInt(process.env.NOTION_TIMEOUT || '30000')
});
```

### 3. Handle Required Variables

```typescript
// ✅ Good - Explicit error handling
try {
  const apiKey = envAdapter.getRequired('NOTION_API_KEY');
  // Use apiKey
} catch (error) {
  console.error('Missing required API key');
}

// ❌ Bad - Silent failure
const apiKey = envAdapter.getString('NOTION_API_KEY');
if (apiKey) {
  // Use apiKey
}
```

### 4. Use Custom Adapters for Testing

```typescript
// ✅ Good - Custom test environment
const testAdapter = EnvironmentAdapter.createForTesting({
  NOTION_API_KEY: 'test_key'
});

// ❌ Bad - Modifying process.env
process.env.NOTION_API_KEY = 'test_key';
```

## Migration Guide

### From Direct process.env Access

```typescript
// Before
const apiKey = process.env.NOTION_API_KEY;
const timeout = parseInt(process.env.NOTION_TIMEOUT || '30000');

// After
const apiKey = defaultEnvironmentAdapter.getString('NOTION_API_KEY');
const timeout = defaultEnvironmentAdapter.getNumber('NOTION_TIMEOUT', 30000);
```

### From Manual Configuration

```typescript
// Before
const config = {
  apiKey: process.env.NOTION_API_KEY,
  timeout: process.env.NOTION_TIMEOUT ? parseInt(process.env.NOTION_TIMEOUT) : 30000,
  // ... more config
};

// After
const config = defaultEnvironmentAdapter.getNotionConfig();
```

This centralized approach ensures consistent environment variable handling throughout the library while maintaining type safety and testability.