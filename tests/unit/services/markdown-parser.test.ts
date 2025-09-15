import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { marked } from 'marked';
import { MarkdownParserService, ParseOptions, ParseResult } from '../../../lib/notion-markdown/services/markdown/parser.js';
import { MarkdownFile } from '../../../lib/notion-markdown/core/models/markdown-file.js';
import { MarkdownElement } from '../../../lib/notion-markdown/core/models/conversion-mapping.js';

/**
 * Unit Tests for MarkdownParserService
 * 
 * Tests markdown parsing functionality with comprehensive coverage
 */

// Mock the marked library
vi.mock('marked', () => ({
  marked: {
    parse: vi.fn(),
    setOptions: vi.fn(),
    Renderer: vi.fn().mockImplementation(() => ({})),
  },
}));

// Mock MarkdownFile
vi.mock('../../../lib/notion-markdown/core/models/markdown-file.js', () => ({
  MarkdownFile: vi.fn().mockImplementation((content: string, filePath: string, metadata: any) => ({
    content,
    metadata: {
      fileName: metadata?.fileName || 'test.md',
      filePath,
      fileSize: content.length,
      lastModified: new Date(),
      encoding: 'utf8',
    },
  })),
}));

describe('MarkdownParserService', () => {
  let parser: MarkdownParserService;
  const mockMarked = marked as any;

  beforeEach(() => {
    vi.clearAllMocks();
    parser = new MarkdownParserService();
    
    // Setup default marked mock
    mockMarked.parse.mockReturnValue('<p>parsed html</p>');
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('Constructor and Initialization', () => {
    it('should create instance with default options', () => {
      const parserInstance = new MarkdownParserService();
      expect(parserInstance).toBeInstanceOf(MarkdownParserService);
    });

    it('should create instance with custom options', () => {
      const options: Partial<ParseOptions> = {
        preserveFormatting: false,
        extractMetadata: false,
        strictMode: true,
        enableTables: false,
      };
      const parserInstance = new MarkdownParserService(options);
      expect(parserInstance).toBeInstanceOf(MarkdownParserService);
    });

    it('should setup marked with correct options', () => {
      new MarkdownParserService({ strictMode: true });
      expect(mockMarked.setOptions).toHaveBeenCalledWith(
        expect.objectContaining({
          gfm: true,
          breaks: false,
          pedantic: true,
        })
      );
    });
  });

  describe('parseFile', () => {
    it('should parse a markdown file', () => {
      const content = '# Title\n\nContent here';
      const mockFile = {
        content,
        metadata: {
          fileName: 'test.md',
          filePath: '/test/test.md',
        },
      } as MarkdownFile;

      const result = parser.parseFile(mockFile);

      expect(result.success).toBe(true);
      expect(result.elements).toBeDefined();
      expect(result.statistics).toBeDefined();
    });

    it('should handle file with frontmatter', () => {
      const content = '---\ntitle: Test\ndescription: A test file\n---\n\n# Content';
      const mockFile = {
        content,
        metadata: {
          fileName: 'test.md',
          filePath: '/test/test.md',
        },
      } as MarkdownFile;

      const result = parser.parseFile(mockFile);

      expect(result.success).toBe(true);
      expect(result.metadata.title).toBe('Test');
      expect(result.metadata.description).toBe('A test file');
      expect(result.metadata.frontmatter).toBeDefined();
    });
  });

  describe('parseContent', () => {
    it('should parse simple markdown content', () => {
      const content = '# Hello World\n\nThis is a paragraph.\n\n## Subtitle\n\nAnother paragraph.';

      const result = parser.parseContent(content);

      expect(result.success).toBe(true);
      expect(result.elements).toHaveLength(4);
      expect(result.statistics.totalLines).toBeGreaterThan(0);
      expect(result.statistics.totalWords).toBeGreaterThan(0);
    });

    it('should extract frontmatter correctly', () => {
      const content = '---\ntitle: Test Document\ntags: [test, markdown]\n---\n\n# Content';

      const result = parser.parseContent(content);

      expect(result.success).toBe(true);
      expect(result.metadata.frontmatter?.title).toBe('Test Document');
      expect(result.metadata.frontmatter?.tags).toEqual(['test', 'markdown']);
    });

    it('should handle code blocks', () => {
      const content = '# Code Example\n\n```javascript\nconsole.log("hello");\n```\n\nEnd';

      const result = parser.parseContent(content);

      expect(result.success).toBe(true);
      const codeBlock = result.elements.find(el => el.type === 'code');
      expect(codeBlock).toBeDefined();
      expect(codeBlock?.language).toBe('javascript');
      expect(codeBlock?.content).toContain('console.log');
    });

    it('should handle various markdown elements', () => {
      const content = `
# Heading 1

## Heading 2

This is a paragraph with **bold** and *italic* text.

- List item 1
- List item 2

1. Numbered item 1
2. Numbered item 2

> This is a blockquote

\`\`\`python
print("Hello World")
\`\`\`

![Alt text](image.png)

---

- [ ] Unchecked checkbox
- [x] Checked checkbox
      `;

      const result = parser.parseContent(content);

      expect(result.success).toBe(true);
      
      const elementTypes = result.elements.map(el => el.type);
      expect(elementTypes).toContain('heading');
      expect(elementTypes).toContain('paragraph');
      expect(elementTypes).toContain('list_item');
      expect(elementTypes).toContain('quote');
      expect(elementTypes).toContain('code');
      expect(elementTypes).toContain('image');
      expect(elementTypes).toContain('divider');
      expect(elementTypes).toContain('checkbox');
    });

    it('should calculate statistics correctly', () => {
      const content = '# Title\n\nParagraph with **bold** text.\n\n```js\ncode\n```';

      const result = parser.parseContent(content);

      expect(result.statistics.totalLines).toBe(5);
      expect(result.statistics.totalCharacters).toBe(content.length);
      expect(result.statistics.totalWords).toBeGreaterThan(0);
      expect(result.statistics.elementsCount.headings).toBe(1);
      expect(result.statistics.elementsCount.paragraphs).toBe(0); // Will be calculated during parsing
      expect(result.statistics.elementsCount.codeBlocks).toBe(1);
      expect(result.statistics.complexityScore).toBeGreaterThan(0);
    });

    it('should handle empty content', () => {
      const result = parser.parseContent('');

      expect(result.success).toBe(true);
      expect(result.elements).toHaveLength(0);
      expect(result.statistics.totalLines).toBe(1);
      expect(result.statistics.totalWords).toBe(0);
    });

    it('should handle content without frontmatter', () => {
      const content = '# Title\n\nContent without frontmatter';

      const result = parser.parseContent(content);

      expect(result.success).toBe(true);
      expect(result.metadata.frontmatter).toBeUndefined();
    });

    it('should calculate estimated read time', () => {
      const content = 'Word '.repeat(200); // 200 words

      const result = parser.parseContent(content);

      expect(result.success).toBe(true);
      expect(result.metadata.estimatedReadTime).toBe(1); // 200 words / 200 wpm = 1 minute
    });

    it('should validate elements and add warnings', () => {
      const content = '# Title 1\n\n# Title 2\n\n##### Skip level heading';

      const result = parser.parseContent(content);

      expect(result.success).toBe(true);
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings.some(w => w.type === 'multiple_h1')).toBe(true);
      expect(result.warnings.some(w => w.type === 'heading_hierarchy')).toBe(true);
    });

    it('should handle parsing errors gracefully', () => {
      // Simulate a parsing error by mocking an exception
      vi.spyOn(parser as any, 'parseToElements').mockImplementation(() => {
        throw new Error('Parse error');
      });

      const result = parser.parseContent('# Title');

      expect(result.success).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].type).toBe('parse_error');
    });
  });

  describe('parseToHtml', () => {
    it('should convert markdown to HTML', () => {
      const content = '# Title\n\nParagraph';
      const expectedHtml = '<h1>Title</h1><p>Paragraph</p>';
      mockMarked.parse.mockReturnValue(expectedHtml);

      const result = parser.parseToHtml(content);

      expect(result).toBe(expectedHtml);
      expect(mockMarked.parse).toHaveBeenCalledWith(content);
    });

    it('should handle HTML parsing errors', () => {
      mockMarked.parse.mockImplementation(() => {
        throw new Error('HTML parse error');
      });

      expect(() => parser.parseToHtml('# Title')).toThrow('Failed to parse markdown to HTML');
    });
  });

  describe('extractTableOfContents', () => {
    it('should extract flat table of contents', () => {
      const content = `
# Title 1
Content 1

## Title 2
Content 2

### Title 3
Content 3
      `;

      const toc = parser.extractTableOfContents(content);

      expect(toc).toHaveLength(3);
      expect(toc[0].level).toBe(1);
      expect(toc[0].title).toBe('Title 1');
      expect(toc[0].anchor).toBe('title-1');
      expect(toc[1].level).toBe(2);
      expect(toc[2].level).toBe(3);
    });

    it('should extract hierarchical table of contents', () => {
      const content = `
# Main Title

## Section 1
### Subsection 1.1
### Subsection 1.2

## Section 2
### Subsection 2.1
      `;

      const toc = parser.extractTableOfContents(content);

      expect(toc).toHaveLength(1); // Only H1
      expect(toc[0].children).toHaveLength(2); // Two H2s
      expect(toc[0].children![0].children).toHaveLength(2); // Two H3s under first H2
      expect(toc[0].children![1].children).toHaveLength(1); // One H3 under second H2
    });

    it('should generate proper anchors', () => {
      const content = '# Title With Spaces & Special Characters!';

      const toc = parser.extractTableOfContents(content);

      expect(toc[0].anchor).toBe('title-with-spaces--special-characters');
    });

    it('should handle empty content', () => {
      const toc = parser.extractTableOfContents('');

      expect(toc).toHaveLength(0);
    });
  });

  describe('validateSyntax', () => {
    it('should validate correct markdown', () => {
      const content = '# Title\n\nParagraph with [link](url).\n\n```js\ncode\n```';

      const result = parser.validateSyntax(content);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should detect invalid headers', () => {
      const content = '####### Too many hashes';

      const result = parser.validateSyntax(content);

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].type).toBe('invalid_header');
    });

    it('should detect unclosed code blocks', () => {
      const content = '```javascript\nconsole.log("unclosed");\n\nMore content';

      const result = parser.validateSyntax(content);

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].type).toBe('unclosed_code_block');
    });

    it('should detect unmatched brackets', () => {
      const content = 'This has [unmatched brackets.\n\n[Another unmatched';

      const result = parser.validateSyntax(content);

      expect(result.isValid).toBe(true); // Warnings, not errors
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings.some(w => w.type === 'unmatched_bracket')).toBe(true);
    });

    it('should detect trailing whitespace', () => {
      const content = 'Line with trailing space \n\nLine with tab\t';

      const result = parser.validateSyntax(content);

      expect(result.isValid).toBe(true); // Warnings, not errors
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings.some(w => w.type === 'trailing_whitespace')).toBe(true);
    });

    it('should handle properly closed code blocks', () => {
      const content = '```javascript\nconsole.log("closed");\n```\n\nMore content';

      const result = parser.validateSyntax(content);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe('extractLinks', () => {
    it('should extract regular links', () => {
      const content = 'Check out [Google](https://google.com) and [GitHub](https://github.com).';

      const links = parser.extractLinks(content);

      expect(links).toHaveLength(2);
      expect(links[0]).toEqual({
        text: 'Google',
        url: 'https://google.com',
        type: 'link',
        lineNumber: 1,
      });
      expect(links[1]).toEqual({
        text: 'GitHub',
        url: 'https://github.com',
        type: 'link',
        lineNumber: 1,
      });
    });

    it('should extract image links', () => {
      const content = 'Here is an image: ![Alt text](image.png)\n\nAnd another: ![Photo](photo.jpg)';

      const links = parser.extractLinks(content);

      expect(links).toHaveLength(2);
      expect(links[0]).toEqual({
        text: 'Alt text',
        url: 'image.png',
        type: 'image',
        lineNumber: 1,
      });
      expect(links[1]).toEqual({
        text: 'Photo',
        url: 'photo.jpg',
        type: 'image',
        lineNumber: 3,
      });
    });

    it('should handle mixed links and images', () => {
      const content = '[Link](url) and ![Image](img.png)';

      const links = parser.extractLinks(content);

      expect(links).toHaveLength(2);
      expect(links[0].type).toBe('link');
      expect(links[1].type).toBe('image');
    });

    it('should handle empty content', () => {
      const links = parser.extractLinks('');

      expect(links).toHaveLength(0);
    });

    it('should handle content with no links', () => {
      const content = 'This is just plain text with no links or images.';

      const links = parser.extractLinks('');

      expect(links).toHaveLength(0);
    });
  });

  describe('parseLineElement', () => {
    it('should parse heading elements', () => {
      const element = (parser as any).parseLineElement('## Heading 2', 1);

      expect(element).toEqual({
        type: 'heading',
        level: 2,
        content: 'Heading 2',
        metadata: {
          lineNumber: 1,
          rawMarkdown: '## Heading 2',
          formatting: expect.any(Object),
        },
      });
    });

    it('should parse checkbox elements when enabled', () => {
      const parserWithCheckboxes = new MarkdownParserService({ enableCheckboxes: true });
      const element = (parserWithCheckboxes as any).parseLineElement('- [x] Completed task', 1);

      expect(element?.type).toBe('checkbox');
      expect(element?.checked).toBe(true);
      expect(element?.content).toBe('Completed task');
    });

    it('should parse list items', () => {
      const bulletElement = (parser as any).parseLineElement('- Bullet item', 1);
      const numberedElement = (parser as any).parseLineElement('1. Numbered item', 1);

      expect(bulletElement?.type).toBe('list_item');
      expect(bulletElement?.ordered).toBe(false);

      expect(numberedElement?.type).toBe('list_item');
      expect(numberedElement?.ordered).toBe(true);
    });

    it('should parse quote elements', () => {
      const element = (parser as any).parseLineElement('> This is a quote', 1);

      expect(element?.type).toBe('quote');
      expect(element?.content).toBe('This is a quote');
    });

    it('should parse divider elements', () => {
      const element = (parser as any).parseLineElement('---', 1);

      expect(element?.type).toBe('divider');
    });

    it('should parse image elements when enabled', () => {
      const parserWithImages = new MarkdownParserService({ enableImages: true });
      const element = (parserWithImages as any).parseLineElement('![Alt text](image.png)', 1);

      expect(element?.type).toBe('image');
      expect(element?.alt).toBe('Alt text');
      expect(element?.url).toBe('image.png');
    });

    it('should default to paragraph for regular text', () => {
      const element = (parser as any).parseLineElement('Regular paragraph text', 1);

      expect(element?.type).toBe('paragraph');
      expect(element?.content).toBe('Regular paragraph text');
    });
  });

  describe('extractInlineFormatting', () => {
    it('should detect bold formatting', () => {
      const formatting = (parser as any).extractInlineFormatting('This is **bold** text');

      expect(formatting.bold).toBe(true);
      expect(formatting.italic).toBe(false);
    });

    it('should detect italic formatting', () => {
      const formatting = (parser as any).extractInlineFormatting('This is *italic* text');

      expect(formatting.italic).toBe(true);
      expect(formatting.bold).toBe(false);
    });

    it('should detect code formatting', () => {
      const formatting = (parser as any).extractInlineFormatting('This has `code` in it');

      expect(formatting.code).toBe(true);
    });

    it('should detect strikethrough formatting', () => {
      const formatting = (parser as any).extractInlineFormatting('This is ~~strikethrough~~ text');

      expect(formatting.strikethrough).toBe(true);
    });

    it('should detect multiple formatting types', () => {
      const formatting = (parser as any).extractInlineFormatting('**Bold** and *italic* and `code`');

      expect(formatting.bold).toBe(true);
      expect(formatting.italic).toBe(true);
      expect(formatting.code).toBe(true);
    });
  });

  describe('Static factory methods', () => {
    it('should create default parser', () => {
      const defaultParser = MarkdownParserService.createDefault();
      expect(defaultParser).toBeInstanceOf(MarkdownParserService);
    });

    it('should create strict parser', () => {
      const strictParser = MarkdownParserService.createStrict();
      expect(strictParser).toBeInstanceOf(MarkdownParserService);
    });

    it('should create minimal parser', () => {
      const minimalParser = MarkdownParserService.createMinimal();
      expect(minimalParser).toBeInstanceOf(MarkdownParserService);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle very long content', () => {
      const longContent = '# Title\n\n' + 'Word '.repeat(10000);

      const result = parser.parseContent(longContent);

      expect(result.success).toBe(true);
      expect(result.statistics.totalWords).toBe(10001); // Including title
    });

    it('should handle content with unusual characters', () => {
      const content = '# Title with émojis 🎉\n\nContent with ñ and ü characters';

      const result = parser.parseContent(content);

      expect(result.success).toBe(true);
      expect(result.elements[0].content).toContain('🎉');
    });

    it('should handle malformed frontmatter gracefully', () => {
      const content = '---\ninvalid yaml [\n---\n\n# Content';

      const result = parser.parseContent(content);

      expect(result.success).toBe(true);
      expect(result.metadata.frontmatter).toBeUndefined();
    });

    it('should handle nested code blocks correctly', () => {
      const content = '```markdown\n# This is markdown\n```js\nconsole.log()\n```\n```';

      const result = parser.parseContent(content);

      expect(result.success).toBe(true);
      const codeBlocks = result.elements.filter(el => el.type === 'code');
      expect(codeBlocks).toHaveLength(1);
    });

    it('should measure parsing time', () => {
      const content = '# Title\n\nContent';

      const result = parser.parseContent(content);

      expect(result.success).toBe(true);
      // The parser should complete relatively quickly
      expect(result.statistics.totalLines).toBeGreaterThan(0);
    });

    it('should handle content with only whitespace', () => {
      const content = '   \n\n\t\n   ';

      const result = parser.parseContent(content);

      expect(result.success).toBe(true);
      expect(result.elements).toHaveLength(0);
    });
  });
});