/**
 * MarkdownFile Entity Model
 * 
 * Represents a markdown file with its content, metadata, and validation status
 */

export interface MarkdownFileMetadata {
  fileName: string;
  filePath: string;
  fileSize: number;
  lastModified: Date;
  encoding: string;
  lineCount: number;
  wordCount: number;
  characterCount: number;
}

export interface MarkdownValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  validationLevel: 'strict' | 'standard' | 'loose';
  notionCompatible: boolean;
}

export interface MarkdownStructure {
  hasTitle: boolean;
  title?: string;
  headings: Array<{
    level: number;
    text: string;
    lineNumber: number;
  }>;
  codeBlocks: Array<{
    language: string;
    content: string;
    lineNumber: number;
  }>;
  links: Array<{
    text: string;
    url: string;
    lineNumber: number;
  }>;
  images: Array<{
    alt: string;
    src: string;
    lineNumber: number;
  }>;
}

export class MarkdownFile {
  public readonly metadata: MarkdownFileMetadata;
  public readonly content: string;
  public readonly rawContent: string;
  public readonly structure: MarkdownStructure;
  
  private _validationResult: MarkdownValidationResult | null = null;

  constructor(
    content: string,
    filePath: string,
    metadata?: Partial<MarkdownFileMetadata>
  ) {
    this.rawContent = content;
    this.content = this.normalizeContent(content);
    
    this.metadata = {
      fileName: metadata?.fileName || this.extractFileName(filePath),
      filePath,
      fileSize: metadata?.fileSize || Buffer.byteLength(content, 'utf8'),
      lastModified: metadata?.lastModified || new Date(),
      encoding: metadata?.encoding || 'utf8',
      lineCount: metadata?.lineCount || content.split('\n').length,
      wordCount: metadata?.wordCount || this.countWords(content),
      characterCount: metadata?.characterCount || content.length,
    };

    this.structure = this.parseStructure(this.content);
  }

  /**
   * Validate the markdown file against specified criteria
   */
  public validate(options: {
    requireTitle?: boolean;
    maxFileSize?: number;
    strictMarkdown?: boolean;
    notionCompatibility?: boolean;
  } = {}): MarkdownValidationResult {
    if (this._validationResult) {
      return this._validationResult;
    }

    const errors: string[] = [];
    const warnings: string[] = [];

    // File size validation
    if (options.maxFileSize && this.metadata.fileSize > options.maxFileSize) {
      errors.push(`File size ${this.metadata.fileSize} exceeds maximum ${options.maxFileSize} bytes`);
    }

    // Title validation
    if (options.requireTitle && !this.structure.hasTitle) {
      errors.push('Markdown file must contain a title (H1 heading)');
    }

    // Notion compatibility checks
    if (options.notionCompatibility) {
      this.validateNotionCompatibility(errors, warnings);
    }

    // Strict markdown validation
    if (options.strictMarkdown) {
      this.validateStrictMarkdown(errors, warnings);
    }

    this._validationResult = {
      isValid: errors.length === 0,
      errors,
      warnings,
      validationLevel: options.strictMarkdown ? 'strict' : 
                      options.notionCompatibility ? 'standard' : 'loose',
      notionCompatible: options.notionCompatibility ? errors.length === 0 : true,
    };

    return this._validationResult;
  }

  /**
   * Get the title of the markdown file
   */
  public getTitle(): string | null {
    return this.structure.title || null;
  }

  /**
   * Check if file is empty or contains only whitespace
   */
  public isEmpty(): boolean {
    return this.content.trim().length === 0;
  }

  /**
   * Get content as lines array
   */
  public getLines(): string[] {
    return this.content.split('\n');
  }

  private normalizeContent(content: string): string {
    // Normalize line endings and remove BOM if present
    return content
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/^\uFEFF/, ''); // Remove BOM
  }

  private extractFileName(filePath: string): string {
    return filePath.split('/').pop() || filePath.split('\\').pop() || 'unknown.md';
  }

  private countWords(content: string): number {
    return content
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 0)
      .length;
  }

  private parseStructure(content: string): MarkdownStructure {
    const lines = content.split('\n');
    const structure: MarkdownStructure = {
      hasTitle: false,
      headings: [],
      codeBlocks: [],
      links: [],
      images: [],
    };

    let inCodeBlock = false;
    let codeBlockLanguage = '';
    let codeBlockContent: string[] = [];
    let codeBlockStartLine = -1;

    lines.forEach((line, index) => {
      const lineNumber = index + 1;

      // Code block detection
      if (line.trim().startsWith('```')) {
        if (!inCodeBlock) {
          inCodeBlock = true;
          codeBlockLanguage = line.trim().substring(3).trim();
          codeBlockContent = [];
          codeBlockStartLine = lineNumber;
        } else {
          inCodeBlock = false;
          structure.codeBlocks.push({
            language: codeBlockLanguage,
            content: codeBlockContent.join('\n'),
            lineNumber: codeBlockStartLine,
          });
        }
        return;
      }

      if (inCodeBlock) {
        codeBlockContent.push(line);
        return;
      }

      // Heading detection
      const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const text = headingMatch[2].trim();
        
        structure.headings.push({
          level,
          text,
          lineNumber,
        });

        if (level === 1 && !structure.hasTitle) {
          structure.hasTitle = true;
          structure.title = text;
        }
      }

      // Link detection
      const linkRegex = /\[([^\]]*)\]\(([^)]+)\)/g;
      let linkMatch;
      while ((linkMatch = linkRegex.exec(line)) !== null) {
        structure.links.push({
          text: linkMatch[1],
          url: linkMatch[2],
          lineNumber,
        });
      }

      // Image detection
      const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
      let imageMatch;
      while ((imageMatch = imageRegex.exec(line)) !== null) {
        structure.images.push({
          alt: imageMatch[1],
          src: imageMatch[2],
          lineNumber,
        });
      }
    });

    return structure;
  }

  private validateNotionCompatibility(errors: string[], warnings: string[]) {
    // Check for unsupported markdown features in Notion
    const unsupportedPatterns = [
      { pattern: /\[TOC\]/gi, message: 'Table of Contents [TOC] is not supported in Notion' },
      { pattern: /\^[^\s]+/g, message: 'Footnote references are not fully supported in Notion' },
      { pattern: /<details>/gi, message: 'HTML details/summary tags are not supported in Notion' },
    ];

    unsupportedPatterns.forEach(({ pattern, message }) => {
      if (pattern.test(this.content)) {
        warnings.push(message);
      }
    });

    // Check for very long code blocks
    this.structure.codeBlocks.forEach(block => {
      if (block.content.length > 2000) {
        warnings.push(`Code block at line ${block.lineNumber} is very long (${block.content.length} chars) and may not display well in Notion`);
      }
    });
  }

  private validateStrictMarkdown(errors: string[], warnings: string[]) {
    const lines = this.getLines();
    
    lines.forEach((line, index) => {
      const lineNumber = index + 1;
      
      // Check for trailing whitespace
      if (line.endsWith(' ') || line.endsWith('\t')) {
        warnings.push(`Line ${lineNumber} has trailing whitespace`);
      }
      
      // Check for very long lines
      if (line.length > 120) {
        warnings.push(`Line ${lineNumber} is very long (${line.length} characters)`);
      }
    });
  }
}

export default MarkdownFile;