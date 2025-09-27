/**
 * Notion Markdown Library - Bundled Entry Point
 */

import {
	defaultEnvironmentAdapter,
	EnvironmentAdapter,
} from "../lib/notion-markdown/adapters/environment/environment-adapter";
import {
	createNotionAdapter,
	getAvailableAdapters,
} from "../lib/notion-markdown/adapters/factory";
import { NotionClientService } from "../lib/notion-markdown/adapters/notion-official/client";
import { IEnvironmentAdapter } from "../lib/notion-markdown/core/interfaces/notion-adapter";
import { APIConfig } from "../lib/notion-markdown/core/models/api-config";
import {
	ConversionMapping,
	MarkdownElement,
} from "../lib/notion-markdown/core/models/conversion-mapping";
import { DatabasePage } from "../lib/notion-markdown/core/models/DatabasePage";
import { DatabaseSchema } from "../lib/notion-markdown/core/models/DatabaseSchema";
import {
	DatabaseValidationError,
	DatabaseValidationErrorCollection,
} from "../lib/notion-markdown/core/models/DatabaseValidationError";
import { FrontmatterProperties } from "../lib/notion-markdown/core/models/FrontmatterProperties";
// Direct imports without .js extension for bundling
import { MarkdownFile } from "../lib/notion-markdown/core/models/markdown-file";
import {
	NotionBlock,
	RichText,
} from "../lib/notion-markdown/core/models/notion-block";
import {
	NotionPage,
	NotionPageMetadata,
} from "../lib/notion-markdown/core/models/notion-page";
import { PropertyValue } from "../lib/notion-markdown/core/models/PropertyValue";
import { TestMarkdownFile } from "../lib/notion-markdown/core/models/TestMarkdownFile";
import {
	ConnectionTestResult,
	createConfig,
	createSyncEngine,
	createValidator,
	DatabaseSchemaResult,
	DatabaseUploadOptions,
	DatabaseUploadRequest,
	DatabaseUploadResponse,
	DatabaseUploadResult,
	DatabaseValidationRequest,
	DatabaseValidationResult,
	getDatabaseSchema,
	SyncRequestContract,
	SyncResponseContract,
	sync,
	syncMarkdownToNotion,
	testNotionConnection,
	uploadToDatabase,
		uploadToDatabaseWithAlias,
	ValidateRequestContract,
	ValidateResponseContract,
	ValidationOptions,
	validate,
	validateDatabaseFrontmatter,
	validateMarkdown,
} from "../lib/notion-markdown/index";
import { DatabaseService } from "../lib/notion-markdown/services/database/DatabaseService";
import { DatabaseValidator } from "../lib/notion-markdown/services/database/DatabaseValidator";
import { PropertyTypeMapper } from "../lib/notion-markdown/services/database/PropertyTypeMapper";
import { SchemaIntrospectionService } from "../lib/notion-markdown/services/database/SchemaIntrospectionService";
import { BlockConverterService } from "../lib/notion-markdown/services/markdown/block-converter";
import { FileReaderService } from "../lib/notion-markdown/services/markdown/file-reader";
import { FrontmatterParser } from "../lib/notion-markdown/services/markdown/frontmatter-parser";
import { MarkdownParserService } from "../lib/notion-markdown/services/markdown/parser";
import {
	SyncEngine,
	SyncOptions,
	SyncRequest,
	SyncResult,
} from "../lib/notion-markdown/services/sync/sync-engine";
import {
	ValidationResult,
	Validator,
} from "../lib/notion-markdown/services/sync/validator";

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
		uploadToDatabaseWithAlias,
	getDatabaseSchema,
	validateDatabaseFrontmatter,
	createSyncEngine,
	createValidator,
	createConfig,
	// Types
	ValidationOptions,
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
	DatabaseValidationResult,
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
	defaultEnvironmentAdapter,
};

export default NotionMarkdown;
