/**
 * Markdown Parser Service
 * 
 * Parses markdown content and converts it to structured format for Notion conversion
 */

import { marked } from 'marked';
import { MarkdownFile } from '../../core/models/markdown-file.js';
import { MarkdownElement, ConversionMapping } from '../../core/models/conversion-mapping.js';

export interface ParseOptions {
  preserveFormatting?: boolean;
  extractMetadata?: boolean;
  enableTables?: boolean;
  enableCheckboxes?: boolean;
  enableCodeBlocks?: boolean;
  enableImages?: boolean;
  strictMode?: boolean;
  customRenderers?: CustomRenderers;
}

export interface CustomRenderers {
  [key: string]: (token: any) => string | undefined;
}

export interface ParseResult {
  success: boolean;
  elements: MarkdownElement[];
  metadata: MarkdownMetadata;
  errors: ParseError[];
  warnings: ParseWarning[];
  statistics: ParseStatistics;
}

export interface MarkdownMetadata {
  title?: string;
  description?: string;
  tags?: string[];
  frontmatter?: Record<string, any>;
  toc?: TableOfContentsEntry[];
  estimatedReadTime?: number;
}

export interface TableOfContentsEntry {
  level: number;
  title: string;
  anchor: string;
  lineNumber: number;
  children?: TableOfContentsEntry[];
}

export interface ParseError {
  type: string;
  message: string;
  lineNumber?: number;
  columnNumber?: number;
  severity: 'error' | 'warning';
}

export interface ParseWarning extends ParseError {
  severity: 'warning';
  suggestion?: string;
}

export interface ParseStatistics {
  totalLines: number;
  totalCharacters: number;
  totalWords: number;
  elementsCount: {
    headings: number;
    paragraphs: number;
    codeBlocks: number;
    lists: number;
    images: number;
    links: number;
    tables: number;
    checkboxes: number;
  };
  complexityScore: number; // 0-1 scale
}

export class MarkdownParserService {
  private static readonly DEFAULT_OPTIONS: Required<ParseOptions> = {
    preserveFormatting: true,
    extractMetadata: true,
    enableTables: true,
    enableCheckboxes: true,
    enableCodeBlocks: true,
    enableImages: true,
    strictMode: false,
    customRenderers: {},
  };

  private options: Required<ParseOptions>;
  private markedInstance: any;

  constructor(options: Partial<ParseOptions> = {}) {
    this.options = { ...MarkdownParserService.DEFAULT_OPTIONS, ...options };
    this.markedInstance = this.setupMarked();
  }

  /**
   * Parse markdown file and return structured elements
   */
  public parseFile(markdownFile: MarkdownFile): ParseResult {
    return this.parseContent(markdownFile.content, {
      fileName: markdownFile.metadata.fileName,
      filePath: markdownFile.metadata.filePath,
    });
  }

  /**
   * Parse markdown content string
   */
  public parseContent(content: string, context?: { fileName?: string; filePath?: string }): ParseResult {
    const startTime = Date.now();
    
    const result: ParseResult = {
      success: true,
      elements: [],
      metadata: {},
      errors: [],
      warnings: [],
      statistics: this.calculateStatistics(content),
    };

    try {
      // Extract frontmatter if present
      const { content: processedContent, frontmatter } = this.extractFrontmatter(content);
      if (frontmatter) {
        result.metadata.frontmatter = frontmatter;
        result.metadata.title = frontmatter.title;
        result.metadata.description = frontmatter.description;
        result.metadata.tags = frontmatter.tags;
      }

      // Parse content into elements
      result.elements = this.parseToElements(processedContent);

      // Extract metadata from content
      if (this.options.extractMetadata) {
        result.metadata = {
          ...result.metadata,
          ...this.extractMetadata(result.elements, processedContent),
        };
      }

      // Validate elements
      this.validateElements(result.elements, result.errors, result.warnings);

      // Calculate estimated read time
      result.metadata.estimatedReadTime = this.calculateReadTime(content);

      result.success = result.errors.length === 0;

    } catch (error) {
      result.success = false;
      result.errors.push({
        type: 'parse_error',
        message: `Failed to parse content: ${error instanceof Error ? error.message : 'Unknown error'}`,
        severity: 'error',
      });
    }

    return result;
  }

  /**
   * Parse markdown to HTML using marked
   */
  public parseToHtml(content: string): string {
    try {
      return this.markedInstance.parse(content) as string;
    } catch (error) {
      throw new Error(`Failed to parse markdown to HTML: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Extract table of contents from content
   */
  public extractTableOfContents(content: string): TableOfContentsEntry[] {
    const lines = content.split('\n');
    const toc: TableOfContentsEntry[] = [];
    const stack: TableOfContentsEntry[] = [];

    lines.forEach((line, index) => {
      const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const title = headingMatch[2].trim();
        const anchor = this.generateAnchor(title);

        const entry: TableOfContentsEntry = {
          level,
          title,
          anchor,
          lineNumber: index + 1,
          children: [],
        };

        // Find the correct parent
        while (stack.length > 0 && stack[stack.length - 1].level >= level) {
          stack.pop();
        }

        if (stack.length === 0) {
          toc.push(entry);
        } else {
          if (!stack[stack.length - 1].children) {
            stack[stack.length - 1].children = [];
          }
          stack[stack.length - 1].children!.push(entry);
        }

        stack.push(entry);
      }
    });

    return toc;
  }

  /**
   * Validate markdown syntax
   */
  public validateSyntax(content: string): {
    isValid: boolean;
    errors: ParseError[];
    warnings: ParseWarning[];
  } {
    const errors: ParseError[] = [];
    const warnings: ParseWarning[] = [];
    const lines = content.split('\n');

    let inCodeBlock = false;
    let codeBlockStartLine = -1;

    lines.forEach((line, index) => {
      const lineNumber = index + 1;

      // Check for code block boundaries
      if (line.trim().startsWith('```')) {
        if (!inCodeBlock) {
          inCodeBlock = true;
          codeBlockStartLine = lineNumber;
        } else {
          inCodeBlock = false;
        }
        return;
      }

      if (!inCodeBlock) {
        // Check for malformed headers
        const invalidHeaderMatch = line.match(/^#{7,}/);
        if (invalidHeaderMatch) {
          errors.push({
            type: 'invalid_header',
            message: 'Headers can only have 1-6 hash symbols',
            lineNumber,
            severity: 'error',
          });
        }

        // Check for unmatched brackets
        const brackets = line.match(/\[[^\]]*\](?!\()/g);
        if (brackets) {
          brackets.forEach(() => {
            warnings.push({
              type: 'unmatched_bracket',
              message: 'Link bracket without parentheses',
              lineNumber,
              severity: 'warning',
              suggestion: 'Ensure all [text] is followed by (url)',
            });
          });
        }

        // Check for trailing whitespace
        if (line.endsWith(' ') || line.endsWith('\t')) {
          warnings.push({
            type: 'trailing_whitespace',
            message: 'Line has trailing whitespace',
            lineNumber,
            severity: 'warning',
            suggestion: 'Remove trailing spaces and tabs',
          });
        }
      }
    });

    // Check for unclosed code blocks
    if (inCodeBlock) {
      errors.push({
        type: 'unclosed_code_block',
        message: 'Code block starting at line ' + codeBlockStartLine + ' is not closed',
        lineNumber: codeBlockStartLine,
        severity: 'error',
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Extract links from markdown content
   */
  public extractLinks(content: string): Array<{
    text: string;
    url: string;
    type: 'link' | 'image';
    lineNumber: number;
  }> {
    const links: Array<{ text: string; url: string; type: 'link' | 'image'; lineNumber: number }> = [];
    const lines = content.split('\n');

    lines.forEach((line, index) => {
      // Regular links
      const linkMatches = line.matchAll(/\[([^\]]*)\]\(([^)]+)\)/g);
      for (const match of linkMatches) {
        links.push({
          text: match[1],
          url: match[2],
          type: 'link',
          lineNumber: index + 1,
        });
      }

      // Images
      const imageMatches = line.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g);
      for (const match of imageMatches) {
        links.push({
          text: match[1],
          url: match[2],
          type: 'image',
          lineNumber: index + 1,
        });
      }
    });

    return links;
  }

  private setupMarked(): any {
    const renderer = new marked.Renderer();

    // Configure renderer based on options
    if (this.options.customRenderers) {
      Object.entries(this.options.customRenderers).forEach(([key, customRenderer]) => {
        if (typeof customRenderer === 'function') {
          (renderer as any)[key] = customRenderer;
        }
      });
    }

    marked.setOptions({
      renderer,
      gfm: true,
      breaks: false,
      pedantic: this.options.strictMode,
    });
    
    return marked;
  }

  private extractFrontmatter(content: string): { content: string; frontmatter?: Record<string, any> } {
    const frontmatterRegex = /^---\s*\n([\s\S]*?)\n---\s*\n/;
    const match = content.match(frontmatterRegex);

    if (!match) {
      return { content };
    }

    try {
      // Simple YAML-like parsing for basic frontmatter
      const frontmatterText = match[1];
      const frontmatter: Record<string, any> = {};
      
      frontmatterText.split('\n').forEach(line => {
        const colonIndex = line.indexOf(':');
        if (colonIndex > 0) {
          const key = line.substring(0, colonIndex).trim();
          const value = line.substring(colonIndex + 1).trim();
          
          // Handle arrays (simple list format)
          if (value.startsWith('[') && value.endsWith(']')) {
            frontmatter[key] = value.slice(1, -1).split(',').map(item => item.trim());
          } else {
            frontmatter[key] = value.replace(/^["']|["']$/g, ''); // Remove quotes
          }
        }
      });

      return {
        content: content.substring(match[0].length),
        frontmatter,
      };
    } catch (error) {
      return { content };
    }
  }

  private parseToElements(content: string): MarkdownElement[] {
    const elements: MarkdownElement[] = [];
    const lines = content.split('\n');
    
    let inCodeBlock = false;
    let codeBlockLines: string[] = [];
    let codeLanguage = '';
    let codeStartLine = -1;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmedLine = line.trim();
      const lineNumber = i + 1;

      // Handle code blocks
      if (trimmedLine.startsWith('```')) {
        if (!inCodeBlock) {
          inCodeBlock = true;
          codeLanguage = trimmedLine.substring(3).trim();
          codeBlockLines = [];
          codeStartLine = lineNumber;
        } else {
          inCodeBlock = false;
          if (this.options.enableCodeBlocks) {
            elements.push({
              type: 'code',
              content: codeBlockLines.join('\n'),
              language: codeLanguage,
              metadata: {
                lineNumber: codeStartLine,
                rawMarkdown: `\`\`\`${codeLanguage}\n${codeBlockLines.join('\n')}\n\`\`\``,
              },
            });
          }
        }
        continue;
      }

      if (inCodeBlock) {
        codeBlockLines.push(line);
        continue;
      }

      // Skip empty lines
      if (trimmedLine.length === 0) {
        continue;
      }

      // Parse different element types
      const element = this.parseLineElement(line, lineNumber);
      if (element) {
        elements.push(element);
      }
    }

    return elements;
  }

  private parseLineElement(line: string, lineNumber: number): MarkdownElement | null {
    const trimmed = line.trim();

    // Headings
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      return {
        type: 'heading',
        level: headingMatch[1].length,
        content: headingMatch[2],
        metadata: {
          lineNumber,
          rawMarkdown: trimmed,
          formatting: this.extractInlineFormatting(headingMatch[2]),
        },
      };
    }

    // Checkboxes
    if (this.options.enableCheckboxes) {
      const checkboxMatch = trimmed.match(/^[\s]*- \[([x ])\] (.+)$/);
      if (checkboxMatch) {
        return {
          type: 'checkbox',
          content: checkboxMatch[2],
          checked: checkboxMatch[1] === 'x',
          metadata: {
            lineNumber,
            rawMarkdown: trimmed,
            formatting: this.extractInlineFormatting(checkboxMatch[2]),
          },
        };
      }
    }

    // Lists
    const bulletMatch = trimmed.match(/^[\s]*[-*+] (.+)$/);
    if (bulletMatch) {
      return {
        type: 'list_item',
        content: bulletMatch[1],
        ordered: false,
        metadata: {
          lineNumber,
          rawMarkdown: trimmed,
          formatting: this.extractInlineFormatting(bulletMatch[1]),
        },
      };
    }

    const numberedMatch = trimmed.match(/^[\s]*\d+\. (.+)$/);
    if (numberedMatch) {
      return {
        type: 'list_item',
        content: numberedMatch[1],
        ordered: true,
        metadata: {
          lineNumber,
          rawMarkdown: trimmed,
          formatting: this.extractInlineFormatting(numberedMatch[1]),
        },
      };
    }

    // Quotes
    const quoteMatch = trimmed.match(/^> (.+)$/);
    if (quoteMatch) {
      return {
        type: 'quote',
        content: quoteMatch[1],
        metadata: {
          lineNumber,
          rawMarkdown: trimmed,
          formatting: this.extractInlineFormatting(quoteMatch[1]),
        },
      };
    }

    // Dividers
    if (/^[-*_]{3,}$/.test(trimmed)) {
      return {
        type: 'divider',
        content: '',
        metadata: {
          lineNumber,
          rawMarkdown: trimmed,
        },
      };
    }

    // Images
    if (this.options.enableImages) {
      const imageMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
      if (imageMatch) {
        return {
          type: 'image',
          content: imageMatch[1],
          alt: imageMatch[1],
          url: imageMatch[2],
          metadata: {
            lineNumber,
            rawMarkdown: trimmed,
          },
        };
      }
    }

    // Default to paragraph
    return {
      type: 'paragraph',
      content: trimmed,
      metadata: {
        lineNumber,
        rawMarkdown: trimmed,
        formatting: this.extractInlineFormatting(trimmed),
      },
    };
  }

  private extractInlineFormatting(text: string): {
    bold?: boolean;
    italic?: boolean;
    code?: boolean;
    strikethrough?: boolean;
  } {
    return {
      bold: /\*\*.*?\*\*|__.*?__/.test(text),
      italic: /\*.*?\*|_.*?_/.test(text),
      code: /`.*?`/.test(text),
      strikethrough: /~~.*?~~/.test(text),
    };
  }

  private extractMetadata(elements: MarkdownElement[], content: string): MarkdownMetadata {
    const metadata: MarkdownMetadata = {};

    // Extract title from first heading
    const firstHeading = elements.find(el => el.type === 'heading' && el.level === 1);
    if (firstHeading) {
      metadata.title = firstHeading.content;
    }

    // Extract table of contents
    metadata.toc = this.extractTableOfContents(content);

    return metadata;
  }

  private validateElements(elements: MarkdownElement[], errors: ParseError[], warnings: ParseWarning[]): void {
    // Check for multiple H1 headings
    const h1Count = elements.filter(el => el.type === 'heading' && el.level === 1).length;
    if (h1Count > 1) {
      warnings.push({
        type: 'multiple_h1',
        message: 'Multiple H1 headings found. Consider using a single H1 for the document title.',
        severity: 'warning',
        suggestion: 'Use H2-H6 for section headings',
      });
    }

    // Check for heading hierarchy
    let previousLevel = 0;
    elements
      .filter(el => el.type === 'heading')
      .forEach(heading => {
        if (heading.level! > previousLevel + 1) {
          warnings.push({
            type: 'heading_hierarchy',
            message: `Heading level ${heading.level} follows level ${previousLevel}. Consider using level ${previousLevel + 1}.`,
            lineNumber: heading.metadata?.lineNumber,
            severity: 'warning',
            suggestion: 'Use sequential heading levels for better document structure',
          });
        }
        previousLevel = heading.level!;
      });
  }

  private calculateStatistics(content: string): ParseStatistics {
    const lines = content.split('\n');
    const words = content.split(/\s+/).filter(word => word.length > 0);

    // Count different element types
    const elementsCount = {
      headings: (content.match(/^#{1,6}\s/gm) || []).length,
      paragraphs: 0, // Will be calculated during parsing
      codeBlocks: (content.match(/```/g) || []).length / 2,
      lists: (content.match(/^[\s]*[-*+]\s/gm) || []).length + (content.match(/^[\s]*\d+\.\s/gm) || []).length,
      images: (content.match(/!\[.*?\]\(.*?\)/g) || []).length,
      links: (content.match(/\[.*?\]\(.*?\)/g) || []).length,
      tables: (content.match(/\|.*\|/g) || []).length > 0 ? 1 : 0,
      checkboxes: (content.match(/- \[[x ]\]/g) || []).length,
    };

    // Calculate complexity score (0-1)
    const totalElements = Object.values(elementsCount).reduce((sum, count) => sum + count, 0);
    const complexityScore = Math.min(1, totalElements / 50); // Normalized to 50 elements = 1.0

    return {
      totalLines: lines.length,
      totalCharacters: content.length,
      totalWords: words.length,
      elementsCount,
      complexityScore,
    };
  }

  private calculateReadTime(content: string): number {
    const wordsPerMinute = 200; // Average reading speed
    const words = content.split(/\s+/).filter(word => word.length > 0).length;
    return Math.ceil(words / wordsPerMinute);
  }

  private generateAnchor(title: string): string {
    return title
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .trim();
  }

  /**
   * Create a parser with specific configurations
   */
  public static createDefault(): MarkdownParserService {
    return new MarkdownParserService();
  }

  /**
   * Create a strict parser
   */
  public static createStrict(): MarkdownParserService {
    return new MarkdownParserService({
      strictMode: true,
      preserveFormatting: true,
    });
  }

  /**
   * Create a minimal parser (no tables, checkboxes, etc.)
   */
  public static createMinimal(): MarkdownParserService {
    return new MarkdownParserService({
      enableTables: false,
      enableCheckboxes: false,
      enableImages: false,
      extractMetadata: false,
    });
  }
}

export default MarkdownParserService;