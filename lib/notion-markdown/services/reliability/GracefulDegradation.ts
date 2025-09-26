import { MarkdownElement } from '../../core/models/conversion-mapping.js';
import { Logger } from '../../core/utils/logger.js';
import { ConversionMapping, ConversionResult } from '../../core/models/conversion-mapping.js';

export interface DegradationConfig {
  enableChunking: boolean;
  maxChunkSize: number;
  enableSimplification: boolean;
  enableFallbackFormats: boolean;
  enableOfflineMode: boolean;
  performanceThresholds: {
    maxProcessingTime: number;
    maxMemoryUsage: number;
    maxFileSize: number;
  };
}

export interface DegradationResult<T> {
  success: boolean;
  data?: T;
  degradationLevel: DegradationLevel;
  appliedStrategies: string[];
  originalComplexity: number;
  finalComplexity: number;
  performanceImprovement?: {
    sizeBefore: number;
    sizeAfter: number;
    speedImprovement: number; // percentage
  };
  warnings: string[];
}

export enum DegradationLevel {
  NONE = 'none',           // No degradation needed
  MINOR = 'minor',         // Minor simplifications
  MODERATE = 'moderate',   // Significant simplifications
  AGGRESSIVE = 'aggressive', // Major format changes
  EMERGENCY = 'emergency'  // Extreme fallback measures
}

export interface ChunkingStrategy {
  name: string;
  maxElements: number;
  preserveContext: boolean;
  splitOnHeadings: boolean;
  overlapElements: number;
}

export class GracefulDegradation {
  private logger: Logger;
  private conversionMapping: ConversionMapping;
  private cache = new Map<string, any>();

  constructor(logger?: Logger, conversionMapping?: ConversionMapping) {
    this.logger = logger || Logger.getInstance();
    this.conversionMapping = conversionMapping || new ConversionMapping();
  }

  /**
   * Get the higher priority degradation level between two levels
   */
  public getHigherDegradationLevel(current: DegradationLevel, candidate: DegradationLevel): DegradationLevel {
    const priority = {
      [DegradationLevel.NONE]: 0,
      [DegradationLevel.MINOR]: 1,
      [DegradationLevel.MODERATE]: 2,
      [DegradationLevel.AGGRESSIVE]: 3,
      [DegradationLevel.EMERGENCY]: 4
    };

    return priority[candidate] > priority[current] ? candidate : current;
  }

  /**
   * Handle large content by chunking
   */
  async handleLargeContent(
    content: string,
    config: Partial<DegradationConfig> = {}
  ): Promise<DegradationResult<{ chunks: string[]; metadata: ChunkMetadata[] }>> {
    const startTime = Date.now();

    const mergedConfig: DegradationConfig = {
      enableChunking: true,
      maxChunkSize: 50000,
      enableSimplification: true,
      enableFallbackFormats: true,
      enableOfflineMode: false,
      performanceThresholds: {
        maxProcessingTime: 30000,
        maxMemoryUsage: 100 * 1024 * 1024, // 100MB
        maxFileSize: 10 * 1024 * 1024       // 10MB
      },
      ...config
    };

    this.logger.info('Handling large content', {
      contentSize: content.length,
      enableChunking: mergedConfig.enableChunking,
      maxChunkSize: mergedConfig.maxChunkSize
    });

    const appliedStrategies: string[] = [];
    const warnings: string[] = [];
    let degradationLevel = DegradationLevel.NONE;

    try {
      // Check if content is too large
      const sizeThreshold = mergedConfig.performanceThresholds.maxFileSize;
      let processedContent = content;

      if (content.length > sizeThreshold) {
        degradationLevel = DegradationLevel.MODERATE;
        appliedStrategies.push('large_content_chunking');

        // Apply content simplification if enabled
        if (mergedConfig.enableSimplification) {
          processedContent = this.simplifyContent(content);
          appliedStrategies.push('content_simplification');

          if (processedContent.length < content.length * 0.7) {
            degradationLevel = DegradationLevel.AGGRESSIVE;
          }
        }
      }

      // Chunk the content
      const chunkingResult = this.chunkContent(
        processedContent,
        mergedConfig.maxChunkSize,
        {
          name: 'size_based',
          maxElements: 100,
          preserveContext: true,
          splitOnHeadings: true,
          overlapElements: 5
        }
      );

      const processingTime = Date.now() - startTime;

      if (processingTime > mergedConfig.performanceThresholds.maxProcessingTime) {
        warnings.push('Processing time exceeded threshold');
      }

      const performanceImprovement = {
        sizeBefore: content.length,
        sizeAfter: processedContent.length,
        speedImprovement: Math.max(0, ((content.length - processedContent.length) / content.length) * 100)
      };

      return {
        success: true,
        data: {
          chunks: chunkingResult.chunks,
          metadata: chunkingResult.metadata
        },
        degradationLevel,
        appliedStrategies,
        originalComplexity: this.calculateComplexity(content),
        finalComplexity: this.calculateComplexity(processedContent),
        performanceImprovement,
        warnings
      };

    } catch (error) {
      this.logger.error('Large content handling failed', error as Error);

      return {
        success: false,
        degradationLevel: DegradationLevel.EMERGENCY,
        appliedStrategies: ['emergency_fallback'],
        originalComplexity: this.calculateComplexity(content),
        finalComplexity: 0,
        warnings: [`Emergency fallback: ${error instanceof Error ? error.message : 'Unknown error'}`]
      };
    }
  }

  /**
   * Simplify complex blocks to more basic formats
   */
  async simplifyComplexBlocks(
    blocks: MarkdownElement[],
    config: Partial<DegradationConfig> = {}
  ): Promise<DegradationResult<MarkdownElement[]>> {
    this.logger.info('Simplifying complex blocks', {
      blockCount: blocks.length,
      blockTypes: [...new Set(blocks.map(b => b.type))]
    });

    const appliedStrategies: string[] = [];
    const warnings: string[] = [];
    let degradationLevel = DegradationLevel.NONE;

    const originalComplexity = blocks.reduce(
      (sum, block) => sum + this.calculateBlockComplexity(block),
      0
    );

    const simplifiedBlocks: MarkdownElement[] = [];

    for (const block of blocks) {
      const complexity = this.calculateBlockComplexity(block);

      try {
        let simplifiedBlock = block;

        // Apply different simplification strategies based on complexity
        if (complexity > 80) {
          // Very complex - aggressive simplification
          simplifiedBlock = this.applyAggressiveSimplification(block);
          degradationLevel = this.getHigherDegradationLevel(degradationLevel, DegradationLevel.AGGRESSIVE);
          appliedStrategies.push('aggressive_simplification');

        } else if (complexity > 50) {
          // Moderately complex - moderate simplification
          simplifiedBlock = this.applyModerateSimplification(block);
          degradationLevel = this.getHigherDegradationLevel(degradationLevel, DegradationLevel.MODERATE);
          appliedStrategies.push('moderate_simplification');

        } else if (complexity > 25) {
          // Somewhat complex - minor simplification
          simplifiedBlock = this.applyMinorSimplification(block);
          degradationLevel = this.getHigherDegradationLevel(degradationLevel, DegradationLevel.MINOR);
          appliedStrategies.push('minor_simplification');
        }

        simplifiedBlocks.push(simplifiedBlock);

      } catch (error) {
        // Fallback to plain text
        warnings.push(`Failed to simplify ${block.type} block, converting to paragraph`);
        simplifiedBlocks.push({
          type: 'paragraph',
          content: block.content,
          metadata: block.metadata
        });
        appliedStrategies.push('emergency_text_conversion');
      }
    }

    const finalComplexity = simplifiedBlocks.reduce(
      (sum, block) => sum + this.calculateBlockComplexity(block),
      0
    );

    const performanceImprovement = {
      sizeBefore: originalComplexity,
      sizeAfter: finalComplexity,
      speedImprovement: Math.max(0, ((originalComplexity - finalComplexity) / originalComplexity) * 100)
    };

    return {
      success: true,
      data: simplifiedBlocks,
      degradationLevel,
      appliedStrategies: [...new Set(appliedStrategies)],
      originalComplexity,
      finalComplexity,
      performanceImprovement,
      warnings
    };
  }

  /**
   * Use offline/cached mode when network is unreliable
   */
  async useOfflineMode(
    cacheKey: string,
    networkOperation: () => Promise<any>,
    config: Partial<DegradationConfig> = {}
  ): Promise<DegradationResult<any>> {
    this.logger.info('Attempting offline mode', { cacheKey });

    const appliedStrategies: string[] = [];
    const warnings: string[] = [];

    // Check cache first
    if (this.cache.has(cacheKey)) {
      const cachedData = this.cache.get(cacheKey);
      appliedStrategies.push('cache_hit');
      warnings.push('Using cached data - may not be up to date');

      return {
        success: true,
        data: cachedData,
        degradationLevel: DegradationLevel.MINOR,
        appliedStrategies,
        originalComplexity: 100,
        finalComplexity: 100,
        warnings
      };
    }

    try {
      // Try network operation with timeout
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Network timeout')), 5000)
      );

      const result = await Promise.race([networkOperation(), timeoutPromise]);

      // Cache successful result
      this.cache.set(cacheKey, result);
      appliedStrategies.push('network_success');

      return {
        success: true,
        data: result,
        degradationLevel: DegradationLevel.NONE,
        appliedStrategies,
        originalComplexity: 100,
        finalComplexity: 100,
        warnings
      };

    } catch (error) {
      // Network failed - check for stale cache
      warnings.push(`Network operation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      appliedStrategies.push('network_failure');

      // Return cached data even if stale, or empty result
      if (this.cache.has(cacheKey)) {
        warnings.push('Using stale cached data due to network failure');
        return {
          success: true,
          data: this.cache.get(cacheKey),
          degradationLevel: DegradationLevel.MODERATE,
          appliedStrategies: [...appliedStrategies, 'stale_cache'],
          originalComplexity: 100,
          finalComplexity: 100,
          warnings
        };
      }

      return {
        success: false,
        degradationLevel: DegradationLevel.EMERGENCY,
        appliedStrategies: [...appliedStrategies, 'complete_failure'],
        originalComplexity: 100,
        finalComplexity: 0,
        warnings: [...warnings, 'No cached data available']
      };
    }
  }

  /**
   * Attempt to convert failed elements to simpler supported formats
   */
  async convertToFallbackFormat(
    elements: MarkdownElement[],
    conversionErrors: any[]
  ): Promise<DegradationResult<MarkdownElement[]>> {
    this.logger.info('Converting to fallback formats', {
      elementCount: elements.length,
      errorCount: conversionErrors.length
    });

    const appliedStrategies: string[] = [];
    const warnings: string[] = [];
    const convertedElements: MarkdownElement[] = [];

    let degradationLevel = DegradationLevel.NONE;

    for (let i = 0; i < elements.length; i++) {
      const element = elements[i];
      const hasError = conversionErrors.some(err =>
        err.lineNumber === element.metadata?.lineNumber ||
        err.element === element
      );

      if (!hasError) {
        // No error - keep original
        convertedElements.push(element);
        continue;
      }

      // Apply fallback conversion
      let converted = element;

      try {
        switch (element.type) {
          case 'table':
            // Convert table to code block
            converted = this.convertTableToCode(element);
            appliedStrategies.push('table_to_code');
            degradationLevel = this.getHigherDegradationLevel(degradationLevel, DegradationLevel.MODERATE);
            break;

          case 'callout':
            // Convert callout to quote
            converted = this.convertCalloutToQuote(element);
            appliedStrategies.push('callout_to_quote');
            degradationLevel = this.getHigherDegradationLevel(degradationLevel, DegradationLevel.MINOR);
            break;

          case 'toggle':
            // Convert toggle to heading + content
            converted = this.convertToggleToHeading(element);
            appliedStrategies.push('toggle_to_heading');
            degradationLevel = this.getHigherDegradationLevel(degradationLevel, DegradationLevel.MODERATE);
            break;

          case 'equation':
            // Convert equation to code block
            converted = this.convertEquationToCode(element);
            appliedStrategies.push('equation_to_code');
            degradationLevel = this.getHigherDegradationLevel(degradationLevel, DegradationLevel.MINOR);
            break;

          default:
            // Convert to paragraph as last resort
            converted = {
              type: 'paragraph',
              content: element.content,
              metadata: element.metadata
            };
            appliedStrategies.push('to_paragraph');
            degradationLevel = this.getHigherDegradationLevel(degradationLevel, DegradationLevel.AGGRESSIVE);
            warnings.push(`Converted ${element.type} to paragraph`);
        }

        convertedElements.push(converted);

      } catch (conversionError) {
        // Ultimate fallback - plain text paragraph
        warnings.push(`Failed to convert ${element.type}, using plain text`);
        convertedElements.push({
          type: 'paragraph',
          content: element.content || 'Content could not be converted',
          metadata: element.metadata
        });
        appliedStrategies.push('emergency_text');
        degradationLevel = DegradationLevel.EMERGENCY;
      }
    }

    return {
      success: true,
      data: convertedElements,
      degradationLevel,
      appliedStrategies: [...new Set(appliedStrategies)],
      originalComplexity: elements.length * 50,
      finalComplexity: convertedElements.length * 25,
      warnings
    };
  }

  // Private helper methods

  private simplifyContent(content: string): string {
    // Remove complex formatting while preserving structure
    return content
      // Simplify complex tables
      .replace(/\|[^|\n]*\|[^|\n]*\|[^|\n]*\|[^\n]*/g, '**Table content simplified**')
      // Simplify code blocks with very long content
      .replace(/```[\s\S]*?```/g, (match) => {
        if (match.length > 1000) {
          return '```\n[Long code block content simplified]\n```';
        }
        return match;
      })
      // Simplify very long URLs
      .replace(/https?:\/\/[^\s]{100,}/g, '[Long URL simplified]')
      // Simplify embedded content
      .replace(/!\[.*?\]\([^)]{100,}\)/g, '![Image content simplified]');
  }

  private chunkContent(
    content: string,
    maxChunkSize: number,
    strategy: ChunkingStrategy
  ): { chunks: string[]; metadata: ChunkMetadata[] } {
    const chunks: string[] = [];
    const metadata: ChunkMetadata[] = [];

    if (strategy.splitOnHeadings) {
      // Split on headings first
      const sections = content.split(/^(#{1,6}\s+.*$)/gm);
      let currentChunk = '';

      for (const section of sections) {
        if (currentChunk.length + section.length > maxChunkSize && currentChunk) {
          chunks.push(currentChunk);
          metadata.push({
            chunkIndex: chunks.length - 1,
            startLine: this.getLineNumber(content, currentChunk),
            endLine: this.getLineNumber(content, currentChunk) + currentChunk.split('\n').length - 1,
            elementCount: this.countElements(currentChunk),
            hasContext: true
          });
          currentChunk = '';
        }
        currentChunk += section;
      }

      if (currentChunk) {
        chunks.push(currentChunk);
        metadata.push({
          chunkIndex: chunks.length - 1,
          startLine: this.getLineNumber(content, currentChunk),
          endLine: this.getLineNumber(content, currentChunk) + currentChunk.split('\n').length - 1,
          elementCount: this.countElements(currentChunk),
          hasContext: true
        });
      }
    } else {
      // Simple size-based chunking
      for (let i = 0; i < content.length; i += maxChunkSize) {
        const chunk = content.slice(i, i + maxChunkSize);
        chunks.push(chunk);
        metadata.push({
          chunkIndex: chunks.length - 1,
          startLine: Math.floor(i / 80) + 1, // Rough estimate
          endLine: Math.floor((i + chunk.length) / 80) + 1,
          elementCount: this.countElements(chunk),
          hasContext: false
        });
      }
    }

    return { chunks, metadata };
  }

  private calculateComplexity(content: string): number {
    let complexity = 0;

    // Add complexity for different markdown elements
    complexity += (content.match(/```[\s\S]*?```/g) || []).length * 10; // Code blocks
    complexity += (content.match(/\|.*\|.*\|/g) || []).length * 15;      // Tables
    complexity += (content.match(/!\[.*?\]\(.*?\)/g) || []).length * 5;  // Images
    complexity += (content.match(/\$\$[\s\S]*?\$\$/g) || []).length * 8; // Equations
    complexity += (content.match(/^#{1,6}\s+/gm) || []).length * 2;      // Headings

    return Math.min(100, complexity);
  }

  private calculateBlockComplexity(block: MarkdownElement): number {
    let complexity = 10; // Base complexity

    switch (block.type) {
      case 'table':
        complexity += (block.tableRows?.length || 0) * (block.tableHeaders?.length || 0);
        break;
      case 'code':
        complexity += Math.min(50, (block.content.length / 100));
        break;
      case 'callout':
        complexity += 20;
        break;
      case 'toggle':
        complexity += 15 + (block.children?.length || 0) * 5;
        break;
      case 'equation':
        complexity += Math.min(30, block.content.length / 10);
        break;
      default:
        complexity += Math.min(20, block.content.length / 50);
    }

    return Math.min(100, complexity);
  }

  // Simplification methods
  private applyAggressiveSimplification(block: MarkdownElement): MarkdownElement {
    return {
      type: 'paragraph',
      content: this.extractEssentialContent(block),
      metadata: block.metadata
    };
  }

  private applyModerateSimplification(block: MarkdownElement): MarkdownElement {
    switch (block.type) {
      case 'table':
        return this.convertTableToCode(block);
      case 'toggle':
        return this.convertToggleToHeading(block);
      default:
        return block;
    }
  }

  private applyMinorSimplification(block: MarkdownElement): MarkdownElement {
    // Just trim excessive content
    return {
      ...block,
      content: block.content.slice(0, 500) + (block.content.length > 500 ? '...' : '')
    };
  }

  private extractEssentialContent(block: MarkdownElement): string {
    // Extract the most important content from complex blocks
    switch (block.type) {
      case 'table':
        return `Table: ${block.tableHeaders?.join(' | ') || 'Table content'}`;
      case 'code':
        return `Code: ${block.language || 'code'} (${block.content.split('\n').length} lines)`;
      case 'callout':
        return `Note: ${block.content}`;
      default:
        return block.content.slice(0, 200) + (block.content.length > 200 ? '...' : '');
    }
  }

  // Conversion methods
  private convertTableToCode(element: MarkdownElement): MarkdownElement {
    const headers = element.tableHeaders?.join(' | ') || '';
    const separator = headers ? headers.replace(/[^|]/g, '-') : '';
    const rows = element.tableRows?.map(row => row.join(' | ')).join('\n') || '';

    const codeContent = [headers, separator, rows].filter(Boolean).join('\n');

    return {
      type: 'code',
      content: codeContent,
      language: 'text',
      metadata: element.metadata
    };
  }

  private convertCalloutToQuote(element: MarkdownElement): MarkdownElement {
    return {
      type: 'quote',
      content: element.content,
      metadata: element.metadata
    };
  }

  private convertToggleToHeading(element: MarkdownElement): MarkdownElement {
    return {
      type: 'heading',
      level: 3,
      content: element.content,
      metadata: element.metadata
    };
  }

  private convertEquationToCode(element: MarkdownElement): MarkdownElement {
    return {
      type: 'code',
      content: element.content,
      language: 'latex',
      metadata: element.metadata
    };
  }

  // Utility methods
  private getLineNumber(content: string, chunk: string): number {
    const index = content.indexOf(chunk);
    return content.slice(0, index).split('\n').length;
  }

  private countElements(content: string): number {
    return (content.match(/^(#{1,6}\s+|[-*+]\s+|\d+\.\s+|>|\|)/gm) || []).length;
  }
}

export interface ChunkMetadata {
  chunkIndex: number;
  startLine: number;
  endLine: number;
  elementCount: number;
  hasContext: boolean;
}