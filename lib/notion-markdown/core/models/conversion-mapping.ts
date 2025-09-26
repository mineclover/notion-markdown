/**
 * ConversionMapping Rules
 * 
 * Defines the mapping rules and strategies for converting between Markdown and Notion blocks
 */

import { RichText, NotionBlockType } from './notion-block.js';

export interface MarkdownElement {
  type: 'heading' | 'paragraph' | 'code' | 'list_item' | 'quote' | 'image' | 'divider' | 'table' | 'table_row' | 'checkbox' | 'callout' | 'toggle' | 'embed' | 'video' | 'audio' | 'file' | 'bookmark' | 'equation';
  level?: number; // For headings (1-6) and lists (nesting level)
  content: string;
  language?: string; // For code blocks
  checked?: boolean; // For checkboxes
  ordered?: boolean; // For lists
  url?: string; // For images/links/embeds
  alt?: string; // For images
  icon?: string; // For callouts
  color?: string; // For blocks with color support
  tableHeaders?: string[]; // For tables
  tableRows?: string[][]; // For table data
  children?: MarkdownElement[]; // For nested elements like toggles
  filename?: string; // For files
  metadata?: {
    lineNumber?: number;
    rawMarkdown?: string;
    indentLevel?: number;
    formatting?: {
      bold?: boolean;
      italic?: boolean;
      code?: boolean;
      strikethrough?: boolean;
      underline?: boolean;
      color?: string;
    };
    linkUrl?: string;
    linkTitle?: string;
  };
}

export interface ConversionRule {
  markdownType: string;
  notionType: string;
  priority: number; // Higher priority rules are applied first
  matcher?: RegExp | ((line: string) => boolean); // Optional for parsed elements
  converter: (element: MarkdownElement) => any; // Notion block content
  validator?: (element: MarkdownElement) => boolean;
  postProcessor?: (notionContent: any) => any;
}

export interface ConversionOptions {
  preserveFormatting: boolean;
  strictMode: boolean;
  maxCodeBlockLength: number;
  maxTableWidth: number;
  enableTables: boolean;
  enableCheckboxes: boolean;
  enableCallouts: boolean;
  enableToggles: boolean;
  enableEmbeds: boolean;
  enableNestedLists: boolean;
  defaultCodeLanguage: string;
  defaultCalloutIcon: string;
  imageHandling: 'embed' | 'link' | 'skip';
  linkValidation: boolean;
  urlPattern?: RegExp;
  unsupportedElements: 'skip' | 'convert_to_text' | 'error';
  preserveHtmlComments: boolean;
  maxNestingDepth: number;
}

export interface ConversionResult {
  success: boolean;
  notionBlocks: any[];
  errors: ConversionError[];
  warnings: ConversionWarning[];
  statistics: {
    totalElements: number;
    converted: number;
    skipped: number;
    failed: number;
  };
}

export interface ConversionError {
  type: string;
  message: string;
  lineNumber?: number;
  element?: MarkdownElement;
  severity: 'error' | 'warning';
}

export interface ConversionWarning extends ConversionError {
  severity: 'warning';
  suggestion?: string;
}

export class ConversionMapping {
  private static readonly DEFAULT_OPTIONS: ConversionOptions = {
    preserveFormatting: true,
    strictMode: false,
    maxCodeBlockLength: 2000,
    maxTableWidth: 10,
    enableTables: true,
    enableCheckboxes: true,
    enableCallouts: true,
    enableToggles: true,
    enableEmbeds: true,
    enableNestedLists: true,
    defaultCodeLanguage: '',
    defaultCalloutIcon: '💡',
    imageHandling: 'embed',
    linkValidation: true,
    urlPattern: /^https?:\/\/.+/i,
    unsupportedElements: 'convert_to_text',
    preserveHtmlComments: false,
    maxNestingDepth: 5,
  };

  private rules: ConversionRule[];
  private options: ConversionOptions;

  constructor(options: Partial<ConversionOptions> = {}) {
    this.options = { ...ConversionMapping.DEFAULT_OPTIONS, ...options };
    this.rules = this.initializeRules();
  }

  /**
   * Convert markdown elements to Notion blocks
   */
  public convertToNotion(elements: MarkdownElement[]): ConversionResult {
    const result: ConversionResult = {
      success: true,
      notionBlocks: [],
      errors: [],
      warnings: [],
      statistics: {
        totalElements: elements.length,
        converted: 0,
        skipped: 0,
        failed: 0,
      },
    };

    for (const element of elements) {
      try {
        const notionBlock = this.convertElement(element);
        if (notionBlock) {
          result.notionBlocks.push(notionBlock);
          result.statistics.converted++;
        } else {
          result.statistics.skipped++;
          result.warnings.push({
            type: 'skipped_element',
            message: `Skipped unsupported element: ${element.type}`,
            lineNumber: element.metadata?.lineNumber,
            element,
            severity: 'warning',
          });
        }
      } catch (error) {
        result.statistics.failed++;
        result.errors.push({
          type: 'conversion_error',
          message: `Failed to convert element: ${error instanceof Error ? error.message : 'Unknown error'}`,
          lineNumber: element.metadata?.lineNumber,
          element,
          severity: 'error',
        });
        result.success = false;
      }
    }

    return result;
  }

  /**
   * Convert Notion blocks to markdown elements
   */
  public convertToMarkdown(notionBlocks: any[]): string {
    return this.convertNotionBlocksToMarkdown(notionBlocks)
      .filter(markdown => markdown.length > 0)
      .join('\n\n');
  }

  /**
   * Convert Notion blocks to markdown with proper list numbering and indentation
   */
  private convertNotionBlocksToMarkdown(notionBlocks: any[]): string[] {
    const result: string[] = [];
    const numberedListCounters: number[] = []; // Stack for nested numbered lists
    const currentIndentLevel = 0;
    
    for (let i = 0; i < notionBlocks.length; i++) {
      const block = notionBlocks[i];
      const markdown = this.convertNotionBlockToMarkdownWithContext(block, i, notionBlocks, numberedListCounters);
      
      if (markdown.length > 0) {
        result.push(markdown);
      }
    }
    
    return result;
  }

  /**
   * Convert single block with context for proper numbering and indentation
   */
  private convertNotionBlockToMarkdownWithContext(
    block: any, 
    index: number, 
    allBlocks: any[], 
    numberedListCounters: number[]
  ): string {
    if (!block || !block.type) return '';
    
    // Determine indentation level from has_children and position
    const indentLevel = this.calculateIndentLevel(block, index, allBlocks);
    const indent = '  '.repeat(indentLevel); // 2 spaces per level
    
    try {
      switch (block.type) {
        case 'heading_1':
          return `# ${this.extractPlainText(block.heading_1?.rich_text)}`;
        case 'heading_2':
          return `## ${this.extractPlainText(block.heading_2?.rich_text)}`;
        case 'heading_3':
          return `### ${this.extractPlainText(block.heading_3?.rich_text)}`;
        case 'paragraph':
          return this.extractPlainText(block.paragraph?.rich_text);
        case 'code': {
          const language = block.code?.language || '';
          const code = this.extractPlainText(block.code?.rich_text);
          return `\`\`\`${language}\n${code}\n\`\`\``;
        }
        case 'bulleted_list_item':
          return `${indent}- ${this.extractPlainText(block.bulleted_list_item?.rich_text)}`;
        case 'numbered_list_item': {
          const number = this.getNumberedListNumber(block, index, allBlocks, numberedListCounters, indentLevel);
          return `${indent}${number}. ${this.extractPlainText(block.numbered_list_item?.rich_text)}`;
        }
        case 'quote':
          return `> ${this.extractPlainText(block.quote?.rich_text)}`;
        case 'to_do': {
          const checked = block.to_do?.checked ? 'x' : ' ';
          return `${indent}- [${checked}] ${this.extractPlainText(block.to_do?.rich_text)}`;
        }
        case 'divider':
          return '---';
        case 'image': {
          const url = block.image?.external?.url || block.image?.file?.url || '';
          const caption = this.extractPlainText(block.image?.caption);
          return `![${caption}](${url})`;
        }
        default:
          return '';
      }
    } catch (error) {
      return '';
    }
  }

  /**
   * Calculate indentation level based on block hierarchy
   */
  private calculateIndentLevel(block: any, index: number, allBlocks: any[]): number {
    // Simple heuristic: if this is a list item and the previous block was also a list item,
    // check if this should be indented based on context
    
    // For now, return 0 (no indentation) - this would need more sophisticated logic
    // to properly detect Notion's nested structure
    return 0;
  }

  /**
   * Get the correct number for numbered list items
   */
  private getNumberedListNumber(
    block: any, 
    index: number, 
    allBlocks: any[], 
    numberedListCounters: number[], 
    indentLevel: number
  ): number {
    // Ensure we have enough counters for this indent level
    while (numberedListCounters.length <= indentLevel) {
      numberedListCounters.push(0);
    }
    
    // Check if this is the start of a new numbered list
    const prevBlock = index > 0 ? allBlocks[index - 1] : null;
    const isPreviousNumberedListItem = prevBlock?.type === 'numbered_list_item';
    
    if (!isPreviousNumberedListItem) {
      // Reset counter for new list
      numberedListCounters[indentLevel] = 1;
    } else {
      // Increment counter for continuing list
      numberedListCounters[indentLevel]++;
    }
    
    return numberedListCounters[indentLevel];
  }

  /**
   * Get conversion statistics for a markdown text
   */
  public analyzeMarkdown(markdown: string): {
    elements: MarkdownElement[];
    supportedCount: number;
    unsupportedCount: number;
    conversionCompatibility: number; // 0-1 score
  } {
    const elements = this.parseMarkdownElements(markdown);
    const supportedCount = elements.filter(el => this.isSupported(el)).length;
    const unsupportedCount = elements.length - supportedCount;
    
    return {
      elements,
      supportedCount,
      unsupportedCount,
      conversionCompatibility: elements.length > 0 ? supportedCount / elements.length : 1,
    };
  }

  private initializeRules(): ConversionRule[] {
    return [
      // Headings
      {
        markdownType: 'heading',
        notionType: 'heading_1',
        priority: 100,
        matcher: /^# (.+)$/,
        converter: (element) => ({
          type: 'heading_1',
          heading_1: {
            rich_text: [this.createRichText(element.content, element.metadata?.formatting)]
          }
        }),
      },
      {
        markdownType: 'heading',
        notionType: 'heading_2',
        priority: 90,
        matcher: /^## (.+)$/,
        converter: (element) => ({
          type: 'heading_2',
          heading_2: {
            rich_text: [this.createRichText(element.content, element.metadata?.formatting)]
          }
        }),
      },
      {
        markdownType: 'heading',
        notionType: 'heading_3',
        priority: 80,
        matcher: /^### (.+)$/,
        converter: (element) => ({
          type: 'heading_3',
          heading_3: {
            rich_text: [this.createRichText(element.content, element.metadata?.formatting)]
          }
        }),
      },

      // Code blocks - no matcher needed for already parsed elements
      {
        markdownType: 'code',
        notionType: 'code',
        priority: 85,
        converter: (element) => ({
          type: 'code',
          code: {
            rich_text: [this.createRichText(element.content)],
            language: element.language || this.options.defaultCodeLanguage,
          }
        }),
        validator: (element) =>
          element.content.length <= this.options.maxCodeBlockLength,
      },

      // Lists
      {
        markdownType: 'list_item',
        notionType: 'bulleted_list_item',
        priority: 70,
        matcher: /^[\s]*[-*+] (.+)$/,
        converter: (element) => ({
          type: 'bulleted_list_item',
          bulleted_list_item: {
            rich_text: [this.createRichText(element.content, element.metadata?.formatting)]
          }
        }),
      },
      {
        markdownType: 'list_item',
        notionType: 'numbered_list_item',
        priority: 70,
        matcher: /^[\s]*\d+\. (.+)$/,
        converter: (element) => ({
          type: 'numbered_list_item',
          numbered_list_item: {
            rich_text: [this.createRichText(element.content, element.metadata?.formatting)]
          }
        }),
      },

      // Checkboxes
      {
        markdownType: 'checkbox',
        notionType: 'to_do',
        priority: 75,
        matcher: /^[\s]*- \[[ x]\] (.+)$/,
        converter: (element) => ({
          type: 'to_do',
          to_do: {
            rich_text: [this.createRichText(element.content, element.metadata?.formatting)],
            checked: element.checked || false,
          }
        }),
        validator: () => this.options.enableCheckboxes,
      },

      // Quotes - No matcher needed for parsed elements
      {
        markdownType: 'quote',
        notionType: 'quote',
        priority: 65,
        converter: (element) => ({
          type: 'quote',
          quote: {
            rich_text: [this.createRichText(element.content, element.metadata?.formatting)]
          }
        }),
      },

      // Dividers - No matcher needed for parsed elements
      {
        markdownType: 'divider',
        notionType: 'divider',
        priority: 60,
        converter: () => ({
          type: 'divider',
          divider: {}
        }),
      },

      // Tables - No matcher needed for parsed elements
      {
        markdownType: 'table',
        notionType: 'table',
        priority: 85,
        converter: (element) => {
          const headers = element.tableHeaders || [];
          const rows = element.tableRows || [];
          
          if (headers.length === 0 || rows.length === 0) return null;
          
          // Convert table to formatted text for better compatibility
          const tableText = headers.join(' | ') + '\n' + 
                           headers.map(() => '---').join(' | ') + '\n' +
                           rows.map(row => row.join(' | ')).join('\n');
          
          return {
            type: 'code',
            code: {
              rich_text: [this.createRichText(tableText)],
              language: 'text'
            }
          };
        },
        validator: () => this.options.enableTables,
      },

      // Callouts - Enhanced support for emoji and structured callouts
      {
        markdownType: 'callout',
        notionType: 'callout',
        priority: 75,
        matcher: /^> (💡|⚠️|📝|🔥|💯|⭐|🚨|✅|❌|📋|🎯|🔍)\s*\*\*(.+?)\*\*:\s*(.*)$|^> \[(\w+)\]\s*(.*)$|^:::([\w]+)\s*(.*)$/u,
        converter: (element) => {
          // Use the detected icon or fallback to default
          const icon = element.icon || this.options.defaultCalloutIcon;
          return {
            type: 'callout',
            callout: {
              rich_text: [this.createRichText(element.content)],
              icon: {
                type: 'emoji',
                emoji: icon
              }
            }
          };
        },
        validator: () => this.options.enableCallouts,
      },

      // Toggles (collapsible sections) - Enhanced with child support
      {
        markdownType: 'toggle',
        notionType: 'toggle',
        priority: 70,
        converter: (element) => {
          const toggleBlock: any = {
            type: 'toggle',
            toggle: {
              rich_text: [this.createRichText(element.content)]
            }
          };

          // Add nested children if they exist
          if (element.children && element.children.length > 0) {
            toggleBlock.children = element.children.map(child => {
              // Convert child elements to Notion blocks
              if (child.type === 'paragraph') {
                return {
                  type: 'paragraph',
                  paragraph: {
                    rich_text: [this.createRichText(child.content)]
                  }
                };
              } else if (child.type === 'list_item') {
                return {
                  type: child.ordered ? 'numbered_list_item' : 'bulleted_list_item',
                  [child.ordered ? 'numbered_list_item' : 'bulleted_list_item']: {
                    rich_text: [this.createRichText(child.content)]
                  }
                };
              }
              // Default to paragraph for unknown types
              return {
                type: 'paragraph',
                paragraph: {
                  rich_text: [this.createRichText(child.content || '')]
                }
              };
            });
          }

          return toggleBlock;
        },
        validator: () => this.options.enableToggles,
      },

      // Embeds (for URLs that should be embedded)
      {
        markdownType: 'embed',
        notionType: 'embed',
        priority: 65,
        matcher: (line) => {
          if (!this.options.enableEmbeds) return false;
          const embedPatterns = [
            /^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//,
            /^https?:\/\/(www\.)?twitter\.com\//,
            /^https?:\/\/(www\.)?github\.com\//,
            /^https?:\/\/(www\.)?figma\.com\//,
            /^https?:\/\/(www\.)?notion\.so\//,
          ];
          return embedPatterns.some(pattern => pattern.test(line.trim()));
        },
        converter: (element) => ({
          type: 'embed',
          embed: {
            url: element.url || element.content
          }
        }),
        validator: (element) =>
          this.options.enableEmbeds &&
          (!this.options.linkValidation || this.isValidUrl(element.url || element.content)),
      },

      // Images
      {
        markdownType: 'image',
        notionType: 'image',
        priority: 55,
        matcher: /^!\[([^\]]*)\]\(([^)]+)\)$/,
        converter: (element) => ({
          type: 'image',
          image: {
            type: 'external',
            external: { url: element.url || '' },
            caption: element.alt ? [this.createRichText(element.alt)] : [],
          }
        }),
        validator: (element) =>
          this.options.imageHandling !== 'skip' &&
          !!element.url &&
          (!this.options.linkValidation || this.isValidUrl(element.url)),
      },

      // Video files (Priority: MEDIUM)
      {
        markdownType: 'video',
        notionType: 'video',
        priority: 60,
        matcher: /^!\[([^\]]*)\]\(([^)]+\.(mp4|webm|ogg|mov|avi))\)$/i,
        converter: (element) => ({
          type: 'video',
          video: {
            type: 'external',
            external: { url: element.url || '' },
            caption: element.alt ? [this.createRichText(element.alt)] : [],
          }
        }),
        validator: (element) => !!element.url && this.isValidVideoUrl(element.url),
      },

      // Audio files (Priority: MEDIUM)
      {
        markdownType: 'audio',
        notionType: 'audio',
        priority: 50,
        matcher: /^!\[([^\]]*)\]\(([^)]+\.(mp3|wav|ogg|m4a|aac))\)$/i,
        converter: (element) => ({
          type: 'audio',
          audio: {
            type: 'external',
            external: { url: element.url || '' },
            caption: element.alt ? [this.createRichText(element.alt)] : [],
          }
        }),
        validator: (element) => !!element.url && (!this.options.linkValidation || this.isValidUrl(element.url)),
      },

      // Files (Priority: MEDIUM)
      {
        markdownType: 'file',
        notionType: 'file',
        priority: 50,
        matcher: /^\[([^\]]+)\]\(([^)]+\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|zip|rar))\)$/i,
        converter: (element) => ({
          type: 'file',
          file: {
            type: 'external',
            external: { url: element.url || '' },
            caption: element.filename ? [this.createRichText(element.filename)] : [],
          }
        }),
        validator: (element) => !!element.url && (!this.options.linkValidation || this.isValidUrl(element.url)),
      },

      // Bookmarks (Priority: LOW) - No matcher needed for parsed elements
      {
        markdownType: 'bookmark',
        notionType: 'bookmark',
        priority: 50,
        converter: (element) => ({
          type: 'bookmark',
          bookmark: {
            url: element.url || element.content,
            caption: []
          }
        }),
        validator: (element) =>
          !!element.url &&
          (!this.options.linkValidation || this.isValidUrl(element.url)),
      },

      // Equations (Priority: HIGH) - No matcher needed for parsed elements
      {
        markdownType: 'equation',
        notionType: 'equation',
        priority: 80,
        converter: (element) => ({
          type: 'equation',
          equation: {
            expression: element.content.trim()
          }
        }),
        validator: (element) => !!element.content && element.content.length > 0,
      },

      // Paragraphs (default, lowest priority)
      {
        markdownType: 'paragraph',
        notionType: 'paragraph',
        priority: 1,
        matcher: () => true, // Catch-all
        converter: (element) => ({
          type: 'paragraph',
          paragraph: {
            rich_text: [this.createRichText(element.content, element.metadata?.formatting)]
          }
        }),
      },
    ];
  }

  private convertElement(element: MarkdownElement): any | null {
    // Find the highest priority rule that matches
    const applicableRules = this.rules
      .filter(rule => this.matchesRule(rule, element))
      .sort((a, b) => b.priority - a.priority);

    if (applicableRules.length === 0) {
      return this.handleUnsupportedElement(element);
    }

    const rule = applicableRules[0];

    // Validate if rule has validator
    if (rule.validator && !rule.validator(element)) {
      return this.handleUnsupportedElement(element);
    }

    // Convert using the rule
    let notionContent = rule.converter(element);

    // Apply post-processor if available
    if (rule.postProcessor) {
      notionContent = rule.postProcessor(notionContent);
    }

    return notionContent;
  }

  private matchesRule(rule: ConversionRule, element: MarkdownElement): boolean {
    // Primary matching: compare element type with rule type
    if (rule.markdownType !== element.type) {
      return false;
    }
    
    // If no matcher provided, just match by type (for parsed elements)
    if (!rule.matcher) {
      return true;
    }
    
    // Secondary matching: use custom matcher if provided
    if (typeof rule.matcher === 'function') {
      return rule.matcher(element.content);
    }
    
    // For regex matchers, test against appropriate content
    if (rule.matcher instanceof RegExp) {
      // For headings, test the level and content
      if (element.type === 'heading') {
        const headingText = '#'.repeat(element.level || 1) + ' ' + element.content;
        return rule.matcher.test(headingText);
      }
      
      // For list items, test with appropriate prefix
      if (element.type === 'list_item') {
        const prefix = element.ordered ? '1. ' : '- ';
        const testText = prefix + element.content;
        return rule.matcher.test(testText);
      }
      
      // For checkboxes, reconstruct original format
      if (element.type === 'checkbox') {
        const checkMark = element.checked ? 'x' : ' ';
        const testText = `- [${checkMark}] ${element.content}`;
        return rule.matcher.test(testText);
      }
      
      // For other elements, test the content directly
      return rule.matcher.test(element.content);
    }
    
    // Fallback: match by type only
    return true;
  }

  private handleUnsupportedElement(element: MarkdownElement): any | null {
    switch (this.options.unsupportedElements) {
      case 'skip':
        return null;
      
      case 'convert_to_text':
        return {
          type: 'paragraph',
          paragraph: {
            rich_text: [this.createRichText(element.content)]
          }
        };
      
      case 'error':
        throw new Error(`Unsupported element type: ${element.type}`);
      
      default:
        return null;
    }
  }

  private convertNotionBlockToMarkdown(block: any): string {
    try {
      switch (block.type) {
        case 'heading_1':
          return `# ${this.extractPlainText(block.heading_1?.rich_text)}`;
        case 'heading_2':
          return `## ${this.extractPlainText(block.heading_2?.rich_text)}`;
        case 'heading_3':
          return `### ${this.extractPlainText(block.heading_3?.rich_text)}`;
        case 'paragraph':
          return this.extractPlainText(block.paragraph?.rich_text);
        case 'code': {
          const language = block.code?.language || '';
          const code = this.extractPlainText(block.code?.rich_text);
          return `\`\`\`${language}\n${code}\n\`\`\``;
        }
        case 'bulleted_list_item':
          return `- ${this.extractPlainText(block.bulleted_list_item?.rich_text)}`;
        case 'numbered_list_item':
          return `1. ${this.extractPlainText(block.numbered_list_item?.rich_text)}`;
        case 'quote':
          return `> ${this.extractPlainText(block.quote?.rich_text)}`;
        case 'to_do': {
          const checked = block.to_do?.checked ? 'x' : ' ';
          return `- [${checked}] ${this.extractPlainText(block.to_do?.rich_text)}`;
        }
        case 'divider':
          return '---';
        case 'image': {
          const url = block.image?.external?.url || block.image?.file?.url || '';
          const caption = this.extractPlainText(block.image?.caption);
          return `![${caption}](${url})`;
        }
        default:
          return '';
      }
    } catch (error) {
      return '';
    }
  }

  private parseMarkdownElements(markdown: string): MarkdownElement[] {
    const lines = markdown.split('\n');
    const elements: MarkdownElement[] = [];
    
    let inCodeBlock = false;
    let inTable = false;
    let inToggle = false;
    let codeBlockLines: string[] = [];
    let codeLanguage = '';
    let codeStartLine = -1;
    let tableLines: string[] = [];
    let tableStartLine = -1;
    let toggleContent: string[] = [];
    let toggleTitle = '';
    let toggleStartLine = -1;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmedLine = line.trim();

      // Handle code blocks
      if (trimmedLine.startsWith('```')) {
        if (!inCodeBlock) {
          inCodeBlock = true;
          codeLanguage = trimmedLine.substring(3).trim();
          codeBlockLines = [];
          codeStartLine = i + 1;
        } else {
          inCodeBlock = false;
          elements.push({
            type: 'code',
            content: codeBlockLines.join('\n'),
            language: codeLanguage,
            metadata: { lineNumber: codeStartLine }
          });
        }
        continue;
      }

      if (inCodeBlock) {
        codeBlockLines.push(line);
        continue;
      }

      // Handle toggle/details blocks
      if (trimmedLine.startsWith('<details>') && this.options.enableToggles) {
        inToggle = true;
        const summaryMatch = trimmedLine.match(/<details>\s*<summary>(.+)<\/summary>/);
        toggleTitle = summaryMatch ? summaryMatch[1] : 'Toggle';
        toggleContent = [];
        toggleStartLine = i + 1;
        continue;
      }

      if (inToggle && trimmedLine === '</details>') {
        inToggle = false;
        elements.push({
          type: 'toggle',
          content: toggleTitle,
          children: this.parseMarkdownElements(toggleContent.join('\n')),
          metadata: { lineNumber: toggleStartLine }
        });
        continue;
      }

      if (inToggle) {
        toggleContent.push(line);
        continue;
      }

      // Handle table detection
      if (trimmedLine.startsWith('|') && trimmedLine.endsWith('|') && this.options.enableTables) {
        if (!inTable) {
          inTable = true;
          tableLines = [];
          tableStartLine = i + 1;
        }
        tableLines.push(trimmedLine);
        continue;
      } else if (inTable) {
        // End of table
        inTable = false;
        const tableElement = this.parseTable(tableLines, tableStartLine);
        if (tableElement) {
          elements.push(tableElement);
        }
        tableLines = [];
      }

      // Skip empty lines
      if (trimmedLine.length === 0) {
        continue;
      }

      // Parse other elements
      elements.push(this.parseLineElement(line, i + 1));
    }

    // Handle unclosed blocks
    if (inTable && tableLines.length > 0) {
      const tableElement = this.parseTable(tableLines, tableStartLine);
      if (tableElement) {
        elements.push(tableElement);
      }
    }

    return elements;
  }

  private parseTable(tableLines: string[], startLine: number): MarkdownElement | null {
    if (tableLines.length < 2) return null;
    
    const headers = tableLines[0].slice(1, -1).split('|').map(h => h.trim());
    const separatorLine = tableLines[1];
    
    // Validate separator line
    if (!separatorLine.match(/^\|[\s]*:?-+:?[\s]*\|/)) {
      return null;
    }
    
    const rows: string[][] = [];
    for (let i = 2; i < tableLines.length; i++) {
      const cells = tableLines[i].slice(1, -1).split('|').map(c => c.trim());
      rows.push(cells);
    }
    
    return {
      type: 'table',
      content: tableLines.join('\n'),
      tableHeaders: headers,
      tableRows: rows,
      metadata: { lineNumber: startLine }
    };
  }

  private parseLineElement(line: string, lineNumber: number): MarkdownElement {
    const trimmed = line.trim();
    const indentLevel = (line.match(/^\s*/)?.[0]?.length || 0) / 2; // Assume 2 spaces per indent

    // Equations (highest priority - detect before other patterns)
    const equationMatch = trimmed.match(/^\$\$(.*)\$\$$/);
    if (equationMatch) {
      return {
        type: 'equation',
        content: equationMatch[1].trim(),
        metadata: { lineNumber, indentLevel }
      };
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      return {
        type: 'heading',
        level: headingMatch[1].length,
        content: headingMatch[2],
        metadata: { lineNumber, indentLevel }
      };
    }

    // Checkboxes
    const checkboxMatch = trimmed.match(/^[\s]*- \[([x ])\] (.+)$/);
    if (checkboxMatch) {
      return {
        type: 'checkbox',
        content: checkboxMatch[2],
        checked: checkboxMatch[1] === 'x',
        metadata: { lineNumber, indentLevel }
      };
    }

    // Enhanced Callouts - detect emoji/icon based callouts and structured formats
    const emojiCalloutMatch = trimmed.match(/^> (💡|⚠️|📝|🔥|💯|⭐|🚨|✅|❌|📋|🎯|🔍) \*\*(.+?)\*\*:\s*(.*)$/u);
    if (emojiCalloutMatch && this.options.enableCallouts) {
      return {
        type: 'callout',
        content: `**${emojiCalloutMatch[2]}**: ${emojiCalloutMatch[3]}`,
        icon: trimmed.match(/^> (💡|⚠️|📝|🔥|💯|⭐|🚨|✅|❌|📋|🎯|🔍)/u)?.[1] || '💡',
        metadata: { lineNumber, indentLevel }
      };
    }

    // Standard callouts - support both formats: > [type] content and :::type content
    const calloutMatch = trimmed.match(/^> \[(\w+)\]\s*(.*)$/) || trimmed.match(/^:::(\w+)\s*(.*)$/);
    if (calloutMatch && this.options.enableCallouts) {
      return {
        type: 'callout',
        content: calloutMatch[2],
        icon: calloutMatch[1],
        metadata: { lineNumber, indentLevel }
      };
    }

    // Toggle/Details
    const toggleMatch = trimmed.match(/^<details>\s*<summary>(.+)<\/summary>/);
    if (toggleMatch && this.options.enableToggles) {
      return {
        type: 'toggle',
        content: toggleMatch[1],
        metadata: { lineNumber, indentLevel }
      };
    }

    // Embed detection (standalone URLs)
    if (this.options.enableEmbeds && this.isEmbeddableUrl(trimmed)) {
      return {
        type: 'embed',
        content: trimmed,
        url: trimmed,
        metadata: { lineNumber, indentLevel }
      };
    }

    // Table rows
    if (trimmed.startsWith('|') && trimmed.endsWith('|') && this.options.enableTables) {
      const cells = trimmed.slice(1, -1).split('|').map(cell => cell.trim());
      return {
        type: 'table_row',
        content: trimmed,
        tableRows: [cells],
        metadata: { lineNumber, indentLevel }
      };
    }

    // Lists with nesting support
    const bulletMatch = trimmed.match(/^[\s]*[-*+] (.+)$/);
    if (bulletMatch) {
      return {
        type: 'list_item',
        content: bulletMatch[1],
        ordered: false,
        level: Math.min(indentLevel, this.options.maxNestingDepth),
        metadata: { lineNumber, indentLevel }
      };
    }

    const numberedMatch = trimmed.match(/^[\s]*\d+\. (.+)$/);
    if (numberedMatch) {
      return {
        type: 'list_item',
        content: numberedMatch[1],
        ordered: true,
        level: Math.min(indentLevel, this.options.maxNestingDepth),
        metadata: { lineNumber, indentLevel }
      };
    }

    // Quotes
    const quoteMatch = trimmed.match(/^> (.+)$/);
    if (quoteMatch) {
      return {
        type: 'quote',
        content: quoteMatch[1],
        metadata: { lineNumber, indentLevel }
      };
    }

    // Dividers
    if (/^[-*_]{3,}$/.test(trimmed)) {
      return {
        type: 'divider',
        content: '',
        metadata: { lineNumber, indentLevel }
      };
    }


    // Video files (must come before regular images)
    const videoMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+\.(mp4|webm|ogg|mov|avi))\)$/i);
    if (videoMatch) {
      return {
        type: 'video',
        content: videoMatch[1],
        alt: videoMatch[1],
        url: videoMatch[2],
        metadata: { lineNumber, indentLevel }
      };
    }

    // Audio files (must come before regular images)
    const audioMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+\.(mp3|wav|ogg|m4a|aac))\)$/i);
    if (audioMatch) {
      return {
        type: 'audio',
        content: audioMatch[1],
        alt: audioMatch[1],
        url: audioMatch[2],
        metadata: { lineNumber, indentLevel }
      };
    }

    // File links (must come before regular links)
    const fileMatch = trimmed.match(/^\[([^\]]+)\]\(([^)]+\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|zip|rar))\)$/i);
    if (fileMatch) {
      return {
        type: 'file',
        content: fileMatch[1],
        filename: fileMatch[1],
        url: fileMatch[2],
        metadata: { lineNumber, indentLevel }
      };
    }

    // Bookmarks (regular HTTP/HTTPS links)
    const bookmarkMatch = trimmed.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (bookmarkMatch) {
      return {
        type: 'bookmark',
        content: bookmarkMatch[1],
        url: bookmarkMatch[2],
        metadata: { lineNumber, indentLevel }
      };
    }

    // Images (regular images, should come after video/audio)
    const imageMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imageMatch) {
      return {
        type: 'image',
        content: imageMatch[1],
        alt: imageMatch[1],
        url: imageMatch[2],
        metadata: { lineNumber, indentLevel }
      };
    }

    // Default to paragraph
    return {
      type: 'paragraph',
      content: trimmed,
      metadata: { lineNumber, indentLevel }
    };
  }

  private isEmbeddableUrl(url: string): boolean {
    const embedPatterns = [
      /^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//,
      /^https?:\/\/(www\.)?twitter\.com\//,
      /^https?:\/\/(www\.)?github\.com\//,
      /^https?:\/\/(www\.)?figma\.com\//,
      /^https?:\/\/(www\.)?notion\.so\//,
      /^https?:\/\/(www\.)?codepen\.io\//,
    ];
    
    return embedPatterns.some(pattern => pattern.test(url));
  }

  private isSupported(element: MarkdownElement): boolean {
    return this.rules.some(rule => this.matchesRule(rule, element));
  }

  private createRichText(content: string, formatting?: any): RichText {
    if (!this.options.preserveFormatting || !formatting) {
      return {
        type: 'text',
        text: { content },
        plain_text: content,
        annotations: {},
      };
    }

    // Parse and apply rich text formatting
    const annotations: any = {};
    
    if (formatting?.bold) annotations.bold = true;
    if (formatting?.italic) annotations.italic = true;
    if (formatting?.code) annotations.code = true;
    if (formatting?.strikethrough) annotations.strikethrough = true;
    if (formatting?.underline) annotations.underline = true;

    const richText: RichText = {
      type: 'text',
      text: { content },
      plain_text: content,
      annotations,
    };

    // Add link if present
    if (formatting?.linkUrl && richText.text) {
      richText.text.link = { url: formatting.linkUrl };
    }

    return richText;
  }

  private parseAdvancedMarkdown(text: string): RichText[] {
    if (!this.options.preserveFormatting) {
      return [this.createRichText(text)];
    }

    const richTextElements: RichText[] = [];
    const currentPos = 0;
    const patterns = [
      { regex: /\*\*([^*]+)\*\*/g, type: 'bold' },
      { regex: /\*([^*]+)\*/g, type: 'italic' },
      { regex: /`([^`]+)`/g, type: 'code' },
      { regex: /~~([^~]+)~~/g, type: 'strikethrough' },
      { regex: /__([^_]+)__/g, type: 'underline' },
      { regex: /\[([^\]]+)\]\(([^)]+)\)/g, type: 'link' },
    ];

    // For simplicity in this implementation, return basic rich text
    // In a production version, you'd implement full markdown parsing
    return [this.createRichText(text)];
  }

  private getCalloutIcon(type?: string): string {
    const iconMap: { [key: string]: string } = {
      'note': '📝',
      'info': 'ℹ️',
      'tip': '💡',
      'warning': '⚠️',
      'danger': '🚨',
      'error': '❌',
      'success': '✅',
      'question': '❓',
    };
    
    return iconMap[type?.toLowerCase() || ''] || this.options.defaultCalloutIcon;
  }

  private isValidUrl(url: string): boolean {
    if (!this.options.linkValidation) return true;
    if (!this.options.urlPattern) return true;

    try {
      new URL(url);
      return this.options.urlPattern.test(url);
    } catch {
      return false;
    }
  }

  /**
   * Check if a URL is a valid video URL
   */
  private isValidVideoUrl(url: string): boolean {
    if (!this.isValidUrl(url)) return false;

    const videoExtensions = ['.mp4', '.webm', '.ogg', '.mov', '.avi', '.mkv'];
    const lowercaseUrl = url.toLowerCase();

    // Check for direct video file URLs
    if (videoExtensions.some(ext => lowercaseUrl.includes(ext))) {
      return true;
    }

    // Check for common video platforms
    const videoPlatforms = [
      'youtube.com', 'youtu.be', 'vimeo.com', 'dailymotion.com',
      'twitch.tv', 'streamable.com', 'wistia.com'
    ];

    return videoPlatforms.some(platform => lowercaseUrl.includes(platform));
  }

  private extractPlainText(richText: RichText[] = []): string {
    return richText
      .map(item => item.plain_text || item.text?.content || '')
      .join('');
  }

  /**
   * Get default conversion options
   */
  public static getDefaultOptions(): ConversionOptions {
    return { ...this.DEFAULT_OPTIONS };
  }

  /**
   * Create a conversion mapping with custom rules
   */
  public static withCustomRules(
    customRules: ConversionRule[],
    options: Partial<ConversionOptions> = {}
  ): ConversionMapping {
    const mapping = new ConversionMapping(options);
    mapping.rules = [...customRules, ...mapping.rules].sort((a, b) => b.priority - a.priority);
    return mapping;
  }

  /**
   * Add a custom conversion rule
   */
  public addCustomRule(rule: ConversionRule): void {
    this.rules.push(rule);
    this.rules.sort((a, b) => b.priority - a.priority);
  }

  /**
   * Remove rules by type
   */
  public removeRulesByType(markdownType: string): void {
    this.rules = this.rules.filter(rule => rule.markdownType !== markdownType);
  }

  /**
   * Get all supported markdown types
   */
  public getSupportedTypes(): string[] {
    return [...new Set(this.rules.map(rule => rule.markdownType))];
  }

  /**
   * Validate conversion options
   */
  public static validateOptions(options: Partial<ConversionOptions>): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    if (options.maxCodeBlockLength !== undefined && options.maxCodeBlockLength <= 0) {
      errors.push('maxCodeBlockLength must be positive');
    }
    
    if (options.maxTableWidth !== undefined && (options.maxTableWidth <= 0 || options.maxTableWidth > 50)) {
      errors.push('maxTableWidth must be between 1 and 50');
    }
    
    if (options.maxNestingDepth !== undefined && (options.maxNestingDepth <= 0 || options.maxNestingDepth > 10)) {
      errors.push('maxNestingDepth must be between 1 and 10');
    }
    
    if (options.urlPattern !== undefined && !(options.urlPattern instanceof RegExp)) {
      errors.push('urlPattern must be a RegExp object');
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Get conversion preview without actually converting
   */
  public previewConversion(markdown: string): {
    elements: MarkdownElement[];
    supportedElements: number;
    unsupportedElements: number;
    estimatedBlocks: number;
    warnings: string[];
  } {
    const elements = this.parseMarkdownElements(markdown);
    const warnings: string[] = [];
    let estimatedBlocks = 0;
    let supportedElements = 0;
    
    elements.forEach(element => {
      if (this.isSupported(element)) {
        supportedElements++;
        // Some elements (like tables) create multiple blocks
        if (element.type === 'table') {
          estimatedBlocks += 1 + (element.tableRows?.length || 0); // Table + rows
        } else {
          estimatedBlocks++;
        }
        
        // Add warnings for potentially problematic elements
        if (element.type === 'code' && element.content.length > this.options.maxCodeBlockLength) {
          warnings.push(`Code block at line ${element.metadata?.lineNumber} exceeds maximum length`);
        }
        
        if (element.type === 'table' && (element.tableHeaders?.length || 0) > this.options.maxTableWidth) {
          warnings.push(`Table at line ${element.metadata?.lineNumber} exceeds maximum width`);
        }
        
        if (element.level && element.level > this.options.maxNestingDepth) {
          warnings.push(`Element at line ${element.metadata?.lineNumber} exceeds maximum nesting depth`);
        }
      }
    });
    
    return {
      elements,
      supportedElements,
      unsupportedElements: elements.length - supportedElements,
      estimatedBlocks,
      warnings
    };
  }

  /**
   * Optimize markdown for better Notion conversion
   */
  public optimizeMarkdown(markdown: string): {
    optimizedMarkdown: string;
    changes: string[];
  } {
    const changes: string[] = [];
    let optimized = markdown;
    
    // Fix common issues
    
    // 1. Normalize heading spacing
    optimized = optimized.replace(/^(#{1,6})([^\s])/gm, (match, hashes, content) => {
      changes.push(`Added space after heading markers`);
      return `${hashes} ${content}`;
    });
    
    // 2. Fix list spacing
    optimized = optimized.replace(/^(\s*)[-*+]([^\s])/gm, (match, indent, content) => {
      changes.push(`Added space after list markers`);
      return `${indent}- ${content}`;
    });
    
    // 3. Fix table formatting
    if (this.options.enableTables) {
      const tableRegex = /^\|(.*)\|$/gm;
      optimized = optimized.replace(tableRegex, (match) => {
        const cells = match.slice(1, -1).split('|').map(cell => cell.trim());
        if (cells.length > this.options.maxTableWidth) {
          changes.push(`Truncated table to maximum width of ${this.options.maxTableWidth}`);
          return `|${cells.slice(0, this.options.maxTableWidth).join('|')}|`;
        }
        return match;
      });
    }
    
    // 4. Truncate very long code blocks
    optimized = optimized.replace(/```([\s\S]*?)```/g, (match, content) => {
      if (content.length > this.options.maxCodeBlockLength) {
        changes.push(`Truncated code block to maximum length of ${this.options.maxCodeBlockLength}`);
        const language = content.split('\n')[0] || '';
        const code = content.substring(language.length).trim();
        const truncated = code.substring(0, this.options.maxCodeBlockLength - 100) + '\n\n... (truncated)';
        return `\`\`\`${language}\n${truncated}\n\`\`\``;
      }
      return match;
    });
    
    return {
      optimizedMarkdown: optimized,
      changes
    };
  }

  /**
   * Extract metadata from markdown
   */
  public extractMetadata(markdown: string): {
    wordCount: number;
    characterCount: number;
    lineCount: number;
    headingCount: number;
    codeBlockCount: number;
    imageCount: number;
    linkCount: number;
    listItemCount: number;
    estimatedReadingTime: number; // in minutes
  } {
    const lines = markdown.split('\n');
    const words = markdown.match(/\b\w+\b/g) || [];
    
    const headings = (markdown.match(/^#{1,6}\s+.+$/gm) || []).length;
    const codeBlocks = (markdown.match(/```[\s\S]*?```/g) || []).length;
    const images = (markdown.match(/!\[[^\]]*\]\([^)]+\)/g) || []).length;
    const links = (markdown.match(/\[[^\]]+\]\([^)]+\)/g) || []).length;
    const listItems = (markdown.match(/^\s*[-*+]\s+.+$/gm) || []).length;
    
    return {
      wordCount: words.length,
      characterCount: markdown.length,
      lineCount: lines.length,
      headingCount: headings,
      codeBlockCount: codeBlocks,
      imageCount: images,
      linkCount: links,
      listItemCount: listItems,
      estimatedReadingTime: Math.ceil(words.length / 200), // Average reading speed
    };
  }

}

/**
 * Utility functions for conversion mapping
 */
export class ConversionUtils {
  /**
   * Detect markdown dialect/flavor
   */
  public static detectMarkdownFlavor(markdown: string): {
    flavor: 'standard' | 'github' | 'commonmark' | 'extended';
    confidence: number;
    features: string[];
  } {
    const features: string[] = [];
    let score = 0;
    
    // Check for GitHub-specific features
    if (/```[\w]*\n[\s\S]*?```/.test(markdown)) {
      features.push('fenced-code-blocks');
      score += 10;
    }
    
    if (/\|.+\|/.test(markdown)) {
      features.push('tables');
      score += 15;
    }
    
    if (/- \[[x ]\]/.test(markdown)) {
      features.push('task-lists');
      score += 15;
    }
    
    if (/~~.+~~/.test(markdown)) {
      features.push('strikethrough');
      score += 5;
    }
    
    if (/:([\w+\-_]+):/.test(markdown)) {
      features.push('emoji-shortcodes');
      score += 10;
    }
    
    if (/<details>/.test(markdown)) {
      features.push('html-details');
      score += 10;
    }
    
    // Extended features
    if (/:::/.test(markdown) || /> \[\w+\]/.test(markdown)) {
      features.push('admonitions');
      score += 20;
    }
    
    let flavor: 'standard' | 'github' | 'commonmark' | 'extended' = 'standard';
    
    if (score >= 30) {
      flavor = 'extended';
    } else if (score >= 20) {
      flavor = 'github';
    } else if (score >= 10) {
      flavor = 'commonmark';
    }
    
    return {
      flavor,
      confidence: Math.min(score / 50, 1),
      features
    };
  }
  
  /**
   * Sanitize markdown for safer processing
   */
  public static sanitizeMarkdown(markdown: string): string {
    // Remove potentially dangerous HTML
    let sanitized = markdown.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
    sanitized = sanitized.replace(/<iframe[^>]*>[\s\S]*?<\/iframe>/gi, '');
    sanitized = sanitized.replace(/javascript:/gi, '');
    sanitized = sanitized.replace(/on\w+\s*=/gi, '');
    
    // Normalize line endings
    sanitized = sanitized.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    
    // Remove BOM if present
    sanitized = sanitized.replace(/^\uFEFF/, '');
    
    return sanitized;
  }
  
  /**
   * Split large markdown into chunks
   */
  public static chunkMarkdown(markdown: string, maxChunkSize: number = 50000): {
    chunks: string[];
    metadata: { chunkIndex: number; size: number; elements: number }[];
  } {
    const chunks: string[] = [];
    const metadata: { chunkIndex: number; size: number; elements: number }[] = [];
    
    if (markdown.length <= maxChunkSize) {
      return {
        chunks: [markdown],
        metadata: [{ chunkIndex: 0, size: markdown.length, elements: 1 }]
      };
    }
    
    const lines = markdown.split('\n');
    let currentChunk = '';
    let chunkIndex = 0;
    
    for (const line of lines) {
      if (currentChunk.length + line.length + 1 > maxChunkSize && currentChunk.length > 0) {
        chunks.push(currentChunk.trim());
        metadata.push({
          chunkIndex,
          size: currentChunk.length,
          elements: currentChunk.split('\n').length
        });
        currentChunk = line + '\n';
        chunkIndex++;
      } else {
        currentChunk += line + '\n';
      }
    }
    
    if (currentChunk.trim().length > 0) {
      chunks.push(currentChunk.trim());
      metadata.push({
        chunkIndex,
        size: currentChunk.length,
        elements: currentChunk.split('\n').length
      });
    }
    
    return { chunks, metadata };
  }
  
  /**
   * Merge conversion results from multiple chunks
   */
  public static mergeConversionResults(results: ConversionResult[]): ConversionResult {
    const merged: ConversionResult = {
      success: true,
      notionBlocks: [],
      errors: [],
      warnings: [],
      statistics: {
        totalElements: 0,
        converted: 0,
        skipped: 0,
        failed: 0
      }
    };
    
    results.forEach(result => {
      merged.success = merged.success && result.success;
      merged.notionBlocks.push(...result.notionBlocks);
      merged.errors.push(...result.errors);
      merged.warnings.push(...result.warnings);
      merged.statistics.totalElements += result.statistics.totalElements;
      merged.statistics.converted += result.statistics.converted;
      merged.statistics.skipped += result.statistics.skipped;
      merged.statistics.failed += result.statistics.failed;
    });
    
    return merged;
  }
}

export default ConversionMapping;