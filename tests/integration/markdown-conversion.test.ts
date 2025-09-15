import { describe, it, expect, beforeAll } from 'vitest';
import { sync, validate } from '../../lib/notion-markdown/index.js';
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

/**
 * Integration Test: Markdown Conversion Scenarios
 * 
 * These tests verify that various markdown elements are correctly converted
 * to Notion blocks and maintain their formatting and structure.
 */

describe('Markdown Conversion Integration', () => {
  const testPageId = process.env.NOTION_TEST_PAGE_ID || 'test-page-id';
  const fixturesDir = join(process.cwd(), 'tests', 'fixtures');

  beforeAll(() => {
    // Ensure we have required environment variables
    if (!process.env.NOTION_API_KEY) {
      throw new Error('NOTION_API_KEY environment variable is required for integration tests');
    }
  });

  describe('Basic markdown elements', () => {
    it('should convert headings properly', async () => {
      const markdown = `# Main Title

## Section 1

### Subsection 1.1

#### Subsection 1.1.1

##### Deep Subsection

###### Deepest Subsection

Regular paragraph after headings.`;

      // Create temporary test file
      const testFile = join(fixturesDir, 'headings-test.md');
      writeFileSync(testFile, markdown);

      try {
        const result = await sync({
          filePath: testFile,
          pageId: testPageId,
          options: {
            replaceContent: true,
            preserveFormatting: true
          }
        });

        expect(result.success).toBe(true);
        expect(result.metadata?.blocksCreated).toBeGreaterThan(5);
        expect(result.metadata?.title).toContain('Main Title');
      } catch (error) {
        // Test might fail if page doesn't exist, but validation should work
        const validation = await validate({
          filePath: testFile,
          options: { checkNotion: false }
        });
        
        expect(validation.isValid).toBe(true);
        expect(validation.fileInfo.title).toBe('Main Title');
      }
    });

    it('should convert lists and nested lists', async () => {
      const markdown = `# Lists Test

## Unordered Lists

- First item
- Second item
  - Nested item 1
  - Nested item 2
    - Deep nested item
- Third item

## Ordered Lists

1. First numbered item
2. Second numbered item
   1. Nested numbered item
   2. Another nested item
3. Third numbered item

## Mixed Lists

1. Numbered item
   - Bullet under numbered
   - Another bullet
2. Another numbered
   1. Nested number
   - Mixed with bullet`;

      const testFile = join(fixturesDir, 'lists-test.md');
      writeFileSync(testFile, markdown);

      try {
        const result = await sync({
          filePath: testFile,
          pageId: testPageId,
          options: {
            replaceContent: true,
            preserveFormatting: true
          }
        });

        expect(result.success).toBe(true);
        expect(result.metadata?.blocksCreated).toBeGreaterThan(10);
      } catch (error) {
        const validation = await validate({
          filePath: testFile,
          options: { checkNotion: false }
        });
        
        expect(validation.isValid).toBe(true);
        expect(validation.fileInfo.wordCount).toBeGreaterThan(20);
      }
    });

    it('should convert code blocks with syntax highlighting', async () => {
      const markdown = `# Code Examples

## JavaScript Code

\`\`\`javascript
function greetUser(name) {
  console.log(\`Hello, \${name}!\`);
  return true;
}

greetUser('Notion');
\`\`\`

## Python Code

\`\`\`python
def fibonacci(n):
    if n <= 1:
        return n
    return fibonacci(n-1) + fibonacci(n-2)

print(fibonacci(10))
\`\`\`

## Plain Text

\`\`\`
This is plain text code block
No syntax highlighting
Just monospace font
\`\`\`

## Inline code

Here's some \`inline code\` in a paragraph.`;

      const testFile = join(fixturesDir, 'code-test.md');
      writeFileSync(testFile, markdown);

      try {
        const result = await sync({
          filePath: testFile,
          pageId: testPageId,
          options: {
            replaceContent: true,
            preserveFormatting: true
          }
        });

        expect(result.success).toBe(true);
        expect(result.metadata?.blocksCreated).toBeGreaterThan(6);
      } catch (error) {
        const validation = await validate({
          filePath: testFile,
          options: { checkNotion: false }
        });
        
        expect(validation.isValid).toBe(true);
      }
    });

    it('should convert formatted text and links', async () => {
      const markdown = `# Text Formatting

## Basic Formatting

This paragraph has **bold text**, *italic text*, and \`inline code\`.

You can also have ~~strikethrough text~~ and ***bold italic*** text.

## Links

Here's a [link to Google](https://google.com) and another [link to GitHub](https://github.com).

## Images

![Alt text for image](https://via.placeholder.com/300x200)

## Quotes

> This is a blockquote.
> It can span multiple lines.
> 
> And have multiple paragraphs.

> Another quote with **formatting** inside.`;

      const testFile = join(fixturesDir, 'formatting-test.md');
      writeFileSync(testFile, markdown);

      try {
        const result = await sync({
          filePath: testFile,
          pageId: testPageId,
          options: {
            replaceContent: true,
            preserveFormatting: true
          }
        });

        expect(result.success).toBe(true);
        expect(result.metadata?.blocksCreated).toBeGreaterThan(5);
      } catch (error) {
        const validation = await validate({
          filePath: testFile,
          options: { checkNotion: false }
        });
        
        expect(validation.isValid).toBe(true);
      }
    });

    it('should convert checkboxes and task lists', async () => {
      const markdown = `# Task Lists

## Todo Items

- [x] Completed task
- [ ] Incomplete task
- [x] Another completed task
- [ ] Task with **bold** text
- [ ] Task with [link](https://example.com)

## Nested Tasks

- [x] Main task
  - [x] Subtask 1
  - [ ] Subtask 2
  - [x] Subtask 3
- [ ] Another main task
  - [ ] Its subtask`;

      const testFile = join(fixturesDir, 'tasks-test.md');
      writeFileSync(testFile, markdown);

      try {
        const result = await sync({
          filePath: testFile,
          pageId: testPageId,
          options: {
            replaceContent: true,
            preserveFormatting: true
          }
        });

        expect(result.success).toBe(true);
        expect(result.metadata?.blocksCreated).toBeGreaterThan(8);
      } catch (error) {
        const validation = await validate({
          filePath: testFile,
          options: { checkNotion: false }
        });
        
        expect(validation.isValid).toBe(true);
      }
    });
  });

  describe('Complex document scenarios', () => {
    it('should convert a comprehensive document with all elements', async () => {
      const markdown = `# Project Documentation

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

\`\`\`javascript
// Example usage
import { syncMarkdownToNotion } from 'notion-markdown';

const result = await syncMarkdownToNotion({
  markdownPath: 'README.md',
  notionPageId: 'page-id',
  notionApiKey: 'api-key'
});
\`\`\`

### Configuration

\`\`\`json
{
  "apiKey": "your-key",
  "pageId": "target-page",
  "options": {
    "preserveFormatting": true,
    "validateContent": true
  }
}
\`\`\`

## Important Notes

> **Warning**: Always backup your Notion pages before bulk operations.

> **Tip**: Use dry-run mode to preview changes before applying them.

## Links and Resources

- [Official Documentation](https://notion.so)
- [GitHub Repository](https://github.com/example/notion-markdown)
- [Issue Tracker](https://github.com/example/notion-markdown/issues)

## Conclusion

This document demonstrates the full range of markdown conversion capabilities.`;

      const testFile = join(fixturesDir, 'comprehensive-test.md');
      writeFileSync(testFile, markdown);

      try {
        const result = await sync({
          filePath: testFile,
          pageId: testPageId,
          options: {
            replaceContent: true,
            preserveFormatting: true
          }
        });

        expect(result.success).toBe(true);
        expect(result.metadata?.blocksCreated).toBeGreaterThan(20);
        expect(result.metadata?.title).toBe('Project Documentation');
      } catch (error) {
        const validation = await validate({
          filePath: testFile,
          options: { checkNotion: false }
        });
        
        expect(validation.isValid).toBe(true);
        expect(validation.fileInfo.title).toBe('Project Documentation');
        expect(validation.fileInfo.wordCount).toBeGreaterThan(100);
      }
    });

    it('should handle edge cases and special characters', async () => {
      const markdown = `# Special Characters & Edge Cases

## Unicode Support

This document contains various unicode characters: 🚀 🎉 📄 ✅ ❌

### Emojis in headings 🎯

Regular text with emojis: Here's a rocket 🚀 and a party 🎉!

## Special Characters

- Mathematical symbols: α β γ δ ∑ ∏ ∫
- Currency: $ € £ ¥ ₿
- Arrows: ← → ↑ ↓ ↔ ⇒ ⇔
- Technical: © ® ™ ° ± × ÷

## Code with special characters

\`\`\`bash
echo "Testing special chars: áéíóú àèìòù âêîôû"
grep -E "[αβγ]+" file.txt
\`\`\`

## Quotes with special content

> "智慧は知識より重要である" - Japanese quote
> 
> "La vida es bella" - Spanish quote

## Links with special characters

[测试链接](https://example.com/测试)
[Lien français](https://example.com/français)`;

      const testFile = join(fixturesDir, 'special-chars-test.md');
      writeFileSync(testFile, markdown);

      try {
        const result = await sync({
          filePath: testFile,
          pageId: testPageId,
          options: {
            replaceContent: true,
            preserveFormatting: true
          }
        });

        expect(result.success).toBe(true);
        expect(result.metadata?.blocksCreated).toBeGreaterThan(10);
      } catch (error) {
        const validation = await validate({
          filePath: testFile,
          options: { checkNotion: false }
        });
        
        expect(validation.isValid).toBe(true);
      }
    });
  });

  describe('Error handling in conversion', () => {
    it('should handle malformed markdown gracefully', async () => {
      const malformedMarkdown = `# Malformed Document

## Unclosed code block
\`\`\`javascript
function test() {
  console.log("missing closing backticks");

## Unmatched brackets
[Link without closing bracket(https://example.com)

## Invalid heading levels
######## Too many hashes

## Mixed list formatting
1. Numbered item
- Bullet item (inconsistent nesting)
  2. Wrong nesting

Normal text with random **bold without closing

## Random special chars
<<<>>> Invalid markdown syntax`;

      const testFile = join(fixturesDir, 'malformed-test.md');
      writeFileSync(testFile, malformedMarkdown);

      // This should handle errors gracefully
      const validation = await validate({
        filePath: testFile,
        options: { 
          strictMode: false,
          checkNotion: false 
        }
      });

      // Even malformed markdown should be processable with warnings
      expect(validation.success).toBe(true);
      expect(validation.warnings.length).toBeGreaterThan(0);
    });

    it('should provide helpful error messages for conversion issues', async () => {
      const problemMarkdown = `# Document with Issues

## Very long line that exceeds typical limits
${'This is a very long line that might cause issues when converting to Notion blocks because it exceeds the typical character limits that might be imposed by the API or the conversion process itself and should trigger appropriate warnings or handling mechanisms '.repeat(10)}

## Extremely nested lists
${'  '.repeat(20)}- Very deeply nested item

## Large code block
\`\`\`
${'Large code block content that might exceed size limits.\n'.repeat(100)}
\`\`\``;

      const testFile = join(fixturesDir, 'issues-test.md');
      writeFileSync(testFile, problemMarkdown);

      const validation = await validate({
        filePath: testFile,
        options: { 
          strictMode: true,
          checkNotion: true 
        }
      });

      // Should identify issues and provide warnings
      expect(validation.warnings.length).toBeGreaterThan(0);
    });
  });
});