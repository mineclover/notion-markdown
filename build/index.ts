/**
 * Notion Markdown Library - Bundled Entry Point
 */

// Direct imports without .js extension for bundling
import { MarkdownFile } from '../lib/notion-markdown/core/models/markdown-file';
import { NotionPage, NotionPageMetadata } from '../lib/notion-markdown/core/models/notion-page';
import { NotionBlock, RichText } from '../lib/notion-markdown/core/models/notion-block';
import { ConversionMapping, MarkdownElement } from '../lib/notion-markdown/core/models/conversion-mapping';
import { APIConfig } from '../lib/notion-markdown/core/models/api-config';
import { DatabasePage } from '../lib/notion-markdown/core/models/DatabasePage';
import { FrontmatterProperties } from '../lib/notion-markdown/core/models/FrontmatterProperties';
import { PropertyValue } from '../lib/notion-markdown/core/models/PropertyValue';
import { DatabaseSchema } from '../lib/notion-markdown/core/models/DatabaseSchema';
import { DatabaseValidationError, DatabaseValidationErrorCollection } from '../lib/notion-markdown/core/models/DatabaseValidationError';
import { TestMarkdownFile } from '../lib/notion-markdown/core/models/TestMarkdownFile';

import { FileReaderService } from '../lib/notion-markdown/services/markdown/file-reader';
import { MarkdownParserService } from '../lib/notion-markdown/services/markdown/parser';
import { BlockConverterService } from '../lib/notion-markdown/services/markdown/block-converter';
import { DatabaseService } from '../lib/notion-markdown/services/database/DatabaseService';
import { FrontmatterParser } from '../lib/notion-markdown/services/markdown/frontmatter-parser';
import { DatabaseValidator } from '../lib/notion-markdown/services/database/DatabaseValidator';
import { PropertyTypeMapper } from '../lib/notion-markdown/services/database/PropertyTypeMapper';
import { SchemaIntrospectionService } from '../lib/notion-markdown/services/database/SchemaIntrospectionService';

import { NotionClientService } from '../lib/notion-markdown/adapters/notion-official/client';
import { createNotionAdapter, getAvailableAdapters } from '../lib/notion-markdown/adapters/factory';
import { EnvironmentAdapter, defaultEnvironmentAdapter } from '../lib/notion-markdown/adapters/environment/environment-adapter';
import { IEnvironmentAdapter } from '../lib/notion-markdown/core/interfaces/notion-adapter';

import { SyncEngine, SyncRequest, SyncResult, SyncOptions } from '../lib/notion-markdown/services/sync/sync-engine';
import { Validator, ValidationResult } from '../lib/notion-markdown/services/sync/validator';

import {
  syncMarkdownToNotion,
  validateMarkdown,
  testNotionConnection,
  sync,
  validate,
  uploadToDatabase,
  uploadToDatabaseLegacy,
  uploadToDatabaseWithAlias,
  getDatabaseSchema,
  validateDatabaseFrontmatter,
  createSyncEngine,
  createValidator,
  createConfig,
  SyncOptionsLegacy,
  SyncResultLegacy,
  ValidationOptions,
  ValidationResultLegacy,
  ConnectionTestResult,
  DatabaseUploadOptions,
  DatabaseUploadResult,
  DatabaseSchemaResult,
  SyncRequestContract,
  SyncResponseContract,
  ValidateRequestContract,
  ValidateResponseContract,
  DatabaseUploadRequest,
  DatabaseUploadResponse,
  DatabaseValidationRequest,
  DatabaseValidationResult
} from '../lib/notion-markdown/index';

// Export everything
export {
  // Core Models
  MarkdownFile,
  NotionPage,
  NotionPageMetadata,
  NotionBlock,
  RichText,
  ConversionMapping,
  MarkdownElement,
  APIConfig,
  DatabasePage,
  FrontmatterProperties,
  PropertyValue,
  DatabaseSchema,
  DatabaseValidationError,
  DatabaseValidationErrorCollection,
  TestMarkdownFile,

  // Services
  FileReaderService,
  MarkdownParserService,
  BlockConverterService,
  DatabaseService,
  FrontmatterParser,
  DatabaseValidator,
  PropertyTypeMapper,
  SchemaIntrospectionService,

  // Adapters
  NotionClientService,
  createNotionAdapter,
  getAvailableAdapters,
  EnvironmentAdapter,
  defaultEnvironmentAdapter,

  // Interfaces
  IEnvironmentAdapter,

  // Core Sync Logic
  SyncEngine,
  SyncRequest,
  SyncResult,
  SyncOptions,
  Validator,
  ValidationResult,

  // Main API Functions
  syncMarkdownToNotion,
  validateMarkdown,
  testNotionConnection,
  sync,
  validate,
  uploadToDatabase,
  uploadToDatabaseLegacy,
  uploadToDatabaseWithAlias,
  getDatabaseSchema,
  validateDatabaseFrontmatter,
  createSyncEngine,
  createValidator,
  createConfig,

  // Types
  SyncOptionsLegacy,
  SyncResultLegacy,
  ValidationOptions,
  ValidationResultLegacy,
  ConnectionTestResult,
  DatabaseUploadOptions,
  DatabaseUploadResult,
  DatabaseSchemaResult,
  SyncRequestContract,
  SyncResponseContract,
  ValidateRequestContract,
  ValidateResponseContract,
  DatabaseUploadRequest,
  DatabaseUploadResponse,
  DatabaseValidationRequest,
  DatabaseValidationResult
};

// Default export
const NotionMarkdown = {
  // Main API
  syncMarkdownToNotion,
  validateMarkdown,
  testNotionConnection,
  uploadToDatabase,
  getDatabaseSchema,

  // Factories
  createSyncEngine,
  createValidator,
  createConfig,

  // Classes
  SyncEngine,
  DatabaseService,
  MarkdownFile,
  NotionPage,
  APIConfig,

  // Adapters
  NotionClientService,
  createNotionAdapter,
  getAvailableAdapters,
  EnvironmentAdapter,
  defaultEnvironmentAdapter
};

export default NotionMarkdown;