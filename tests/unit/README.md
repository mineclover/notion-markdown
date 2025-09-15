# Unit Tests

Unit tests for individual components and services in isolation.

These tests ensure:
- Individual functions and classes work correctly
- Edge cases are handled properly
- Dependencies are properly mocked
- Code coverage meets quality standards

## Test Structure
- `services/` - Tests for individual service classes
  - `file-reader.test.ts` - File reading service tests
  - `markdown-parser.test.ts` - Markdown parsing logic tests
  - `block-converter.test.ts` - Notion block conversion tests
  - `notion-client.test.ts` - Notion API client tests