# Integration Tests

End-to-end integration tests that validate complete workflows and system interactions.

These tests ensure:
- Complete workflows work from start to finish
- External integrations (Notion API) function correctly
- Error scenarios are handled appropriately
- Performance meets requirements under realistic conditions

## Test Files
- `happy-path.test.ts` - Successful workflow scenarios
- `file-errors.test.ts` - File system error handling
- `notion-errors.test.ts` - Notion API error scenarios
- `markdown-conversion.test.ts` - Complete markdown conversion flows
- `performance.test.ts` - Performance and load testing