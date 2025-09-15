/**
 * Shared TypeScript types for the Notion Markdown library
 */

// Re-export interface types
export type {
  INotionAdapter,
  INotionAdapterFactory,
  NotionAdapterOptions,
  NotionPage,
  NotionDatabase,
  NotionBlock
} from '../interfaces/notion-adapter.js';

// Core business logic types
export interface SyncOptions {
  overwrite?: boolean;
  validateBeforeSync?: boolean;
  dryRun?: boolean;
  batchSize?: number;
}

export interface SyncResult {
  success: boolean;
  notionPageId: string;
  blocksCreated: number;
  blocksUpdated: number;
  blocksSkipped: number;
  metadata: {
    syncDuration: number;
    originalFile: string;
  };
  syncedAt: Date;
  error?: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  metadata?: {
    fileSize: number;
    blockCount: number;
    validationDuration: number;
  };
}

// Configuration types
export interface LibraryConfig {
  notion: {
    apiKey: string;
    apiVersion?: string;
    adapter?: string; // Which adapter to use
  };
  sync: SyncOptions;
  logging: {
    level: 'debug' | 'info' | 'warn' | 'error' | 'silent';
    enableLogging: boolean;
  };
}