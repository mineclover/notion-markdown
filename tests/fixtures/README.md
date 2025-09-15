# Test Fixtures

Test data files and sample inputs used across different test suites.

## Available Fixtures
- `simple.md` - Basic markdown file for simple test scenarios
- `complex.md` - Complex markdown with various formatting elements
- `large.md` - Large markdown file for performance testing
- `empty.md` - Empty file for edge case testing
- `invalid.md` - Invalid/malformed markdown for error testing

## Usage
Import fixtures in your tests to ensure consistent test data across the test suite.

```typescript
import fs from 'fs';
import path from 'path';

const simpleMarkdown = fs.readFileSync(
  path.join(__dirname, '../fixtures/simple.md'), 
  'utf-8'
);
```