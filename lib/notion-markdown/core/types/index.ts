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

// Database Schema Synchronization & Backup System Types

export interface CompositeKey {
  schemaId: string;
  dataSourceId: string;
}

export interface SchemaProperty {
  id: string;
  name: string;
  type: string;
  config: Record<string, any>;
}

export interface BackupMetadata {
  createdAt: Date;
  schemaVersion: string;
  checksum: string;
  backupSize: number;
}

export interface SyncStatusInfo {
  id: string;
  status: SyncStatusEnum;
  startedAt: Date;
  completedAt?: Date;
  error?: string;
}

export interface PropertyMapping {
  propertyId: string;
  propertyName?: string;
  propertyType?: string;
  notionConfig: Record<string, any>;
  notionApiConfig?: Record<string, any>;
  dependsOn: string[];
  dependencies: Array<{
    category: DependencyCategoryEnum;
    targetProperty: string;
    criticality: number;
  }>;
  criticalityScore: number;
  dependencyCategory?: DependencyCategoryEnum;
  validationRules?: string[];
  isSystemProperty?: boolean;
  lastValidated?: Date;
  metadata?: Record<string, any>;
}

export enum SyncStatusEnum {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
  RETRYING = 'retrying'
}

export enum DependencyCategoryEnum {
  INDEPENDENT = 'independent',
  DEPENDENT = 'dependent',
  CIRCULAR = 'circular',
  STRUCTURAL = 'structural',
  FUNCTIONAL = 'functional',
  COSMETIC = 'cosmetic',
  COMPUTED = 'computed'
}