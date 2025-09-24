/**
 * Block Converter Service
 * 
 * Converts between markdown elements and Notion blocks using conversion mapping rules
 */

import { MarkdownElement, ConversionMapping, ConversionOptions, ConversionResult } from '../../core/models/conversion-mapping.js';
import { NotionBlock, RichText } from '../../core/models/notion-block.js';

export interface ConversionContext {
  preserveFormatting: boolean;
  strictMode: boolean;
  sourceFile?: string;
  targetPageId?: string;
  customMappings?: CustomBlockMappings;
}

export interface CustomBlockMappings {
  [markdownType: string]: (element: MarkdownElement) => any;
}

export interface BlockConversionResult {
  success: boolean;
  notionBlocks: any[];
  originalElements: MarkdownElement[];
  errors: ConversionError[];
  warnings: ConversionWarning[];
  metadata: {
    totalElementsProcessed: number;
    blocksCreated: number;
    conversionTime: number;
    conversionRatio: number; // Successfully converted / total elements
  };
}

export interface ConversionError {
  elementIndex: number;
  element: MarkdownElement;
  error: string;
  severity: 'error' | 'warning';
  suggestion?: string;
}

export interface ConversionWarning extends ConversionError {
  severity: 'warning';
}

export interface RichTextOptions {
  preserveFormatting?: boolean;
  parseLinks?: boolean;
  parseInlineCode?: boolean;
  maxLength?: number;
}

export class BlockConverterService {
  private conversionMapping: ConversionMapping;
  private context: ConversionContext;

  constructor(
    conversionOptions: Partial<ConversionOptions> = {},
    context: Partial<ConversionContext> = {}
  ) {
    this.conversionMapping = new ConversionMapping(conversionOptions);
    this.context = {
      preserveFormatting: true,
      strictMode: false,
      ...context,
    };
  }

  /**
   * Convert markdown elements to Notion blocks
   */
  public convertToNotionBlocks(elements: MarkdownElement[]): BlockConversionResult {
    const startTime = Date.now();
    
    const result: BlockConversionResult = {
      success: true,
      notionBlocks: [],
      originalElements: elements,
      errors: [],
      warnings: [],
      metadata: {
        totalElementsProcessed: elements.length,
        blocksCreated: 0,
        conversionTime: 0,
        conversionRatio: 0,
      },
    };

    try {
      // Use the conversion mapping to convert elements
      const mappingResult = this.conversionMapping.convertToNotion(elements);
      
      result.notionBlocks = mappingResult.notionBlocks;
      result.errors = mappingResult.errors.map(err => ({
        elementIndex: -1, // Will be updated if we can match elements
        element: err.element || {} as MarkdownElement,
        error: err.message,
        severity: err.severity,
        suggestion: (err as any).suggestion,
      }));
      
      result.warnings = mappingResult.warnings.map(warn => ({
        elementIndex: -1,
        element: warn.element || {} as MarkdownElement,
        error: warn.message,
        severity: 'warning',
        suggestion: (warn as any).suggestion,
      }));

      result.metadata.blocksCreated = mappingResult.notionBlocks.length;
      result.success = mappingResult.success;
      
      // Apply custom mappings if provided
      if (this.context.customMappings) {
        this.applyCustomMappings(elements, result);
      }

      // Post-process blocks
      result.notionBlocks = this.postProcessBlocks(result.notionBlocks);

    } catch (error) {
      result.success = false;
      result.errors.push({
        elementIndex: -1,
        element: {} as MarkdownElement,
        error: `Conversion failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        severity: 'error',
      });
    }

    result.metadata.conversionTime = Date.now() - startTime;
    result.metadata.conversionRatio = result.metadata.totalElementsProcessed > 0 
      ? result.metadata.blocksCreated / result.metadata.totalElementsProcessed 
      : 0;

    return result;
  }

  /**
   * Convert Notion blocks back to markdown elements
   */
  public convertToMarkdownElements(notionBlocks: any[]): MarkdownElement[] {
    const elements: MarkdownElement[] = [];

    notionBlocks.forEach((block, index) => {
      try {
        const element = this.convertNotionBlockToMarkdownElement(block, index + 1);
        if (element) {
          elements.push(element);
        }
      } catch (error) {
        // Skip blocks that can't be converted
        console.warn(`Failed to convert block at index ${index}:`, error);
      }
    });

    return elements;
  }

  /**
   * Convert a single markdown element to a Notion block
   */
  public convertSingleElement(element: MarkdownElement): any | null {
    const result = this.convertToNotionBlocks([element]);
    return result.notionBlocks.length > 0 ? result.notionBlocks[0] : null;
  }

  /**
   * Convert markdown text to rich text format for Notion
   */
  public convertToRichText(text: string, options: RichTextOptions = {}): RichText[] {
    const opts: Required<RichTextOptions> = {
      preserveFormatting: true,
      parseLinks: true,
      parseInlineCode: true,
      maxLength: 2000,
      ...options,
    };

    if (text.length > opts.maxLength) {
      text = text.substring(0, opts.maxLength);
    }

    if (!opts.preserveFormatting) {
      return [{
        type: 'text',
        text: { content: text },
        plain_text: text,
      }];
    }

    return this.parseRichText(text, opts);
  }

  /**
   * Convert rich text back to plain markdown
   */
  public convertFromRichText(richText: RichText[]): string {
    return richText.map(rt => {
      let text = rt.text?.content || rt.plain_text || '';
      
      if (rt.annotations) {
        if (rt.annotations.bold) text = `**${text}**`;
        if (rt.annotations.italic) text = `*${text}*`;
        if (rt.annotations.code) text = `\`${text}\``;
        if (rt.annotations.strikethrough) text = `~~${text}~~`;
      }
      
      if (rt.text?.link) {
        text = `[${text}](${rt.text.link.url})`;
      }
      
      return text;
    }).join('');
  }

  /**
   * Validate that a Notion block is properly formatted
   */
  public validateNotionBlock(block: any): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check required fields
    if (!block.type) {
      errors.push('Block is missing required "type" field');
    }

    if (!block[block.type]) {
      errors.push(`Block is missing content for type "${block.type}"`);
    }

    // Validate specific block types
    switch (block.type) {
      case 'paragraph':
      case 'heading_1':
      case 'heading_2':
      case 'heading_3':
        this.validateRichTextBlock(block, errors, warnings);
        break;
      
      case 'code':
        this.validateCodeBlock(block, errors, warnings);
        break;
      
      case 'image':
        this.validateImageBlock(block, errors, warnings);
        break;
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Optimize blocks for better Notion performance
   */
  public optimizeBlocks(blocks: any[]): any[] {
    return blocks
      .filter(block => this.isValidBlock(block))
      .map(block => this.optimizeBlock(block))
      .filter(block => !this.isEmpty(block));
  }

  /**
   * Merge consecutive text blocks of the same type
   */
  public mergeConsecutiveBlocks(blocks: any[]): any[] {
    const merged: any[] = [];
    let currentBlock: any = null;

    for (const block of blocks) {
      if (this.canMergeWithPrevious(currentBlock, block)) {
        currentBlock = this.mergeBlocks(currentBlock, block);
      } else {
        if (currentBlock) {
          merged.push(currentBlock);
        }
        currentBlock = { ...block };
      }
    }

    if (currentBlock) {
      merged.push(currentBlock);
    }

    return merged;
  }

  /**
   * Split large blocks that exceed Notion's limits
   */
  public splitLargeBlocks(blocks: any[]): any[] {
    const split: any[] = [];

    for (const block of blocks) {
      if (this.exceedsNotionLimits(block)) {
        split.push(...this.splitBlock(block));
      } else {
        split.push(block);
      }
    }

    return split;
  }

  private applyCustomMappings(elements: MarkdownElement[], result: BlockConversionResult): void {
    if (!this.context.customMappings) return;

    elements.forEach((element, index) => {
      const customMapping = this.context.customMappings![element.type];
      if (customMapping) {
        try {
          const customBlock = customMapping(element);
          if (customBlock && result.notionBlocks[index]) {
            result.notionBlocks[index] = { ...result.notionBlocks[index], ...customBlock };
          }
        } catch (error) {
          result.warnings.push({
            elementIndex: index,
            element,
            error: `Custom mapping failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
            severity: 'warning',
          });
        }
      }
    });
  }

  private postProcessBlocks(blocks: any[]): any[] {
    return blocks
      .map(block => this.cleanupBlock(block))
      .filter(block => block && !this.isEmpty(block));
  }

  private convertNotionBlockToMarkdownElement(block: any, lineNumber: number): MarkdownElement | null {
    const baseElement: Partial<MarkdownElement> = {
      metadata: { lineNumber },
    };

    try {
      switch (block.type) {
        case 'paragraph':
          return {
            ...baseElement,
            type: 'paragraph',
            content: this.extractPlainText(block.paragraph?.rich_text || []),
          } as MarkdownElement;

        case 'heading_1':
          return {
            ...baseElement,
            type: 'heading',
            level: 1,
            content: this.extractPlainText(block.heading_1?.rich_text || []),
          } as MarkdownElement;

        case 'heading_2':
          return {
            ...baseElement,
            type: 'heading',
            level: 2,
            content: this.extractPlainText(block.heading_2?.rich_text || []),
          } as MarkdownElement;

        case 'heading_3':
          return {
            ...baseElement,
            type: 'heading',
            level: 3,
            content: this.extractPlainText(block.heading_3?.rich_text || []),
          } as MarkdownElement;

        case 'code':
          return {
            ...baseElement,
            type: 'code',
            content: this.extractPlainText(block.code?.rich_text || []),
            language: block.code?.language || '',
          } as MarkdownElement;

        case 'bulleted_list_item':
          return {
            ...baseElement,
            type: 'list_item',
            content: this.extractPlainText(block.bulleted_list_item?.rich_text || []),
            ordered: false,
          } as MarkdownElement;

        case 'numbered_list_item':
          return {
            ...baseElement,
            type: 'list_item',
            content: this.extractPlainText(block.numbered_list_item?.rich_text || []),
            ordered: true,
          } as MarkdownElement;

        case 'quote':
          return {
            ...baseElement,
            type: 'quote',
            content: this.extractPlainText(block.quote?.rich_text || []),
          } as MarkdownElement;

        case 'to_do':
          return {
            ...baseElement,
            type: 'checkbox',
            content: this.extractPlainText(block.to_do?.rich_text || []),
            checked: block.to_do?.checked || false,
          } as MarkdownElement;

        case 'divider':
          return {
            ...baseElement,
            type: 'divider',
            content: '',
          } as MarkdownElement;

        case 'image':
          return {
            ...baseElement,
            type: 'image',
            content: this.extractPlainText(block.image?.caption || []),
            url: block.image?.external?.url || block.image?.file?.url || '',
            alt: this.extractPlainText(block.image?.caption || []),
          } as MarkdownElement;

        default:
          return null;
      }
    } catch (error) {
      return null;
    }
  }

  private parseRichText(text: string, options: Required<RichTextOptions>): RichText[] {
    const richText: RichText[] = [];
    const currentPos = 0;

    // Simple parsing for common markdown formatting
    const patterns = [
      { regex: /\*\*(.*?)\*\*/g, annotation: 'bold' },
      { regex: /\*(.*?)\*/g, annotation: 'italic' },
      { regex: /`(.*?)`/g, annotation: 'code' },
      { regex: /~~(.*?)~~/g, annotation: 'strikethrough' },
    ];

    if (options.parseLinks) {
      patterns.push({ regex: /\[([^\]]*)\]\(([^)]+)\)/g, annotation: 'link' });
    }

    // For simplicity, just return plain text for now
    // In a full implementation, you'd parse the markdown formatting
    richText.push({
      type: 'text',
      text: { content: text },
      plain_text: text,
    });

    return richText;
  }

  private extractPlainText(richText: RichText[]): string {
    return richText
      .map(rt => rt.plain_text || rt.text?.content || '')
      .join('');
  }

  private validateRichTextBlock(block: any, errors: string[], warnings: string[]): void {
    const content = block[block.type];
    if (!content?.rich_text || !Array.isArray(content.rich_text)) {
      errors.push(`${block.type} block is missing valid rich_text array`);
      return;
    }

    const textLength = this.extractPlainText(content.rich_text).length;
    if (textLength > 2000) {
      warnings.push(`${block.type} block exceeds recommended length (${textLength} > 2000 chars)`);
    }
  }

  private validateCodeBlock(block: any, errors: string[], warnings: string[]): void {
    if (!block.code?.rich_text) {
      errors.push('Code block is missing rich_text content');
      return;
    }

    const codeLength = this.extractPlainText(block.code.rich_text).length;
    if (codeLength > 2000) {
      warnings.push(`Code block is very long (${codeLength} chars) and may not display well in Notion`);
    }
  }

  private validateImageBlock(block: any, errors: string[], warnings: string[]): void {
    if (!block.image?.external?.url && !block.image?.file?.url) {
      errors.push('Image block is missing URL');
    }
  }

  private isValidBlock(block: any): boolean {
    return block && block.type && block[block.type];
  }

  private optimizeBlock(block: any): any {
    // Remove empty rich text elements
    if (block[block.type]?.rich_text) {
      block[block.type].rich_text = block[block.type].rich_text.filter(
        (rt: RichText) => rt.plain_text?.trim() || rt.text?.content?.trim()
      );
    }

    return block;
  }

  private isEmpty(block: any): boolean {
    if (!block || !block[block.type]) return true;
    
    const content = block[block.type];
    
    if (content.rich_text) {
      const text = this.extractPlainText(content.rich_text).trim();
      return text.length === 0;
    }
    
    return false;
  }

  private cleanupBlock(block: any): any {
    // Remove null/undefined properties
    const cleaned = { ...block };
    Object.keys(cleaned).forEach(key => {
      if (cleaned[key] === null || cleaned[key] === undefined) {
        delete cleaned[key];
      }
    });

    return cleaned;
  }

  private canMergeWithPrevious(current: any, next: any): boolean {
    if (!current || !next) return false;
    if (current.type !== next.type) return false;
    if (current.type !== 'paragraph') return false; // Only merge paragraphs
    
    return true;
  }

  private mergeBlocks(first: any, second: any): any {
    if (first.type === 'paragraph' && second.type === 'paragraph') {
      return {
        ...first,
        paragraph: {
          ...first.paragraph,
          rich_text: [
            ...first.paragraph.rich_text,
            {
              type: 'text',
              text: { content: '\n' },
              plain_text: '\n',
            },
            ...second.paragraph.rich_text,
          ],
        },
      };
    }
    
    return first;
  }

  private exceedsNotionLimits(block: any): boolean {
    if (block[block.type]?.rich_text) {
      const textLength = this.extractPlainText(block[block.type].rich_text).length;
      return textLength > 2000;
    }
    
    return false;
  }

  private splitBlock(block: any): any[] {
    // For simplicity, just return the original block
    // In a full implementation, you'd split large blocks
    return [block];
  }

  /**
   * Create a converter with specific settings
   */
  public static createDefault(): BlockConverterService {
    return new BlockConverterService();
  }

  /**
   * Create a strict converter
   */
  public static createStrict(): BlockConverterService {
    return new BlockConverterService(
      { strictMode: true, unsupportedElements: 'error' },
      { strictMode: true }
    );
  }

  /**
   * Create a permissive converter
   */
  public static createPermissive(): BlockConverterService {
    return new BlockConverterService(
      { strictMode: false, unsupportedElements: 'convert_to_text' },
      { strictMode: false }
    );
  }
}

export default BlockConverterService;