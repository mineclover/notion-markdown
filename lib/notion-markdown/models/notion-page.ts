/**
 * NotionPage Entity Model
 * 
 * Represents a Notion page with its properties, blocks, and metadata.
 * Compatible with @notionhq/client types for seamless API integration.
 */

import type { PageObjectResponse, PartialPageObjectResponse } from '@notionhq/client/build/src/api-endpoints';

export interface NotionPageProperties {
  title?: {
    title: Array<{
      type: 'text';
      text: { content: string; link?: { url: string } | null };
      annotations?: {
        bold?: boolean;
        italic?: boolean;
        strikethrough?: boolean;
        underline?: boolean;
        code?: boolean;
        color?: string;
      };
    }>;
  };
  [key: string]: any;
}

export interface NotionPageMetadata {
  id: string;
  createdTime: Date;
  lastEditedTime: Date;
  createdBy: { id: string };
  lastEditedBy: { id: string };
  parent: {
    type: 'database_id' | 'page_id' | 'workspace';
    database_id?: string;
    page_id?: string;
  };
  archived: boolean;
  url: string;
  publicUrl?: string;
}

export interface NotionBlock {
  id: string;
  type: string;
  hasChildren: boolean;
  createdTime: Date;
  lastEditedTime: Date;
  createdBy: { id: string };
  lastEditedBy: { id: string };
  archived: boolean;
  content?: any; // Type varies by block type
}

export interface NotionSyncStatus {
  lastSyncedAt: Date;
  syncedContentHash: string;
  syncedBlocks: number;
  hasChanges: boolean;
  syncErrors: string[];
}

export class NotionPage {
  public readonly metadata: NotionPageMetadata;
  public readonly properties: NotionPageProperties;
  private _blocks: NotionBlock[] = [];
  private _syncStatus: NotionSyncStatus | null = null;

  constructor(
    metadata: NotionPageMetadata,
    properties: NotionPageProperties = {},
    blocks: NotionBlock[] = []
  ) {
    this.metadata = metadata;
    this.properties = properties;
    this._blocks = blocks;
  }

  /**
   * Get the title of the page
   */
  public getTitle(): string {
    if (!this.properties.title?.title) {
      return 'Untitled';
    }
    
    return this.properties.title.title
      .map(item => item.text.content)
      .join('');
  }

  /**
   * Set the page title
   */
  public setTitle(title: string): void {
    this.properties.title = {
      title: [{
        type: 'text',
        text: { content: title },
      }]
    };
  }

  /**
   * Get all blocks in the page
   */
  public getBlocks(): ReadonlyArray<NotionBlock> {
    return this._blocks;
  }

  /**
   * Add a block to the page
   */
  public addBlock(block: NotionBlock): void {
    this._blocks.push(block);
  }

  /**
   * Add multiple blocks to the page
   */
  public addBlocks(blocks: NotionBlock[]): void {
    this._blocks.push(...blocks);
  }

  /**
   * Clear all blocks from the page
   */
  public clearBlocks(): void {
    this._blocks = [];
  }

  /**
   * Get blocks by type
   */
  public getBlocksByType(type: string): NotionBlock[] {
    return this._blocks.filter(block => block.type === type);
  }

  /**
   * Get text content from all blocks
   */
  public getTextContent(): string {
    return this._blocks
      .map(block => this.extractTextFromBlock(block))
      .filter(text => text.length > 0)
      .join('\n');
  }

  /**
   * Check if page is empty (no blocks)
   */
  public isEmpty(): boolean {
    return this._blocks.length === 0;
  }

  /**
   * Check if page is archived
   */
  public isArchived(): boolean {
    return this.metadata.archived;
  }

  /**
   * Get the page URL
   */
  public getUrl(): string {
    return this.metadata.url;
  }

  /**
   * Get the page ID
   */
  public getId(): string {
    return this.metadata.id;
  }

  /**
   * Update sync status
   */
  public updateSyncStatus(
    contentHash: string,
    syncedBlocks: number,
    errors: string[] = []
  ): void {
    this._syncStatus = {
      lastSyncedAt: new Date(),
      syncedContentHash: contentHash,
      syncedBlocks,
      hasChanges: false,
      syncErrors: errors,
    };
  }

  /**
   * Get sync status
   */
  public getSyncStatus(): NotionSyncStatus | null {
    return this._syncStatus;
  }

  /**
   * Check if content has changed since last sync
   */
  public hasContentChanged(currentContentHash: string): boolean {
    if (!this._syncStatus) {
      return true; // Never synced
    }
    return this._syncStatus.syncedContentHash !== currentContentHash;
  }

  /**
   * Validate that the page is ready for markdown upload
   */
  public validateForUpload(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check if page is archived
    if (this.isArchived()) {
      errors.push('Cannot upload to archived page');
    }

    // Check if page ID is valid UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(this.metadata.id.replace(/-/g, ''))) {
      errors.push('Invalid page ID format');
    }

    // Check if we have a valid URL
    if (!this.metadata.url || !this.metadata.url.startsWith('https://')) {
      errors.push('Invalid or missing page URL');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Calculate content hash for sync comparison
   */
  public calculateContentHash(): string {
    const content = this.getTextContent();
    const blockTypes = this._blocks.map(b => b.type).join(',');
    const combinedContent = `${content}|${blockTypes}|${this._blocks.length}`;
    
    // Simple hash function for content comparison
    let hash = 0;
    for (let i = 0; i < combinedContent.length; i++) {
      const char = combinedContent.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Get content statistics
   */
  public getStats(): {
    blockCount: number;
    characterCount: number;
    wordCount: number;
    lastEditedTime: Date;
  } {
    const textContent = this.getTextContent();
    
    return {
      blockCount: this._blocks.length,
      characterCount: textContent.length,
      wordCount: textContent.split(/\s+/).filter(word => word.length > 0).length,
      lastEditedTime: this.metadata.lastEditedTime,
    };
  }

  /**
   * Convert page to JSON representation
   */
  public toJSON(): object {
    return {
      metadata: {
        ...this.metadata,
        createdTime: this.metadata.createdTime.toISOString(),
        lastEditedTime: this.metadata.lastEditedTime.toISOString(),
      },
      properties: this.properties,
      blocks: this._blocks.map(block => ({
        ...block,
        createdTime: block.createdTime.toISOString(),
        lastEditedTime: block.lastEditedTime.toISOString(),
      })),
      syncStatus: this._syncStatus ? {
        ...this._syncStatus,
        lastSyncedAt: this._syncStatus.lastSyncedAt.toISOString(),
      } : null,
    };
  }

  /**
   * Create a NotionPage from Notion API response
   */
  public static fromNotionResponse(response: PageObjectResponse | PartialPageObjectResponse | any): NotionPage {
    // Type guard to ensure we have the full response
    const isFullResponse = (resp: any): resp is PageObjectResponse => {
      return resp && 'created_time' in resp && 'properties' in resp;
    };

    const metadata: NotionPageMetadata = {
      id: response.id,
      createdTime: new Date(isFullResponse(response) ? response.created_time : new Date()),
      lastEditedTime: new Date(isFullResponse(response) ? response.last_edited_time : new Date()),
      createdBy: isFullResponse(response) ? response.created_by : { id: 'unknown' },
      lastEditedBy: isFullResponse(response) ? response.last_edited_by : { id: 'unknown' },
      parent: isFullResponse(response) ? response.parent as any : { type: 'workspace' },
      archived: isFullResponse(response) ? response.archived : false,
      url: isFullResponse(response) ? response.url : `https://notion.so/${(response as any).id?.replace(/-/g, '') || ''}`,
      publicUrl: isFullResponse(response) ? response.public_url : undefined,
    };

    return new NotionPage(metadata, isFullResponse(response) ? response.properties || {} : {});
  }

  /**
   * Replace all blocks with new ones (for markdown upload)
   */
  public replaceAllBlocks(newBlocks: NotionBlock[]): void {
    this.clearBlocks();
    this.addBlocks(newBlocks);
    
    // Mark sync status as having changes if we had previous sync
    if (this._syncStatus) {
      this._syncStatus.hasChanges = true;
    }
  }

  /**
   * Create an empty NotionPage with minimal required data
   */
  public static createEmpty(pageId: string, title?: string): NotionPage {
    const metadata: NotionPageMetadata = {
      id: pageId,
      createdTime: new Date(),
      lastEditedTime: new Date(),
      createdBy: { id: 'unknown' },
      lastEditedBy: { id: 'unknown' },
      parent: { type: 'workspace' },
      archived: false,
      url: `https://notion.so/${pageId.replace(/-/g, '')}`,
    };

    const properties: NotionPageProperties = {};
    if (title) {
      properties.title = {
        title: [{
          type: 'text',
          text: { content: title },
        }]
      };
    }

    return new NotionPage(metadata, properties);
  }

  private extractTextFromBlock(block: NotionBlock): string {
    // Extract text content based on block type
    try {
      switch (block.type) {
        case 'paragraph':
        case 'heading_1':
        case 'heading_2':
        case 'heading_3':
        case 'bulleted_list_item':
        case 'numbered_list_item':
        case 'quote':
        case 'callout':
          return this.extractRichText(block.content?.[block.type]?.rich_text || []);
        
        case 'code':
          return block.content?.code?.rich_text
            ? this.extractRichText(block.content.code.rich_text)
            : '';
        
        case 'to_do':
          return this.extractRichText(block.content?.to_do?.rich_text || []);
        
        default:
          return '';
      }
    } catch (error) {
      return '';
    }
  }

  private extractRichText(richText: any[]): string {
    if (!Array.isArray(richText)) {
      return '';
    }
    
    return richText
      .map((item: any) => item.text?.content || item.plain_text || '')
      .join('');
  }
}

export default NotionPage;