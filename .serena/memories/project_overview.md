# Notion Markdown Library - Project Overview

## Purpose
TypeScript library for uploading markdown files to Notion pages and databases with comprehensive validation and frontmatter property mapping.

## Tech Stack
- **Language**: TypeScript/JavaScript with ES modules
- **Runtime**: Node.js >= 16.0.0
- **Build**: Rollup with TypeScript plugin
- **Testing**: Vitest with unit/integration/contract test structure
- **Linting**: ESLint with TypeScript plugin
- **Dependencies**: @notionhq/client v5.0.0, marked v16.2.1, js-yaml, dotenv

## Core Features
- Upload markdown files to Notion pages
- Upload markdown files to Notion databases with frontmatter property mapping
- Convert markdown to Notion blocks
- Comprehensive validation and error handling
- CLI interface with multiple commands
- Clean architecture with separation of concerns

## Project Structure
```
lib/notion-markdown/          # Main library code
├── core/                     # Core models, types, interfaces, utils
├── services/                 # Business logic services (database, markdown, sync)
├── cli/                      # CLI interface commands
├── adapters/                 # Notion API adapters
└── converters/               # Block conversion logic

tests/                        # Test suite
├── contract/                 # API contract tests
├── integration/             # Integration tests with real Notion API
└── unit/                    # Unit tests
```