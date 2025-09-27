import * as fs from 'fs';
import * as path from 'path';
import {
  DatabaseAlias,
  DatabaseAliasMapping,
  DatabaseAliasConfig,
  CreateDatabaseFromAliasRequest,
  CreateDatabaseFromAliasResponse,
  ResolveDatabaseAliasRequest,
  ResolveDatabaseAliasResponse
} from '../../models/DatabaseAlias.js';
import { NotionClientService } from '../../adapters/notion-official/client.js';
// import { DatabaseService } from './DatabaseService.js'; // Removed to simplify

export class DatabaseAliasService {
  private client: NotionClientService;
  // private databaseService: DatabaseService; // Removed to simplify
  private mappingFilePath: string;
  private config: DatabaseAliasConfig;
  private mappingCache?: DatabaseAliasMapping;

  constructor(
    client: NotionClientService,
    config: DatabaseAliasConfig = {},
    mappingFilePath?: string
  ) {
    this.client = client;
    // this.databaseService = new DatabaseService(client); // Removed to simplify
    this.config = {
      defaultNamePrefix: 'Auto DB',
      cacheExpirationMinutes: 60,
      ...config
    };

    // Default mapping file location
    this.mappingFilePath = mappingFilePath || path.join(
      process.cwd(),
      '.notion-markdown',
      'database-aliases.json'
    );
  }

  /**
   * Resolve alias or database ID to actual database ID
   */
  async resolveDatabaseAlias(request: ResolveDatabaseAliasRequest): Promise<ResolveDatabaseAliasResponse> {
    try {
      // Check if it's already a database ID (UUID format)
      if (this.isValidDatabaseId(request.aliasOrId)) {
        return {
          success: true,
          databaseId: request.aliasOrId
        };
      }

      // Load mapping
      const mapping = await this.loadMapping();
      const alias = mapping.aliases[request.aliasOrId];

      if (alias) {
        // Update last used time
        alias.lastUsedAt = new Date().toISOString();
        await this.saveMapping(mapping);

        return {
          success: true,
          databaseId: alias.databaseId,
          alias
        };
      }

      // Auto-create if requested and not found
      if (request.autoCreate && request.autoCreateConfig) {
        const createResult = await this.createDatabaseFromAlias({
          ...request.autoCreateConfig,
          alias: request.aliasOrId
        });

        if (createResult.success) {
          return {
            success: true,
            databaseId: createResult.databaseId!,
            autoCreated: true
          };
        } else {
          return {
            success: false,
            error: `Failed to auto-create database: ${createResult.error}`
          };
        }
      }

      return {
        success: false,
        error: `Database alias '${request.aliasOrId}' not found`
      };

    } catch (error) {
      return {
        success: false,
        error: `Failed to resolve database alias: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Check database permissions for given database ID
   */
  async checkDatabasePermissions(databaseId: string): Promise<{
    hasReadAccess: boolean;
    hasWriteAccess: boolean;
    hasDeleteAccess: boolean;
    error?: string;
  }> {
    try {
      // Try to query database to check access
      const queryResult = await this.client.queryDatabase(databaseId, {
        filter: {},
        pageSize: 1 // Minimal query to test access
      });

      if (queryResult.success && queryResult.data && Array.isArray(queryResult.data)) {
        // Successfully queried database
        return {
          hasReadAccess: true,
          hasWriteAccess: true, // Assuming write access if read works
          hasDeleteAccess: false // Conservative assumption
        };
      }

      return {
        hasReadAccess: false,
        hasWriteAccess: false,
        hasDeleteAccess: false,
        error: 'Unable to access database'
      };

    } catch (error) {
      return {
        hasReadAccess: false,
        hasWriteAccess: false,
        hasDeleteAccess: false,
        error: `Permission check failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Create new database from alias with auto property creation
   */
  async createDatabaseFromAlias(request: CreateDatabaseFromAliasRequest): Promise<CreateDatabaseFromAliasResponse> {
    try {
      // Determine parent page ID
      const parentPageId = request.parentPageId || this.config.defaultParentPageId;
      if (!parentPageId) {
        return {
          success: false,
          alias: request.alias,
          error: 'No parent page ID specified and no default configured'
        };
      }

      // Determine database title
      const title = request.title || this.formatAliasAsTitle(request.alias);

      // Create database properties from schema
      const properties: Record<string, any> = {
        // Always include a title property
        'Name': {
          type: 'title',
          title: {}
        }
      };

      // Add properties from frontmatter/schema
      if (request.initialProperties) {
        for (const [key, value] of Object.entries(request.initialProperties)) {
          if (key !== 'title' && key !== 'Name') {
            properties[key] = this.inferPropertyType(value);
          }
        }
      }

      // For now, database auto-creation requires manual implementation
      // This would need proper Notion API integration
      return {
        success: false,
        alias: request.alias,
        error: 'Database auto-creation not yet fully implemented. Manual creation required.'
      };

    } catch (error) {
      return {
        success: false,
        alias: request.alias,
        error: `Failed to create database: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Add or update alias mapping
   */
  async addAlias(alias: string, databaseId: string, parentPageId: string, title?: string): Promise<void> {
    const mapping = await this.loadMapping();

    mapping.aliases[alias] = {
      alias,
      databaseId,
      parentPageId,
      title: title || alias,
      createdAt: new Date().toISOString(),
      lastUsedAt: new Date().toISOString(),
      autoCreated: false
    };

    mapping.lastUpdated = new Date().toISOString();
    await this.saveMapping(mapping);
  }

  /**
   * Remove alias mapping
   */
  async removeAlias(alias: string): Promise<void> {
    const mapping = await this.loadMapping();
    delete mapping.aliases[alias];
    mapping.lastUpdated = new Date().toISOString();
    await this.saveMapping(mapping);
  }

  /**
   * List all aliases
   */
  async listAliases(): Promise<DatabaseAlias[]> {
    const mapping = await this.loadMapping();
    return Object.values(mapping.aliases);
  }

  /**
   * Load mapping from file
   */
  private async loadMapping(): Promise<DatabaseAliasMapping> {
    if (this.mappingCache) {
      return this.mappingCache;
    }

    try {
      // Ensure directory exists
      const dir = path.dirname(this.mappingFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      if (fs.existsSync(this.mappingFilePath)) {
        const content = fs.readFileSync(this.mappingFilePath, 'utf-8');
        this.mappingCache = JSON.parse(content);
      } else {
        // Create default mapping
        this.mappingCache = {
          version: '1.0',
          config: this.config,
          aliases: {},
          lastUpdated: new Date().toISOString()
        };
        await this.saveMapping(this.mappingCache);
      }

      return this.mappingCache;
    } catch (error) {
      throw new Error(`Failed to load database aliases: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Save mapping to file
   */
  private async saveMapping(mapping: DatabaseAliasMapping): Promise<void> {
    try {
      const content = JSON.stringify(mapping, null, 2);
      fs.writeFileSync(this.mappingFilePath, content, 'utf-8');
      this.mappingCache = mapping;
    } catch (error) {
      throw new Error(`Failed to save database aliases: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Check if string is a valid database ID (UUID format)
   */
  private isValidDatabaseId(str: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;
    return uuidRegex.test(str.replace(/-/g, ''));
  }

  /**
   * Format alias as human-readable title
   */
  private formatAliasAsTitle(alias: string): string {
    return alias
      .split(/[-_]/)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  }

  /**
   * Infer Notion property type from frontmatter value
   */
  private inferPropertyType(value: any): any {
    if (typeof value === 'string') {
      // Check for date patterns
      if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
        return { type: 'date', date: {} };
      }
      // Check for URL patterns
      if (/^https?:\/\//.test(value)) {
        return { type: 'url', url: {} };
      }
      // Check for email patterns
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        return { type: 'email', email: {} };
      }
      // Default to rich text
      return { type: 'rich_text', rich_text: {} };
    } else if (typeof value === 'number') {
      return { type: 'number', number: {} };
    } else if (typeof value === 'boolean') {
      return { type: 'checkbox', checkbox: {} };
    } else if (Array.isArray(value)) {
      return { type: 'multi_select', multi_select: { options: [] } };
    } else {
      return { type: 'rich_text', rich_text: {} };
    }
  }
}