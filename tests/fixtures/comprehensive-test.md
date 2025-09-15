# Project Documentation

## Overview

This is a **comprehensive** document that tests *all* markdown elements.

## Features

### Core Features

1. **File Processing**
   - Read markdown files
   - Parse content structure
   - Extract metadata

2. **Notion Integration**
   - Upload to pages
   - Create new pages
   - Update existing content

### Advanced Features

- [x] Syntax highlighting
- [x] Rich text formatting
- [ ] Table support (coming soon)
- [ ] Advanced media embedding

## Code Examples

### JavaScript

```javascript
// Example usage
import { syncMarkdownToNotion } from 'notion-markdown';

const result = await syncMarkdownToNotion({
  markdownPath: 'README.md',
  notionPageId: 'page-id',
  notionApiKey: 'api-key'
});
```

### Configuration

```json
{
  "apiKey": "your-key",
  "pageId": "target-page",
  "options": {
    "preserveFormatting": true,
    "validateContent": true
  }
}
```

## Important Notes

> **Warning**: Always backup your Notion pages before bulk operations.

> **Tip**: Use dry-run mode to preview changes before applying them.

## Links and Resources

- [Official Documentation](https://notion.so)
- [GitHub Repository](https://github.com/example/notion-markdown)
- [Issue Tracker](https://github.com/example/notion-markdown/issues)

## Conclusion

This document demonstrates the full range of markdown conversion capabilities.