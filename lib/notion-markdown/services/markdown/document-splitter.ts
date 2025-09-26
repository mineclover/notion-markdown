/**
 * Document Splitter Service
 *
 * Intelligently splits large markdown documents to respect Notion's 100-block limit
 * while maintaining logical structure and readability
 */

import { MarkdownFile } from '../../core/models/markdown-file.js';
import { MarkdownElement } from '../../core/models/conversion-mapping.js';
import { MarkdownParserService } from './parser.js';
import { Logger } from '../../core/utils/logger.js';

export interface SplitOptions {
  maxBlocksPerChunk: number; // Default: 90 (留 10개 블록 여유)
  preserveHeadings: boolean; // Keep heading hierarchies intact
  preserveCodeBlocks: boolean; // Don't split code blocks
  preserveListItems: boolean; // Keep list items together when possible
  includeNavigation: boolean; // Add navigation links between chunks
  chunkNaming: 'sequential' | 'heading-based' | 'custom';
  customNamer?: (chunkIndex: number, firstHeading?: string) => string;
}

export interface DocumentChunk {
  index: number;
  title: string;
  content: string;
  elements: MarkdownElement[];
  estimatedBlocks: number;
  frontmatter?: Record<string, any>;
  navigation?: {
    previous?: string;
    next?: string;
    parent?: string;
  };
}

export interface SplitResult {
  success: boolean;
  originalBlocks: number;
  chunks: DocumentChunk[];
  totalChunks: number;
  errors: string[];
  warnings: string[];
  metadata: {
    splitStrategy: string;
    preservedStructure: boolean;
    navigationAdded: boolean;
  };
}

export class DocumentSplitterService {
  private static readonly DEFAULT_OPTIONS: Required<SplitOptions> = {
    maxBlocksPerChunk: 90,
    preserveHeadings: true,
    preserveCodeBlocks: true,
    preserveListItems: true,
    includeNavigation: true,
    chunkNaming: 'heading-based',
    customNamer: (chunkIndex: number, firstHeading?: string) =>
      firstHeading ? `${firstHeading}` : `Chunk ${chunkIndex + 1}`,
  };

  private logger: Logger;
  private parser: MarkdownParserService;

  constructor(logger?: Logger) {
    this.logger = logger || Logger.getInstance();
    this.parser = MarkdownParserService.createDefault();
  }

  /**
   * Split a markdown file into multiple chunks
   */
  public splitDocument(
    file: MarkdownFile,
    options: Partial<SplitOptions> = {}
  ): SplitResult {
    const mergedOptions = { ...DocumentSplitterService.DEFAULT_OPTIONS, ...options };

    this.logger.info('Starting document splitting', {
      fileName: file.metadata.fileName,
      maxBlocksPerChunk: mergedOptions.maxBlocksPerChunk
    });

    try {
      const parseResult = this.parser.parseFile(file);

      if (!parseResult.success) {
        return {
          success: false,
          originalBlocks: 0,
          chunks: [],
          totalChunks: 0,
          errors: parseResult.errors.map(e => e.message),
          warnings: parseResult.warnings.map(w => w.message),
          metadata: {
            splitStrategy: 'none',
            preservedStructure: false,
            navigationAdded: false,
          }
        };
      }

      const estimatedBlocks = this.estimateNotionBlocks(parseResult.elements);

      if (estimatedBlocks <= mergedOptions.maxBlocksPerChunk) {
        this.logger.info('Document does not need splitting', {
          estimatedBlocks,
          maxBlocks: mergedOptions.maxBlocksPerChunk
        });

        return {
          success: true,
          originalBlocks: estimatedBlocks,
          chunks: [{
            index: 0,
            title: parseResult.metadata?.title || file.metadata.fileName,
            content: file.content,
            elements: parseResult.elements,
            estimatedBlocks,
            frontmatter: parseResult.metadata?.frontmatter,
          }],
          totalChunks: 1,
          errors: [],
          warnings: [],
          metadata: {
            splitStrategy: 'none',
            preservedStructure: true,
            navigationAdded: false,
          }
        };
      }

      // Perform intelligent splitting
      const chunks = this.performSplit(parseResult.elements, parseResult.metadata?.frontmatter, mergedOptions);

      // Add navigation if requested
      if (mergedOptions.includeNavigation && chunks.length > 1) {
        this.addNavigation(chunks);
      }

      return {
        success: true,
        originalBlocks: estimatedBlocks,
        chunks,
        totalChunks: chunks.length,
        errors: [],
        warnings: chunks.length > 5 ? ['Document split into many chunks - consider restructuring'] : [],
        metadata: {
          splitStrategy: this.determineSplitStrategy(parseResult.elements, mergedOptions),
          preservedStructure: mergedOptions.preserveHeadings,
          navigationAdded: mergedOptions.includeNavigation && chunks.length > 1,
        }
      };

    } catch (error) {
      this.logger.error('Document splitting failed', error as Error);
      return {
        success: false,
        originalBlocks: 0,
        chunks: [],
        totalChunks: 0,
        errors: [error instanceof Error ? error.message : 'Unknown splitting error'],
        warnings: [],
        metadata: {
          splitStrategy: 'failed',
          preservedStructure: false,
          navigationAdded: false,
        }
      };
    }
  }

  /**
   * Estimate how many Notion blocks this markdown will create
   */
  private estimateNotionBlocks(elements: MarkdownElement[]): number {
    let blockCount = 0;

    for (const element of elements) {
      switch (element.type) {
        case 'heading':
          blockCount += 1;
          break;
        case 'paragraph':
          blockCount += 1;
          break;
        case 'code':
          blockCount += 1; // Code blocks are single blocks in Notion
          break;
        case 'list_item':
          blockCount += 1;
          break;
        case 'checkbox':
          blockCount += 1;
          break;
        case 'quote':
          blockCount += 1;
          break;
        case 'divider':
          blockCount += 1;
          break;
        case 'image':
          blockCount += 1;
          break;
        case 'table': {
          // Tables can be complex - estimate based on rows
          const tableContent = element.content || '';
          const rows = tableContent.split('\n').filter(line => line.includes('|'));
          blockCount += Math.max(1, rows.length);
          break;
        }
        default:
          blockCount += 1;
      }
    }

    return blockCount;
  }

  /**
   * Perform the actual splitting based on strategy
   */
  private performSplit(
    elements: MarkdownElement[],
    frontmatter: Record<string, any> | undefined,
    options: Required<SplitOptions>
  ): DocumentChunk[] {
    const chunks: DocumentChunk[] = [];
    let currentChunk: MarkdownElement[] = [];
    let currentBlocks = 0;
    let chunkIndex = 0;

    // Find major heading breaks for intelligent splitting
    const majorBreaks = this.findMajorBreaks(elements);
    const breakIndex = 0;

    for (let i = 0; i < elements.length; i++) {
      const element = elements[i];
      const elementBlocks = this.estimateNotionBlocks([element]);

      // Check if we're at a major break point
      const isAtMajorBreak = majorBreaks.includes(i);

      // Check if adding this element would exceed the limit
      const wouldExceedLimit = currentBlocks + elementBlocks > options.maxBlocksPerChunk;

      // Should we create a new chunk?
      const shouldSplit = wouldExceedLimit && currentChunk.length > 0 &&
        (isAtMajorBreak || !this.shouldKeepTogether(element, options));

      if (shouldSplit) {
        // Finalize current chunk
        const chunk = this.createChunk(currentChunk, chunkIndex, frontmatter, options);
        chunks.push(chunk);

        // Start new chunk
        currentChunk = [element];
        currentBlocks = elementBlocks;
        chunkIndex++;
      } else {
        currentChunk.push(element);
        currentBlocks += elementBlocks;
      }
    }

    // Add final chunk if it has content
    if (currentChunk.length > 0) {
      const chunk = this.createChunk(currentChunk, chunkIndex, frontmatter, options);
      chunks.push(chunk);
    }

    return chunks;
  }

  /**
   * Find logical break points in the document
   */
  private findMajorBreaks(elements: MarkdownElement[]): number[] {
    const breaks: number[] = [];

    for (let i = 0; i < elements.length; i++) {
      const element = elements[i];

      // Major headings (H1, H2) are good break points
      if (element.type === 'heading' && (element.level === 1 || element.level === 2)) {
        breaks.push(i);
      }

      // Horizontal rules are explicit break points
      if (element.type === 'divider') {
        breaks.push(i + 1); // Break after the divider
      }
    }

    return breaks;
  }

  /**
   * Determine if an element should be kept together with the previous elements
   */
  private shouldKeepTogether(element: MarkdownElement, options: Required<SplitOptions>): boolean {
    // Code blocks should not be split
    if (options.preserveCodeBlocks && element.type === 'code') {
      return true;
    }

    // List items should stay with their lists when possible
    if (options.preserveListItems && element.type === 'list_item') {
      return true;
    }

    // Don't break immediately after a heading
    if (element.type === 'heading') {
      return false; // Headings can start new chunks
    }

    return false;
  }

  /**
   * Create a document chunk from elements
   */
  private createChunk(
    elements: MarkdownElement[],
    index: number,
    frontmatter: Record<string, any> | undefined,
    options: Required<SplitOptions>
  ): DocumentChunk {
    const content = this.elementsToMarkdown(elements, frontmatter && index === 0 ? frontmatter : undefined);
    const estimatedBlocks = this.estimateNotionBlocks(elements);

    // Generate title
    let title: string;
    if (options.customNamer) {
      const firstHeading = elements.find(e => e.type === 'heading')?.content;
      title = options.customNamer(index, firstHeading);
    } else {
      title = this.generateChunkTitle(elements, index, options.chunkNaming);
    }

    return {
      index,
      title,
      content,
      elements,
      estimatedBlocks,
      frontmatter: frontmatter && index === 0 ? frontmatter : undefined,
    };
  }

  /**
   * Generate a title for the chunk
   */
  private generateChunkTitle(
    elements: MarkdownElement[],
    index: number,
    naming: 'sequential' | 'heading-based' | 'custom'
  ): string {
    if (naming === 'sequential') {
      return `Document Part ${index + 1}`;
    }

    if (naming === 'heading-based') {
      const firstHeading = elements.find(e => e.type === 'heading');
      if (firstHeading) {
        return firstHeading.content || `Section ${index + 1}`;
      }
      return `Section ${index + 1}`;
    }

    return `Chunk ${index + 1}`;
  }

  /**
   * Convert elements back to markdown content
   */
  private elementsToMarkdown(elements: MarkdownElement[], frontmatter?: Record<string, any>): string {
    const lines: string[] = [];

    // Add frontmatter if provided
    if (frontmatter) {
      lines.push('---');
      for (const [key, value] of Object.entries(frontmatter)) {
        if (Array.isArray(value)) {
          lines.push(`${key}: [${value.map(v => `"${v}"`).join(', ')}]`);
        } else {
          lines.push(`${key}: "${value}"`);
        }
      }
      lines.push('---');
      lines.push('');
    }

    // Convert elements back to markdown
    for (const element of elements) {
      const markdown = this.elementToMarkdown(element);
      if (markdown) {
        lines.push(markdown);
      }
    }

    return lines.join('\n');
  }

  /**
   * Convert a single element back to markdown
   */
  private elementToMarkdown(element: MarkdownElement): string {
    switch (element.type) {
      case 'heading':
        return `${'#'.repeat(element.level || 1)} ${element.content}`;
      case 'paragraph':
        return element.content || '';
      case 'code':
        return `\`\`\`${element.language || ''}\n${element.content}\n\`\`\``;
      case 'list_item': {
        const prefix = element.ordered ? '1. ' : '- ';
        return `${prefix}${element.content}`;
      }
      case 'checkbox': {
        const checked = element.checked ? 'x' : ' ';
        return `- [${checked}] ${element.content}`;
      }
      case 'quote':
        return `> ${element.content}`;
      case 'divider':
        return '---';
      case 'image':
        return `![${element.alt || ''}](${element.url || ''})`;
      default:
        return element.metadata?.rawMarkdown || element.content || '';
    }
  }

  /**
   * Add navigation links between chunks
   */
  private addNavigation(chunks: DocumentChunk[]): void {
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];

      chunk.navigation = {
        previous: i > 0 ? chunks[i - 1].title : undefined,
        next: i < chunks.length - 1 ? chunks[i + 1].title : undefined,
        parent: chunks[0].title, // First chunk is considered parent
      };

      // Add navigation to content
      if (chunk.navigation.previous || chunk.navigation.next) {
        const navLines: string[] = ['', '---', '', '## 탐색'];

        if (chunk.navigation.previous) {
          navLines.push(`◀️ 이전: ${chunk.navigation.previous}`);
        }

        if (chunk.navigation.next) {
          navLines.push(`▶️ 다음: ${chunk.navigation.next}`);
        }

        if (i > 0) {
          navLines.push(`🏠 처음: ${chunk.navigation.parent}`);
        }

        chunk.content += navLines.join('\n');
      }
    }
  }

  /**
   * Determine which split strategy was used
   */
  private determineSplitStrategy(elements: MarkdownElement[], options: Required<SplitOptions>): string {
    const hasHeadings = elements.some(e => e.type === 'heading');
    const hasDividers = elements.some(e => e.type === 'divider');

    if (options.preserveHeadings && hasHeadings) {
      return 'heading-based';
    }

    if (hasDividers) {
      return 'divider-based';
    }

    return 'block-count';
  }

  /**
   * Create a splitter with specific options
   */
  public static create(options: Partial<SplitOptions> = {}): DocumentSplitterService {
    return new DocumentSplitterService();
  }
}