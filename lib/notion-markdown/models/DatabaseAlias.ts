/**
 * Database Alias Management System
 *
 * Allows users to use meaningful aliases instead of UUIDs for database operations.
 * Supports automatic database creation when alias is not found.
 */

export interface DatabaseAlias {
  /** User-friendly alias name */
  alias: string;
  /** Actual Notion database ID */
  databaseId: string;
  /** Parent page ID where database is located */
  parentPageId: string;
  /** Database title in Notion */
  title: string;
  /** When this mapping was created */
  createdAt: string;
  /** When this mapping was last used */
  lastUsedAt: string;
  /** Auto-created flag */
  autoCreated: boolean;
  /** Schema information */
  schema?: {
    /** Number of properties */
    propertyCount: number;
    /** Data sources count */
    dataSourcesCount: number;
    /** Last schema update */
    lastSchemaUpdate: string;
  };
}

export interface DatabaseAliasConfig {
  /** Default parent page ID for auto-created databases */
  defaultParentPageId?: string;
  /** Default database name prefix */
  defaultNamePrefix?: string;
  /** Cache expiration time in minutes */
  cacheExpirationMinutes?: number;
}

export interface DatabaseAliasMapping {
  /** Version of the mapping format */
  version: string;
  /** Configuration */
  config: DatabaseAliasConfig;
  /** Alias mappings */
  aliases: Record<string, DatabaseAlias>;
  /** When mapping was last updated */
  lastUpdated: string;
}

export interface CreateDatabaseFromAliasRequest {
  /** Alias name to create */
  alias: string;
  /** Database title (optional, defaults to alias) */
  title?: string;
  /** Parent page ID (optional, uses config default) */
  parentPageId?: string;
  /** Initial properties from frontmatter */
  initialProperties?: Record<string, any>;
  /** Data source schema from local file */
  dataSourceSchema?: {
    properties: Record<string, any>;
    title: string;
  };
}

export interface CreateDatabaseFromAliasResponse {
  success: boolean;
  alias: string;
  databaseId?: string;
  parentPageId?: string;
  title?: string;
  propertiesCreated?: string[];
  autoCreated?: boolean;
  error?: string;
}

export interface ResolveDatabaseAliasRequest {
  /** Alias or database ID to resolve */
  aliasOrId: string;
  /** Whether to auto-create if not found */
  autoCreate?: boolean;
  /** Auto-creation configuration */
  autoCreateConfig?: CreateDatabaseFromAliasRequest;
}

export interface ResolveDatabaseAliasResponse {
  success: boolean;
  /** Resolved database ID */
  databaseId?: string;
  /** Alias information */
  alias?: DatabaseAlias;
  /** Whether database was auto-created */
  autoCreated?: boolean;
  error?: string;
}