/**
 * Official Notion SDK Adapter - Barrel Export
 */

export { NotionOfficialAdapter, NotionOfficialAdapterFactory } from './adapter.js';
export { NotionClientService } from './client.js';

// Re-export types for convenience
export type {
  INotionAdapter,
  INotionAdapterFactory,
  NotionAdapterOptions
} from '../../core/interfaces/notion-adapter.js';