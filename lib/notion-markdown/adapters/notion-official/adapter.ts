/**
 * Official Notion SDK Adapter
 *
 * Wraps the @notionhq/client SDK to implement our common interface
 */

import { NotionClientService } from './client.js';
import type {
  INotionAdapter,
  INotionAdapterFactory,
  NotionAdapterOptions,
  NotionPage,
  NotionDatabase,
  NotionBlock
} from '../../core/interfaces/notion-adapter.js';

export class NotionOfficialAdapter implements INotionAdapter {
  private client: NotionClientService;

  constructor(options: NotionAdapterOptions) {
    this.client = new NotionClientService(options);
  }

  async testConnection() {
    return await this.client.testConnection();
  }

  async getPage(pageId: string): Promise<NotionPage> {
    const response = await this.client.getPage(pageId);
    if (!response.success || !response.data) {
      throw new Error(`Failed to get page: ${response.error || 'Unknown error'}`);
    }

    const page = response.data;
    return {
      id: page.metadata?.id || page.id,
      title: this.extractTitleFromProperties(page.properties) || '',
      url: page.metadata?.url || '',
      createdTime: page.metadata?.createdTime?.toISOString() || new Date().toISOString(),
      lastEditedTime: page.metadata?.lastEditedTime?.toISOString() || new Date().toISOString(),
      properties: page.properties || {}
    };
  }

  async createPage(data: {
    parent: { page_id: string } | { database_id: string };
    properties?: Record<string, any>;
    children?: NotionBlock[];
  }): Promise<NotionPage> {
    // Convert parent to the format expected by NotionClientService
    const parent = 'page_id' in data.parent
      ? { page_id: data.parent.page_id, type: 'page_id' as const }
      : { database_id: data.parent.database_id, type: 'database_id' as const };

    const response = await this.client.createPage({
      parent,
      properties: data.properties || {},
      children: data.children?.map(block => block.content) || []
    });

    if (!response.success || !response.data) {
      throw new Error(`Failed to create page: ${response.error || 'Unknown error'}`);
    }

    const page = response.data;
    return {
      id: page.metadata?.id || page.id,
      title: this.extractTitleFromProperties(page.properties) || '',
      url: page.metadata?.url || '',
      createdTime: page.metadata?.createdTime?.toISOString() || new Date().toISOString(),
      lastEditedTime: page.metadata?.lastEditedTime?.toISOString() || new Date().toISOString(),
      properties: page.properties || {}
    };
  }

  async updatePage(pageId: string, data: {
    properties?: Record<string, any>;
    archived?: boolean;
  }): Promise<NotionPage> {
    const response = await this.client.updatePage({
      pageId,
      properties: data.properties,
      archived: data.archived
    });

    if (!response.success || !response.data) {
      throw new Error(`Failed to update page: ${response.error || 'Unknown error'}`);
    }

    const page = response.data;
    return {
      id: page.metadata?.id || page.id,
      title: this.extractTitleFromProperties(page.properties) || '',
      url: page.metadata?.url || '',
      createdTime: page.metadata?.createdTime?.toISOString() || new Date().toISOString(),
      lastEditedTime: page.metadata?.lastEditedTime?.toISOString() || new Date().toISOString(),
      properties: page.properties || {}
    };
  }

  async getPageBlocks(pageId: string): Promise<NotionBlock[]> {
    const response = await this.client.getPageBlocks(pageId);

    if (!response.success || !response.data) {
      throw new Error(`Failed to get page blocks: ${response.error || 'Unknown error'}`);
    }

    return response.data.map(block => ({
      id: block.id,
      type: block.type,
      content: block,
      children: []
    }));
  }

  async appendBlocks(pageId: string, blocks: NotionBlock[]): Promise<void> {
    const notionBlocks = blocks.map(block => block.content);
    const response = await this.client.appendBlocks({ pageId, blocks: notionBlocks });

    if (!response.success) {
      throw new Error(`Failed to append blocks: ${response.error || 'Unknown error'}`);
    }
  }

  async getDatabase(databaseId: string): Promise<NotionDatabase> {
    // This would need to be implemented in the client
    throw new Error('getDatabase not yet implemented in NotionClientService');
  }

  async queryDatabase(databaseId: string, query?: any): Promise<NotionPage[]> {
    // This would need to be implemented in the client
    throw new Error('queryDatabase not yet implemented in NotionClientService');
  }

  async search(query: string, options?: any): Promise<NotionPage[]> {
    const response = await this.client.searchPages({ query, ...options });

    if (!response.success || !response.data) {
      throw new Error(`Failed to search: ${response.error || 'Unknown error'}`);
    }

    return response.data.map(page => ({
      id: page.metadata?.id || page.id,
      title: this.extractTitleFromProperties(page.properties) || '',
      url: page.metadata?.url || '',
      createdTime: page.metadata?.createdTime?.toISOString() || new Date().toISOString(),
      lastEditedTime: page.metadata?.lastEditedTime?.toISOString() || new Date().toISOString(),
      properties: page.properties || {}
    }));
  }
}

export class NotionOfficialAdapterFactory implements INotionAdapterFactory {
  createAdapter(options: NotionAdapterOptions): INotionAdapter {
    return new NotionOfficialAdapter(options);
  }

  getSupportedVersions(): string[] {
    return ['2022-06-28', '2023-08-01', '2025-09-03'];
  }

  getAdapterName(): string {
    return 'notion-official';
  }

  private extractTitleFromProperties(properties?: any): string {
    if (!properties) return '';

    const titleProperty = Object.values(properties).find((prop: any) => prop.type === 'title');
    if (titleProperty && titleProperty.title && titleProperty.title.length > 0) {
      return titleProperty.title[0].plain_text || titleProperty.title[0].text?.content || '';
    }

    return '';
  }
}

export class NotionOfficialAdapterFactory implements INotionAdapterFactory {
  createAdapter(options: NotionAdapterOptions): INotionAdapter {
    return new NotionOfficialAdapter(options);
  }

  getSupportedVersions(): string[] {
    return ['2022-06-28', '2023-08-01', '2025-09-03'];
  }

  getAdapterName(): string {
    return 'notion-official';
  }
}