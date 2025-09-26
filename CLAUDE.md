# Claude Code Context - Notion Markdown Library

## Project Overview

Simple and powerful TypeScript library for uploading markdown files to Notion pages and databases. Built with clean architecture and comprehensive validation.

## Technology Stack

- **Language**: TypeScript/JavaScript with ES modules
- **Runtime**: Node.js
- **Build**: tsc with vitest for testing
- **Dependencies**: @notionhq/client v5.0.0, marked v16.2.1, dotenv
- **Testing**: vitest with contract/integration/unit test structure

## Project Structure

```
lib/notion-markdown/          # Main library code
├── models/                   # Data models and types
├── services/                 # Core services (NotionClient, FileReader, etc.)
├── sync/                     # Sync engine and validation
├── cli/                      # CLI interface
└── utils/                    # Utility functions

tests/                        # Test suite
├── contract/                 # API contract tests
├── integration/             # Integration tests with real Notion API
└── unit/                    # Unit tests
```

## Current Features

- Upload markdown files to Notion pages
- Convert markdown to Notion blocks
- Comprehensive validation and error handling
- CLI interface with multiple output formats
- Clean architecture with separation of concerns

## Active Development: Database Upload Feature (002-https-www-notion)

### Feature Overview
Extending the library to support uploading markdown files to Notion databases with frontmatter property mapping.

### Key Components

**New Services:**
- `DatabaseService`: Extends NotionClientService for database operations
- `FrontmatterParser`: Extends MarkdownParserService for YAML frontmatter parsing
- `DatabaseValidator`: Extends existing Validator for database-specific validation

**New Models:**
- `DatabasePage`: Extends NotionPage with database properties
- `FrontmatterProperties`: Frontmatter metadata with property type mappings
- `DatabaseSchema`: Database schema information and validation rules

**New CLI Commands:**
- `upload-to-database`: Upload markdown to database with property mapping
- `validate-database`: Validate frontmatter against database schema
- `inspect-database`: Display database schema information
- `generate-test-data`: Generate test markdown files for validation

### Property Type Mappings

```typescript
// Frontmatter → Notion Property Types
string → title, rich_text, url, email, phone_number
number → number
boolean → checkbox
Date/ISO string → date
array of strings → multi_select
string (predefined options) → select
```

### Target Database
Testing against: https://www.notion.so/graph-mcp/26d48583746080d68428d0656175b5b8

### Example Frontmatter Format

```yaml
---
title: "Test Page"
status: "In Progress"
priority: "High"
due_date: "2025-12-31"
tags: ["urgent", "test"]
completed: false
---
```

## Development Patterns

### Architecture Principles
- Clean architecture with clear separation of concerns
- Services handle business logic, models define data structures
- Comprehensive validation before API calls
- Error handling with detailed context and suggestions

### Testing Strategy
- TDD: Tests before implementation
- Contract tests for API validation
- Integration tests with real Notion API
- Unit tests for business logic

### Error Handling
- Typed error objects with context
- Clear error messages with actionable suggestions
- Graceful degradation and retry logic
- Proper HTTP status code handling

## Development Guidelines

1. **Extend existing patterns** rather than creating new ones
2. **Maintain backward compatibility** with existing functionality
3. **Follow TypeScript best practices** with proper typing
4. **Write tests first** following TDD methodology
5. **Validate early** with comprehensive error checking
6. **Provide clear feedback** with actionable error messages

## Recent Changes

- Extended NotionClientService with database upload capabilities
- Added frontmatter parsing for database property extraction
- Implemented database schema validation and property type mapping
- Created comprehensive CLI interface for database operations
- Added test data generation for validation scenarios
- **NEW**: Database schema synchronization & backup system implementation
- **NEW**: Composite key uniqueness system (schema ID + data source ID)
- **NEW**: Direct Notion API property mapping without conversion layers

## Current Implementation Status (2025-09-26)

### ✅ Completed & Working
- **Integration Tests**: Happy Path (3/3) ✅, Notion Errors (9/9) ✅
- **Core API Functions**: validate() and sync() with real Notion API integration
- **Error Handling**: Enhanced with specific error codes (UNAUTHORIZED, NOT_FOUND, INVALID_PAGE_ID)
- **TypeScript Compilation**: DownloadPageCommand syntax issues resolved
- **Mock Handling**: Test-friendly page ID validation for development workflow

### ⚠️ Known Issues
- **Build System**: Infinite loop in npm test due to rollup/vitest dependency cycle
- **package.json**: Types export condition order warning (types after import/require)
- **Unit Tests**: PropertyMapper service methods not implemented (~45 failing tests)
- **Unit Tests**: DatabaseValidator service methods not implemented (~20 failing tests)
- **Database Upload**: Full database upload functionality not yet implemented (~12 failing integration tests)

### 🎯 Next Priority Tasks
1. **Critical**: Implement PropertyMapper service methods (mapSchemaProperties, analyzeDependencies)
2. **Critical**: Implement DatabaseValidator service methods (validateSchemaId, validateProperties)
3. **High**: Fix build system infinite loop preventing reliable test execution
4. **High**: Complete database upload functionality for full feature parity

### 📊 Test Coverage Status
- Integration Tests: ~80% complete (core upload/validation working)
- Unit Tests: ~30% complete (service layer needs implementation)
- API Tests: ~70% complete (some UUID validation issues)

---

*Auto-generated context for Claude Code. Last updated: 2025-09-26*