/**
 * NotionBlock Entity Model
 * 
 * Represents various types of Notion blocks with type-safe content structures
 */

export interface RichText {
  type: 'text' | 'mention' | 'equation';
  text?: {
    content: string;
    link?: { url: string } | null;
  };
  annotations?: {
    bold?: boolean;
    italic?: boolean;
    strikethrough?: boolean;
    underline?: boolean;
    code?: boolean;
    color?: 'default' | 'gray' | 'brown' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'red' | 
            'gray_background' | 'brown_background' | 'orange_background' | 'yellow_background' | 
            'green_background' | 'blue_background' | 'purple_background' | 'pink_background' | 'red_background';
  };
  mention?: {
    type: 'user' | 'page' | 'database' | 'date';
    user?: { id: string };
    page?: { id: string };
    database?: { id: string };
    date?: { start: string; end?: string };
  };
  equation?: {
    expression: string;
  };
  plain_text: string;
  href?: string | null;
}

export interface RichTextBuilder {
  text(content: string): RichTextBuilder;
  bold(enabled?: boolean): RichTextBuilder;
  italic(enabled?: boolean): RichTextBuilder;
  code(enabled?: boolean): RichTextBuilder;
  strikethrough(enabled?: boolean): RichTextBuilder;
  underline(enabled?: boolean): RichTextBuilder;
  color(color: string): RichTextBuilder;
  link(url: string): RichTextBuilder;
  build(): RichText;
}

export interface BlockBase {
  id: string;
  type: string;
  createdTime: Date;
  lastEditedTime: Date;
  createdBy: { id: string };
  lastEditedBy: { id: string };
  hasChildren: boolean;
  archived: boolean;
  parentId?: string;
}

// Specific block content types
export interface ParagraphBlock extends BlockBase {
  type: 'paragraph';
  paragraph: {
    rich_text: RichText[];
    color?: string;
  };
}

export interface HeadingBlock extends BlockBase {
  type: 'heading_1' | 'heading_2' | 'heading_3';
  heading_1?: { rich_text: RichText[]; color?: string; is_toggleable?: boolean };
  heading_2?: { rich_text: RichText[]; color?: string; is_toggleable?: boolean };
  heading_3?: { rich_text: RichText[]; color?: string; is_toggleable?: boolean };
}

export interface CodeBlock extends BlockBase {
  type: 'code';
  code: {
    rich_text: RichText[];
    language: string;
    caption?: RichText[];
  };
}

export interface BulletedListItemBlock extends BlockBase {
  type: 'bulleted_list_item';
  bulleted_list_item: {
    rich_text: RichText[];
    color?: string;
  };
}

export interface NumberedListItemBlock extends BlockBase {
  type: 'numbered_list_item';
  numbered_list_item: {
    rich_text: RichText[];
    color?: string;
  };
}

export interface QuoteBlock extends BlockBase {
  type: 'quote';
  quote: {
    rich_text: RichText[];
    color?: string;
  };
}

export interface CalloutBlock extends BlockBase {
  type: 'callout';
  callout: {
    rich_text: RichText[];
    icon?: {
      type: 'emoji' | 'external' | 'file';
      emoji?: string;
      external?: { url: string };
      file?: { url: string; expiry_time: string };
    };
    color?: string;
  };
}

export interface ToDoBlock extends BlockBase {
  type: 'to_do';
  to_do: {
    rich_text: RichText[];
    checked: boolean;
    color?: string;
  };
}

export interface DividerBlock extends BlockBase {
  type: 'divider';
  divider: {};
}

export interface ImageBlock extends BlockBase {
  type: 'image';
  image: {
    type: 'external' | 'file';
    external?: { url: string };
    file?: { url: string; expiry_time: string };
    caption?: RichText[];
  };
}

export interface TableBlock extends BlockBase {
  type: 'table';
  table: {
    table_width: number;
    has_column_header: boolean;
    has_row_header: boolean;
  };
}

export interface TableRowBlock extends BlockBase {
  type: 'table_row';
  table_row: {
    cells: RichText[][];
  };
}

export interface EmbedBlock extends BlockBase {
  type: 'embed';
  embed: {
    url: string;
    caption?: RichText[];
  };
}

export interface BookmarkBlock extends BlockBase {
  type: 'bookmark';
  bookmark: {
    url: string;
    caption?: RichText[];
  };
}

export interface EquationBlock extends BlockBase {
  type: 'equation';
  equation: {
    expression: string;
  };
}

export type NotionBlockType = 
  | ParagraphBlock
  | HeadingBlock
  | CodeBlock
  | BulletedListItemBlock
  | NumberedListItemBlock
  | QuoteBlock
  | CalloutBlock
  | ToDoBlock
  | DividerBlock
  | ImageBlock
  | TableBlock
  | TableRowBlock
  | EmbedBlock
  | BookmarkBlock
  | EquationBlock;

export class NotionBlock {
  public readonly id: string;
  public readonly type: string;
  public readonly createdTime: Date;
  public readonly lastEditedTime: Date;
  public readonly createdBy: { id: string };
  public readonly lastEditedBy: { id: string };
  public readonly hasChildren: boolean;
  public readonly archived: boolean;
  public readonly parentId?: string;
  
  private _content: any;
  private _children: NotionBlock[] = [];

  constructor(blockData: NotionBlockType | any) {
    // Validate required fields
    if (!blockData) {
      throw new Error('Block data is required');
    }

    if (!blockData.id || typeof blockData.id !== 'string') {
      throw new Error('Block must have a valid string ID');
    }

    if (!blockData.type || typeof blockData.type !== 'string') {
      throw new Error('Block must have a valid string type');
    }

    // Validate dates
    const createdTime = blockData.createdTime instanceof Date 
      ? blockData.createdTime 
      : new Date();
    
    const lastEditedTime = blockData.lastEditedTime instanceof Date 
      ? blockData.lastEditedTime 
      : new Date();

    this.id = blockData.id;
    this.type = blockData.type;
    this.createdTime = createdTime;
    this.lastEditedTime = lastEditedTime;
    this.createdBy = blockData.createdBy || { id: 'unknown' };
    this.lastEditedBy = blockData.lastEditedBy || { id: 'unknown' };
    this.hasChildren = Boolean(blockData.hasChildren);
    this.archived = Boolean(blockData.archived);
    this.parentId = blockData.parentId;
    
    // Store type-specific content with validation
    try {
      this._content = this.extractContent(blockData);
    } catch (error) {
      throw new Error(
        `Failed to extract content for block type '${this.type}': ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Get the content of the block (type-specific)
   */
  public getContent(): any {
    return this._content;
  }

  /**
   * Get plain text content from the block
   */
  public getPlainText(): string {
    switch (this.type) {
      case 'paragraph':
        return this.extractRichTextContent(this._content.paragraph?.rich_text || []);
      
      case 'heading_1':
        return this.extractRichTextContent(this._content.heading_1?.rich_text || []);
      
      case 'heading_2':
        return this.extractRichTextContent(this._content.heading_2?.rich_text || []);
      
      case 'heading_3':
        return this.extractRichTextContent(this._content.heading_3?.rich_text || []);
      
      case 'code':
        return this.extractRichTextContent(this._content.code?.rich_text || []);
      
      case 'bulleted_list_item':
        return this.extractRichTextContent(this._content.bulleted_list_item?.rich_text || []);
      
      case 'numbered_list_item':
        return this.extractRichTextContent(this._content.numbered_list_item?.rich_text || []);
      
      case 'quote':
        return this.extractRichTextContent(this._content.quote?.rich_text || []);
      
      case 'callout':
        return this.extractRichTextContent(this._content.callout?.rich_text || []);
      
      case 'to_do':
        return this.extractRichTextContent(this._content.to_do?.rich_text || []);
      
      case 'table_row':
        return this._content.table_row?.cells
          ?.map((cell: RichText[]) => this.extractRichTextContent(cell))
          ?.join(' | ') || '';
      
      case 'embed':
        return this._content.embed?.url || '';
      
      case 'bookmark':
        return this._content.bookmark?.url || '';
      
      case 'equation':
        return this._content.equation?.expression || '';
      
      default:
        return '';
    }
  }

  /**
   * Check if block is empty (no text content)
   */
  public isEmpty(): boolean {
    const plainText = this.getPlainText().trim();
    return plainText.length === 0;
  }

  /**
   * Get children blocks
   */
  public getChildren(): ReadonlyArray<NotionBlock> {
    return this._children;
  }

  /**
   * Add child block
   */
  public addChild(child: NotionBlock): void {
    this._children.push(child);
  }

  /**
   * Add multiple child blocks
   */
  public addChildren(children: NotionBlock[]): void {
    this._children.push(...children);
  }

  /**
   * Clear all child blocks
   */
  public clearChildren(): void {
    this._children = [];
  }

  /**
   * Convert block to Notion API format
   */
  public toNotionFormat(): any {
    const base = {
      type: this.type,
      [this.type]: this._content[this.type] || this._content,
    };

    return base;
  }

  /**
   * Convert block to markdown representation
   */
  public toMarkdown(): string {
    const plainText = this.getPlainText();
    
    switch (this.type) {
      case 'heading_1':
        return `# ${plainText}`;
      
      case 'heading_2':
        return `## ${plainText}`;
      
      case 'heading_3':
        return `### ${plainText}`;
      
      case 'code': {
        const language = this._content.code?.language || '';
        return `\`\`\`${language}\n${plainText}\n\`\`\``;
      }
      
      case 'bulleted_list_item':
        return `- ${plainText}`;
      
      case 'numbered_list_item':
        return `1. ${plainText}`;
      
      case 'quote':
        return `> ${plainText}`;
      
      case 'to_do': {
        const checked = this._content.to_do?.checked ? 'x' : ' ';
        return `- [${checked}] ${plainText}`;
      }
      
      case 'divider':
        return '---';
      
      case 'image': {
        const imageUrl = this._content.image?.external?.url ||
                        this._content.image?.file?.url || '';
        const caption = this._content.image?.caption ?
                       this.extractRichTextContent(this._content.image.caption) : '';
        return `![${caption}](${imageUrl})`;
      }
      
      case 'callout': {
        const icon = this._content.callout?.icon?.emoji || '💡';
        return `${icon} ${plainText}`;
      }
      
      case 'embed':
        return `[Embed](${this._content.embed?.url || ''})`;
      
      case 'bookmark':
        return `[${plainText || 'Bookmark'}](${this._content.bookmark?.url || ''})`;
      
      case 'equation':
        return `$$${this._content.equation?.expression || ''}$$`;
      
      case 'paragraph':
      default:
        return plainText;
    }
  }

  /**
   * Get block statistics
   */
  public getStats(): {
    characterCount: number;
    wordCount: number;
    hasFormatting: boolean;
    childrenCount: number;
  } {
    const plainText = this.getPlainText();
    const hasFormatting = this.hasRichTextFormatting();
    
    return {
      characterCount: plainText.length,
      wordCount: plainText.split(/\s+/).filter(word => word.length > 0).length,
      hasFormatting,
      childrenCount: this._children.length,
    };
  }

  /**
   * Validate the block structure and content
   */
  public validate(): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate basic structure
    if (!this.id) {
      errors.push('Block missing required ID');
    }

    if (!this.type) {
      errors.push('Block missing required type');
    }

    // Validate content based on type
    switch (this.type) {
      case 'paragraph':
        this.validateParagraphBlock(errors, warnings);
        break;
      
      case 'heading_1':
      case 'heading_2':
      case 'heading_3':
        this.validateHeadingBlock(errors, warnings);
        break;
      
      case 'code':
        this.validateCodeBlock(errors, warnings);
        break;
      
      case 'bulleted_list_item':
      case 'numbered_list_item':
        this.validateListBlock(errors, warnings);
        break;
      
      case 'quote':
        this.validateQuoteBlock(errors, warnings);
        break;
      
      case 'to_do':
        this.validateToDoBlock(errors, warnings);
        break;
      
      case 'image':
        this.validateImageBlock(errors, warnings);
        break;
      
      case 'table':
        this.validateTableBlock(errors, warnings);
        break;
      
      case 'table_row':
        this.validateTableRowBlock(errors, warnings);
        break;
    }

    // Validate children
    this._children.forEach((child, index) => {
      const childValidation = child.validate();
      if (!childValidation.isValid) {
        errors.push(`Child block at index ${index}: ${childValidation.errors.join(', ')}`);
      }
    });

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Check if block exceeds Notion's content limits
   */
  public exceedsLimits(): {
    exceedsLimits: boolean;
    contentLength: number;
    maxLength: number;
    suggestions: string[];
  } {
    const plainText = this.getPlainText();
    const contentLength = plainText.length;
    const maxLength = 2000; // Notion's general limit for text content
    const suggestions: string[] = [];

    const exceedsLimits = contentLength > maxLength;

    if (exceedsLimits) {
      suggestions.push('Consider splitting this block into multiple smaller blocks');
      if (this.type === 'code') {
        suggestions.push('For code blocks, consider using external links or file attachments for very long code');
      }
    }

    if (contentLength > maxLength * 0.8) {
      suggestions.push('Block is approaching Notion\'s content limit');
    }

    return {
      exceedsLimits,
      contentLength,
      maxLength,
      suggestions,
    };
  }

  /**
   * Check if block structure is compatible with Notion API
   */
  public isNotionCompatible(): {
    compatible: boolean;
    issues: string[];
  } {
    const issues: string[] = [];

    // Check for required properties based on type
    const content = this._content[this.type];
    if (!content) {
      issues.push(`Missing content for block type '${this.type}'`);
    }

    // Validate rich text arrays
    if (content?.rich_text && !Array.isArray(content.rich_text)) {
      issues.push('rich_text must be an array');
    }

    if (content?.rich_text) {
      content.rich_text.forEach((rt: RichText, index: number) => {
        if (!rt.type) {
          issues.push(`Rich text at index ${index} missing required 'type' field`);
        }
        if (!rt.plain_text && !rt.text?.content) {
          issues.push(`Rich text at index ${index} missing content`);
        }
      });
    }

    return {
      compatible: issues.length === 0,
      issues,
    };
  }

  /**
   * Create a NotionBlock from Notion API response with error handling
   */
  public static fromNotionResponse(response: any): NotionBlock {
    if (!response || typeof response !== 'object') {
      throw new Error('Invalid Notion API response: response must be an object');
    }

    if (!response.id) {
      throw new Error('Invalid Notion API response: missing required field "id"');
    }

    if (!response.type) {
      throw new Error('Invalid Notion API response: missing required field "type"');
    }

    // Validate and parse dates with fallbacks
    const createdTime = response.created_time 
      ? this.parseDate(response.created_time, 'created_time')
      : new Date();
    
    const lastEditedTime = response.last_edited_time 
      ? this.parseDate(response.last_edited_time, 'last_edited_time')
      : new Date();

    const blockData = {
      id: response.id,
      type: response.type,
      createdTime,
      lastEditedTime,
      createdBy: response.created_by || { id: 'unknown' },
      lastEditedBy: response.last_edited_by || { id: 'unknown' },
      hasChildren: Boolean(response.has_children),
      archived: Boolean(response.archived),
      parentId: response.parent?.page_id || response.parent?.database_id,
      ...response, // Include type-specific content
    };

    try {
      return new NotionBlock(blockData);
    } catch (error) {
      throw new Error(
        `Failed to create NotionBlock from response: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Safe date parsing with error handling
   */
  private static parseDate(dateString: string, fieldName: string): Date {
    if (typeof dateString !== 'string') {
      throw new Error(`Invalid date format for ${fieldName}: expected string, got ${typeof dateString}`);
    }

    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
      throw new Error(`Invalid date format for ${fieldName}: "${dateString}" is not a valid date`);
    }

    return date;
  }

  /**
   * Create a NotionBlock from markdown with error handling
   */
  public static fromMarkdown(
    markdownText: string, 
    type: 'paragraph' | 'heading_1' | 'heading_2' | 'heading_3' | 'code' | 'quote' = 'paragraph',
    options: { language?: string; preserveFormatting?: boolean } = {}
  ): NotionBlock {
    if (typeof markdownText !== 'string') {
      throw new Error('Markdown text must be a string');
    }

    if (markdownText.trim().length === 0) {
      throw new Error('Markdown text cannot be empty');
    }

    const { language = '', preserveFormatting = true } = options;

    try {
      const richText = preserveFormatting 
        ? this.parseMarkdownToRichText(markdownText)
        : [{
            type: 'text' as const,
            text: { content: markdownText },
            plain_text: markdownText,
          }];

      const blockData: any = {
        id: this.generateId(),
        type,
        createdTime: new Date(),
        lastEditedTime: new Date(),
        createdBy: { id: 'system' },
        lastEditedBy: { id: 'system' },
        hasChildren: false,
        archived: false,
      };

      // Add type-specific content
      switch (type) {
        case 'code':
          blockData.code = { rich_text: richText, language };
          break;
        default:
          blockData[type] = { rich_text: richText };
          break;
      }

      return new NotionBlock(blockData);
    } catch (error) {
      throw new Error(
        `Failed to create NotionBlock from markdown: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Create a paragraph block with text
   */
  public static createParagraph(text: string, formatting?: Partial<RichText['annotations']>): NotionBlock {
    const richText: RichText = {
      type: 'text',
      text: { content: text },
      plain_text: text,
      annotations: formatting,
    };

    return new NotionBlock({
      id: this.generateId(),
      type: 'paragraph',
      paragraph: { rich_text: [richText] },
      createdTime: new Date(),
      lastEditedTime: new Date(),
      createdBy: { id: 'system' },
      lastEditedBy: { id: 'system' },
      hasChildren: false,
      archived: false,
    });
  }

  /**
   * Create a heading block
   */
  public static createHeading(level: 1 | 2 | 3, text: string): NotionBlock {
    const richText: RichText = {
      type: 'text',
      text: { content: text },
      plain_text: text,
    };

    const type = `heading_${level}` as 'heading_1' | 'heading_2' | 'heading_3';
    const content = { rich_text: [richText] };

    return new NotionBlock({
      id: this.generateId(),
      type,
      [type]: content,
      createdTime: new Date(),
      lastEditedTime: new Date(),
      createdBy: { id: 'system' },
      lastEditedBy: { id: 'system' },
      hasChildren: false,
      archived: false,
    });
  }

  /**
   * Create a code block
   */
  public static createCode(code: string, language: string = ''): NotionBlock {
    const richText: RichText = {
      type: 'text',
      text: { content: code },
      plain_text: code,
    };

    return new NotionBlock({
      id: this.generateId(),
      type: 'code',
      code: {
        rich_text: [richText],
        language,
      },
      createdTime: new Date(),
      lastEditedTime: new Date(),
      createdBy: { id: 'system' },
      lastEditedBy: { id: 'system' },
      hasChildren: false,
      archived: false,
    });
  }

  /**
   * Create a list item block
   */
  public static createListItem(text: string, ordered: boolean = false, formatting?: Partial<RichText['annotations']>): NotionBlock {
    const richText: RichText = {
      type: 'text',
      text: { content: text },
      plain_text: text,
      annotations: formatting,
    };

    const type = ordered ? 'numbered_list_item' : 'bulleted_list_item';
    const content = { rich_text: [richText] };

    return new NotionBlock({
      id: this.generateId(),
      type,
      [type]: content,
      createdTime: new Date(),
      lastEditedTime: new Date(),
      createdBy: { id: 'system' },
      lastEditedBy: { id: 'system' },
      hasChildren: false,
      archived: false,
    });
  }

  /**
   * Create a quote block
   */
  public static createQuote(text: string, formatting?: Partial<RichText['annotations']>): NotionBlock {
    const richText: RichText = {
      type: 'text',
      text: { content: text },
      plain_text: text,
      annotations: formatting,
    };

    return new NotionBlock({
      id: this.generateId(),
      type: 'quote',
      quote: { rich_text: [richText] },
      createdTime: new Date(),
      lastEditedTime: new Date(),
      createdBy: { id: 'system' },
      lastEditedBy: { id: 'system' },
      hasChildren: false,
      archived: false,
    });
  }

  /**
   * Create a divider block
   */
  public static createDivider(): NotionBlock {
    return new NotionBlock({
      id: this.generateId(),
      type: 'divider',
      divider: {},
      createdTime: new Date(),
      lastEditedTime: new Date(),
      createdBy: { id: 'system' },
      lastEditedBy: { id: 'system' },
      hasChildren: false,
      archived: false,
    });
  }

  /**
   * Create a checkbox (to-do) block
   */
  public static createCheckbox(text: string, checked: boolean = false, formatting?: Partial<RichText['annotations']>): NotionBlock {
    const richText: RichText = {
      type: 'text',
      text: { content: text },
      plain_text: text,
      annotations: formatting,
    };

    return new NotionBlock({
      id: this.generateId(),
      type: 'to_do',
      to_do: {
        rich_text: [richText],
        checked,
      },
      createdTime: new Date(),
      lastEditedTime: new Date(),
      createdBy: { id: 'system' },
      lastEditedBy: { id: 'system' },
      hasChildren: false,
      archived: false,
    });
  }

  private extractContent(blockData: any): any {
    const content: any = {};
    const blockType = blockData.type;

    // Copy the type-specific content with validation
    if (blockData[blockType]) {
      // Validate specific block types
      switch (blockType) {
        case 'paragraph':
        case 'heading_1':
        case 'heading_2':
        case 'heading_3':
        case 'bulleted_list_item':
        case 'numbered_list_item':
        case 'quote':
        case 'to_do':
          this.validateRichTextContent(blockData[blockType], blockType);
          break;
        
        case 'code':
          this.validateCodeContent(blockData[blockType]);
          break;
        
        case 'image':
          this.validateImageContent(blockData[blockType]);
          break;
        
        case 'table':
          this.validateTableContent(blockData[blockType]);
          break;
        
        case 'table_row':
          this.validateTableRowContent(blockData[blockType]);
          break;
      }

      content[blockType] = blockData[blockType];
    } else {
      // Fallback: create minimal valid content based on type
      content[blockType] = this.createDefaultContent(blockType);
    }

    return content;
  }

  private validateRichTextContent(content: any, blockType: string): void {
    if (!content.rich_text || !Array.isArray(content.rich_text)) {
      throw new Error(`${blockType} block must have rich_text array`);
    }
  }

  private validateCodeContent(content: any): void {
    if (!content.rich_text || !Array.isArray(content.rich_text)) {
      throw new Error('Code block must have rich_text array');
    }
    
    if (content.language !== undefined && typeof content.language !== 'string') {
      throw new Error('Code block language must be a string');
    }
  }

  private validateImageContent(content: any): void {
    if (!content.external?.url && !content.file?.url) {
      throw new Error('Image block must have either external or file URL');
    }
  }

  private validateTableContent(content: any): void {
    if (typeof content.table_width !== 'number' || content.table_width <= 0) {
      throw new Error('Table block must have positive table_width');
    }
  }

  private validateTableRowContent(content: any): void {
    if (!content.cells || !Array.isArray(content.cells)) {
      throw new Error('Table row block must have cells array');
    }
  }

  private createDefaultContent(blockType: string): any {
    switch (blockType) {
      case 'paragraph':
      case 'heading_1':
      case 'heading_2':
      case 'heading_3':
      case 'bulleted_list_item':
      case 'numbered_list_item':
      case 'quote':
        return { rich_text: [] };
      
      case 'code':
        return { rich_text: [], language: '' };
      
      case 'to_do':
        return { rich_text: [], checked: false };
      
      case 'divider':
        return {};
      
      case 'image':
        return { external: { url: '' } };
      
      case 'table':
        return { table_width: 1, has_column_header: false, has_row_header: false };
      
      case 'table_row':
        return { cells: [] };
      
      default:
        return {};
    }
  }

  private extractRichTextContent(richText: RichText[]): string {
    if (!Array.isArray(richText)) {
      return '';
    }
    
    return richText
      .map(item => item.plain_text || item.text?.content || '')
      .join('');
  }

  private hasRichTextFormatting(): boolean {
    // Check if any rich text content has formatting
    const checkRichText = (richText: RichText[]): boolean => {
      return richText.some(item => 
        item.annotations && Object.values(item.annotations).some(val => val === true)
      );
    };

    switch (this.type) {
      case 'paragraph':
        return checkRichText(this._content.paragraph?.rich_text || []);
      case 'heading_1':
        return checkRichText(this._content.heading_1?.rich_text || []);
      case 'heading_2':
        return checkRichText(this._content.heading_2?.rich_text || []);
      case 'heading_3':
        return checkRichText(this._content.heading_3?.rich_text || []);
      default:
        return false;
    }
  }

  private validateParagraphBlock(errors: string[], warnings: string[]): void {
    const content = this._content.paragraph;
    if (!content?.rich_text || !Array.isArray(content.rich_text)) {
      errors.push('Paragraph block missing rich_text array');
      return;
    }

    if (content.rich_text.length === 0) {
      warnings.push('Paragraph block has empty rich_text array');
    }

    const textLength = this.extractRichTextContent(content.rich_text).length;
    if (textLength > 2000) {
      warnings.push(`Paragraph exceeds recommended length (${textLength} > 2000 chars)`);
    }
  }

  private validateHeadingBlock(errors: string[], warnings: string[]): void {
    const headingContent = this._content[this.type];
    if (!headingContent?.rich_text || !Array.isArray(headingContent.rich_text)) {
      errors.push(`${this.type} block missing rich_text array`);
      return;
    }

    if (headingContent.rich_text.length === 0) {
      warnings.push(`${this.type} block has empty rich_text array`);
    }

    const textLength = this.extractRichTextContent(headingContent.rich_text).length;
    if (textLength > 200) {
      warnings.push(`${this.type} is very long (${textLength} chars) and may not display well`);
    }
  }

  private validateCodeBlock(errors: string[], warnings: string[]): void {
    const content = this._content.code;
    if (!content?.rich_text || !Array.isArray(content.rich_text)) {
      errors.push('Code block missing rich_text array');
      return;
    }

    const codeLength = this.extractRichTextContent(content.rich_text).length;
    if (codeLength > 2000) {
      warnings.push(`Code block is very long (${codeLength} chars) and may not display well in Notion`);
    }

    if (content.language && typeof content.language !== 'string') {
      warnings.push('Code block language should be a string');
    }
  }

  private validateListBlock(errors: string[], warnings: string[]): void {
    const listContent = this._content[this.type];
    if (!listContent?.rich_text || !Array.isArray(listContent.rich_text)) {
      errors.push(`${this.type} block missing rich_text array`);
      return;
    }

    const textLength = this.extractRichTextContent(listContent.rich_text).length;
    if (textLength > 1000) {
      warnings.push(`List item is very long (${textLength} chars)`);
    }
  }

  private validateQuoteBlock(errors: string[], warnings: string[]): void {
    const content = this._content.quote;
    if (!content?.rich_text || !Array.isArray(content.rich_text)) {
      errors.push('Quote block missing rich_text array');
      return;
    }

    if (content.rich_text.length === 0) {
      warnings.push('Quote block has empty content');
    }
  }

  private validateToDoBlock(errors: string[], warnings: string[]): void {
    const content = this._content.to_do;
    if (!content?.rich_text || !Array.isArray(content.rich_text)) {
      errors.push('To-do block missing rich_text array');
      return;
    }

    if (typeof content.checked !== 'boolean') {
      warnings.push('To-do block should have boolean checked property');
    }
  }

  private validateImageBlock(errors: string[], warnings: string[]): void {
    const content = this._content.image;
    if (!content) {
      errors.push('Image block missing content');
      return;
    }

    if (!content.external?.url && !content.file?.url) {
      errors.push('Image block missing URL (external or file)');
    }

    if (content.external?.url && !this.isValidUrl(content.external.url)) {
      warnings.push('Image external URL may not be valid');
    }
  }

  private validateTableBlock(errors: string[], warnings: string[]): void {
    const content = this._content.table;
    if (!content) {
      errors.push('Table block missing content');
      return;
    }

    if (typeof content.table_width !== 'number' || content.table_width <= 0) {
      errors.push('Table block must have positive table_width');
    }

    if (typeof content.has_column_header !== 'boolean') {
      warnings.push('Table block should have boolean has_column_header');
    }

    if (typeof content.has_row_header !== 'boolean') {
      warnings.push('Table block should have boolean has_row_header');
    }
  }

  private validateTableRowBlock(errors: string[], warnings: string[]): void {
    const content = this._content.table_row;
    if (!content?.cells || !Array.isArray(content.cells)) {
      errors.push('Table row block missing cells array');
      return;
    }

    if (content.cells.length === 0) {
      warnings.push('Table row has no cells');
    }

    content.cells.forEach((cell: RichText[], index: number) => {
      if (!Array.isArray(cell)) {
        errors.push(`Table row cell at index ${index} must be RichText array`);
      }
    });
  }

  private isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  private static generateId(): string {
    return 'block_' + Math.random().toString(36).substr(2, 9);
  }

  /**
   * Parse markdown text into rich text array with formatting
   */
  public static parseMarkdownToRichText(markdown: string): RichText[] {
    const richTextArray: RichText[] = [];
    const currentPos = 0;

    // Enhanced patterns for markdown parsing
    const patterns = [
      { pattern: /\*\*([^*]+)\*\*/g, type: 'bold' as const },
      { pattern: /\*([^*]+)\*/g, type: 'italic' as const },
      { pattern: /`([^`]+)`/g, type: 'code' as const },
      { pattern: /~~([^~]+)~~/g, type: 'strikethrough' as const },
      { pattern: /\[([^\]]+)\]\(([^)]+)\)/g, type: 'link' as const },
    ];

    const segments: Array<{
      start: number;
      end: number;
      text: string;
      formatting?: { [key: string]: any };
    }> = [];

    // Find all formatted segments
    patterns.forEach(({ pattern, type }) => {
      let match;
      while ((match = pattern.exec(markdown)) !== null) {
        if (type === 'link') {
          segments.push({
            start: match.index,
            end: match.index + match[0].length,
            text: match[1], // Link text
            formatting: { link: match[2] }, // Link URL
          });
        } else {
          segments.push({
            start: match.index,
            end: match.index + match[0].length,
            text: match[1], // Content inside formatting
            formatting: { [type]: true },
          });
        }
      }
    });

    // Sort segments by position
    segments.sort((a, b) => a.start - b.start);

    // Build rich text array
    let lastEnd = 0;
    segments.forEach(segment => {
      // Add plain text before this segment
      if (segment.start > lastEnd) {
        const plainText = markdown.slice(lastEnd, segment.start);
        if (plainText) {
          richTextArray.push({
            type: 'text',
            text: { content: plainText },
            plain_text: plainText,
          });
        }
      }

      // Add formatted segment
      const richText: RichText = {
        type: 'text',
        text: { 
          content: segment.text,
          ...(segment.formatting?.link && { link: { url: segment.formatting.link } })
        },
        plain_text: segment.text,
        annotations: segment.formatting?.link ? undefined : segment.formatting,
      };

      richTextArray.push(richText);
      lastEnd = segment.end;
    });

    // Add remaining plain text
    if (lastEnd < markdown.length) {
      const plainText = markdown.slice(lastEnd);
      if (plainText) {
        richTextArray.push({
          type: 'text',
          text: { content: plainText },
          plain_text: plainText,
        });
      }
    }

    // If no formatting found, return plain text
    if (richTextArray.length === 0) {
      richTextArray.push({
        type: 'text',
        text: { content: markdown },
        plain_text: markdown,
      });
    }

    return richTextArray;
  }

  /**
   * Create rich text builder for fluent API
   */
  public static richText(text: string = ''): RichTextBuilder {
    return new RichTextBuilderImpl(text);
  }
}

/**
 * Implementation of RichTextBuilder for fluent API
 */
class RichTextBuilderImpl implements RichTextBuilder {
  private _text: string = '';
  private _annotations: RichText['annotations'] = {};
  private _link?: string;

  constructor(text: string) {
    this._text = text;
  }

  text(content: string): RichTextBuilder {
    this._text = content;
    return this;
  }

  bold(enabled: boolean = true): RichTextBuilder {
    if (!this._annotations) this._annotations = {};
    this._annotations.bold = enabled;
    return this;
  }

  italic(enabled: boolean = true): RichTextBuilder {
    if (!this._annotations) this._annotations = {};
    this._annotations.italic = enabled;
    return this;
  }

  code(enabled: boolean = true): RichTextBuilder {
    if (!this._annotations) this._annotations = {};
    this._annotations.code = enabled;
    return this;
  }

  strikethrough(enabled: boolean = true): RichTextBuilder {
    if (!this._annotations) this._annotations = {};
    this._annotations.strikethrough = enabled;
    return this;
  }

  underline(enabled: boolean = true): RichTextBuilder {
    if (!this._annotations) this._annotations = {};
    this._annotations.underline = enabled;
    return this;
  }

  color(color: string): RichTextBuilder {
    if (!this._annotations) this._annotations = {};
    this._annotations.color = color as any;
    return this;
  }

  link(url: string): RichTextBuilder {
    this._link = url;
    return this;
  }

  build(): RichText {
    const richText: RichText = {
      type: 'text',
      text: { 
        content: this._text,
        ...(this._link && { link: { url: this._link } })
      },
      plain_text: this._text,
    };

    // Only add annotations if they exist
    if (this._annotations && Object.keys(this._annotations).length > 0) {
      richText.annotations = this._annotations;
    }

    return richText;
  }
}

export default NotionBlock;