#!/usr/bin/env node
/**
 * CLI Interface for Notion Markdown
 *
 * Simple command-line interface for uploading markdown files to Notion
 */

// Load environment variables first
import 'dotenv/config';

import { syncMarkdownToNotion, validateMarkdown, testNotionConnection } from '../index.js';
import { ConfigLoader } from '../core/config/config-loader.js';
import { Logger } from '../core/utils/logger.js';
import { ErrorHandler } from '../core/utils/error-handler.js';
import { UploadToDatabaseCommand } from './UploadToDatabaseCommand.js';
import { ValidateDatabaseCommand } from './ValidateDatabaseCommand.js';
import { InspectDatabaseCommand } from './InspectDatabaseCommand.js';
import { GenerateTestDataCommand } from './GenerateTestDataCommand.js';
import { DownloadPageCommand } from './DownloadPageCommand.js';
import { SplitUploadCommand } from './SplitUploadCommand.js';
import { BackupSchemaCommand } from './BackupSchemaCommand.js';
import { CheckSchemaExistsCommand } from './CheckSchemaExistsCommand.js';
import { SyncCheckCommand } from './SyncCheckCommand.js';
import { ListSyncOperationsCommand } from './ListSyncOperationsCommand.js';
import { VerifyBackupCommand } from './VerifyBackupCommand.js';

interface ParsedArgs {
  command?: 'sync' | 'validate' | 'test' | 'config' | 'upload-to-database' | 'validate-database' | 'inspect-database' | 'generate-test-data' | 'download-page' | 'split-upload' | 'backup-schema' | 'check-schema-exists' | 'sync-check' | 'list-sync-operations' | 'verify-backup';
  file?: string;
  pageId?: string;
  databaseId?: string;
  apiKey?: string;
  help?: boolean;
  version?: boolean;
  verbose?: boolean;
  debug?: boolean;
  dryRun?: boolean;
  overwrite?: boolean;
  noOverwrite?: boolean;
  validateOnly?: boolean;
  format?: 'simple' | 'json' | 'structured' | 'compact';
  logLevel?: 'error' | 'warn' | 'info' | 'debug';
  configPath?: string;
  showConfig?: boolean;
  // Database-specific options
  strictMode?: boolean;
  checkSchema?: boolean;
  checkFrontmatter?: boolean;
  checkProperties?: boolean;
  outputDir?: string;
  count?: number;
  includeValid?: boolean;
  includeInvalid?: boolean;
  includeEdgeCases?: boolean;
  showProperties?: boolean;
  showStats?: boolean;
  showMappings?: boolean;
  frontmatterKeys?: string[];
  scenarios?: string[];
  overwriteFiles?: boolean;
  // Split upload options
  maxBlocks?: number;
  delay?: number;
  maxRetries?: number;
  includeNavigation?: boolean;
  chunkNaming?: string;
  continueOnError?: boolean;
  // Schema sync options
  schemaId?: string;
  dataSourceId?: string;
  userInitiated?: boolean;
  autoBackup?: boolean;
  waitForCompletion?: boolean;
  timeout?: number;
  includeProperties?: boolean;
  validateBackup?: boolean;
  checkIntegrity?: boolean;
  checkBackups?: boolean;
  checkSync?: boolean;
  checkMetadata?: boolean;
  compareWithLive?: boolean;
  repairCorruption?: boolean;
  status?: string;
  sortBy?: string;
  sortOrder?: string;
  showStatistics?: boolean;
  limit?: number;
  offset?: number;
}

function parseArgs(): ParsedArgs {
  const args = process.argv.slice(2);
  const parsed: ParsedArgs = {};
  
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case 'sync':
      case 'validate':
      case 'test':
      case 'config':
      case 'upload-to-database':
      case 'validate-database':
      case 'inspect-database':
      case 'generate-test-data':
      case 'download-page':
      case 'split-upload':
      case 'backup-schema':
      case 'check-schema-exists':
      case 'sync-check':
      case 'list-sync-operations':
      case 'verify-backup':
        if (!parsed.command) parsed.command = arg;
        break;
      case '--file':
      case '-f':
        parsed.file = args[++i];
        break;
      case '--page-id':
      case '-p':
        parsed.pageId = args[++i];
        break;
      case '--database-id':
      case '-d':
        parsed.databaseId = args[++i];
        break;
      case '--api-key':
      case '-k':
        parsed.apiKey = args[++i];
        break;
      case '--help':
      case '-h':
        parsed.help = true;
        break;
      case '--version':
        parsed.version = true;
        break;
      case '--verbose':
      case '-v':
        parsed.verbose = true;
        break;
      case '--dry-run':
        parsed.dryRun = true;
        break;
      case '--debug':
        parsed.debug = true;
        break;
      case '--overwrite':
        parsed.overwrite = true;
        break;
      case '--no-overwrite':
        parsed.noOverwrite = true;
        break;
      case '--validate-only':
        parsed.validateOnly = true;
        break;
      case '--format':
        parsed.format = args[++i] as any;
        break;
      case '--log-level':
        parsed.logLevel = args[++i] as any;
        break;
      case '--config-path':
        parsed.configPath = args[++i];
        break;
      case '--show-config':
        parsed.showConfig = true;
        break;
      // Database-specific flags
      case '--strict-mode':
        parsed.strictMode = true;
        break;
      case '--no-schema':
        parsed.checkSchema = false;
        break;
      case '--no-frontmatter':
        parsed.checkFrontmatter = false;
        break;
      case '--no-properties':
        parsed.checkProperties = false;
        break;
      case '--output-dir':
      case '-o':
        parsed.outputDir = args[++i];
        break;
      case '--count':
        parsed.count = parseInt(args[++i]);
        break;
      case '--include-valid':
        parsed.includeValid = true;
        break;
      case '--include-invalid':
        parsed.includeInvalid = true;
        break;
      case '--include-edge-cases':
        parsed.includeEdgeCases = true;
        break;
      case '--show-properties':
        parsed.showProperties = true;
        break;
      case '--show-stats':
        parsed.showStats = true;
        break;
      case '--show-mappings':
        parsed.showMappings = true;
        break;
      case '--frontmatter-keys':
        parsed.frontmatterKeys = args[++i].split(',');
        break;
      case '--scenarios':
        parsed.scenarios = args[++i].split(',');
        break;
      case '--overwrite-files':
        parsed.overwriteFiles = true;
        break;
      // Split upload options
      case '--max-blocks':
        parsed.maxBlocks = parseInt(args[++i]);
        break;
      case '--delay':
        parsed.delay = parseInt(args[++i]);
        break;
      case '--max-retries':
        parsed.maxRetries = parseInt(args[++i]);
        break;
      case '--no-navigation':
        parsed.includeNavigation = false;
        break;
      case '--chunk-naming':
        parsed.chunkNaming = args[++i];
        break;
      case '--stop-on-error':
        parsed.continueOnError = false;
        break;
      // Schema sync options
      case '--schema-id':
        parsed.schemaId = args[++i];
        break;
      case '--data-source-id':
        parsed.dataSourceId = args[++i];
        break;
      case '--user-initiated':
        parsed.userInitiated = true;
        break;
      case '--auto-backup':
        parsed.autoBackup = true;
        break;
      case '--no-auto-backup':
        parsed.autoBackup = false;
        break;
      case '--wait-completion':
        parsed.waitForCompletion = true;
        break;
      case '--timeout':
        parsed.timeout = parseInt(args[++i]);
        break;
      case '--include-properties':
        parsed.includeProperties = true;
        break;
      case '--validate-backup':
        parsed.validateBackup = true;
        break;
      case '--check-integrity':
        parsed.checkIntegrity = true;
        break;
      case '--no-integrity':
        parsed.checkIntegrity = false;
        break;
      case '--check-backups':
        parsed.checkBackups = true;
        break;
      case '--check-sync':
        parsed.checkSync = true;
        break;
      case '--check-metadata':
        parsed.checkMetadata = true;
        break;
      case '--no-metadata':
        parsed.checkMetadata = false;
        break;
      case '--compare-live':
        parsed.compareWithLive = true;
        break;
      case '--repair-corruption':
        parsed.repairCorruption = true;
        break;
      case '--status':
        parsed.status = args[++i];
        break;
      case '--sort-by':
        parsed.sortBy = args[++i];
        break;
      case '--sort-order':
        parsed.sortOrder = args[++i];
        break;
      case '--limit':
        parsed.limit = parseInt(args[++i]);
        break;
      case '--offset':
        parsed.offset = parseInt(args[++i]);
        break;
    }
  }
  
  return parsed;
}

function showHelp() {
  console.log(`
Notion Markdown CLI - Upload markdown files to Notion

Usage:
  notion-markdown <command> [options]

Commands:
  sync                     Upload markdown file to Notion page
  validate                 Validate markdown file without uploading
  test                     Test Notion API connection
  config                   Show current configuration and validation
  upload-to-database       Upload markdown file to Notion database
  validate-database        Validate markdown against database schema
  inspect-database         Inspect database schema and properties
  generate-test-data       Generate test markdown files for validation
  download-page            Download Notion page content as markdown
  split-upload             Split large documents and upload with rate limiting
  backup-schema            Create database schema backup
  check-schema-exists      Check if schema exists using composite keys
  sync-check               Initiate and check database schema synchronization
  list-sync-operations     List and filter synchronization operations
  verify-backup            Verify database schema backup integrity

Options:
  -f, --file <path>        Markdown file to process or output path for download
  -p, --page-id <id>       Target Notion page ID
  -d, --database-id <id>   Target Notion database ID (for new pages)
  -k, --api-key <key>      Notion API key (or set NOTION_API_KEY env var)
  --overwrite              Overwrite existing page content (default: true)
  --no-overwrite           Append to existing page content
  --validate-only          Only validate, don't upload
  --dry-run               Show what would be done without making changes
  -v, --verbose           Verbose output
  --debug                 Enable debug logging
  --format <type>         Output format: simple, json, structured, compact
  --log-level <level>     Log level: error, warn, info, debug
  --config-path <path>    Path to configuration directory
  --show-config           Show current configuration
  -h, --help              Show this help message
  --version               Show version information

Database-Specific Options:
  --strict-mode            Enable strict validation mode
  --no-schema              Skip database schema validation
  --no-frontmatter         Skip frontmatter validation
  --no-properties          Skip property type validation
  -o, --output-dir <path>  Output directory for generated files
  --count <n>              Number of test files to generate
  --include-valid          Include valid test scenarios
  --include-invalid        Include invalid test scenarios
  --include-edge-cases     Include edge case test scenarios
  --show-properties        Show database properties
  --show-stats             Show database statistics
  --show-mappings          Show property mapping suggestions
  --frontmatter-keys <keys> Comma-separated list of frontmatter keys
  --scenarios <scenarios>  Comma-separated list of test scenarios
  --overwrite-files        Overwrite existing test files

Split Upload Options:
  --max-blocks <n>         Maximum blocks per chunk (default: 90)
  --delay <ms>             Delay between uploads in milliseconds (default: 2000)
  --max-retries <n>        Maximum retry attempts per chunk (default: 3)
  --no-navigation          Don't add navigation links between chunks
  --chunk-naming <type>    Naming strategy: sequential|heading-based|custom
  --stop-on-error          Stop on first error instead of continuing

Schema Sync Options:
  --schema-id <id>         Database schema ID
  --data-source-id <id>    Data source ID for composite key
  --user-initiated         Mark operation as user-initiated
  --auto-backup            Enable automatic backup creation (default: true)
  --no-auto-backup         Disable automatic backup creation
  --wait-completion        Wait for sync completion
  --timeout <seconds>      Timeout for sync completion (default: 300)
  --include-properties     Include property mapping in backup
  --validate-backup        Validate backup after creation
  --check-integrity        Check backup data integrity (default: true)
  --no-integrity           Skip integrity checks
  --check-backups          Check backup existence
  --check-sync             Check sync status
  --check-metadata         Check metadata validity (default: true)
  --no-metadata            Skip metadata checks
  --compare-live           Compare backup with live schema
  --repair-corruption      Attempt to repair corruption automatically
  --status <status>        Filter by sync status (PENDING|IN_PROGRESS|COMPLETED|FAILED)
  --sort-by <field>        Sort by field (created|updated|status|health)
  --sort-order <order>     Sort order (asc|desc)
  --show-stats             Show operation statistics
  --limit <n>              Limit number of results (default: 50)
  --offset <n>             Offset for pagination (default: 0)

Examples:
  # Upload a file to a specific page
  notion-markdown sync -f README.md -p abc123def456

  # Upload markdown to database with frontmatter mapping
  notion-markdown upload-to-database -f article.md -d abc123def456

  # Validate markdown against database schema
  notion-markdown validate-database -f article.md -d abc123def456 --strict-mode

  # Inspect database schema
  notion-markdown inspect-database -d abc123def456 --format structured

  # Generate test data for database validation
  notion-markdown generate-test-data -d abc123def456 -o ./test-data --include-edge-cases

  # Validate a file without uploading
  notion-markdown validate -f docs/guide.md

  # Test API connection
  notion-markdown test -k your-api-key

  # Dry run to see what would be uploaded
  notion-markdown sync -f content.md -p abc123def456 --dry-run

  # Show current configuration
  notion-markdown config --show-config

  # Sync with debug logging
  notion-markdown sync -f README.md -p abc123def456 --debug --format structured

  # Split large document and upload to database
  notion-markdown split-upload -f large-document.md -d abc123def456

  # Split upload with custom settings and rate limiting
  notion-markdown split-upload -f technical-spec.md -d abc123def456 --max-blocks 80 --delay 3000 --verbose

  # Split upload with dry-run to preview chunks
  notion-markdown split-upload -f product-roadmap.md -d abc123def456 --dry-run --chunk-naming heading-based

  # Download a single Notion page as markdown
  notion-markdown download-page -p abc123def456 -f ./downloads/page.md

  # Preview page content without saving (dry-run)
  notion-markdown download-page -p abc123def456 --dry-run

  # Create schema backup
  notion-markdown backup-schema --schema-id abc123 --data-source-id def456

  # Create backup with property mapping and validation
  notion-markdown backup-schema --schema-id abc123 --data-source-id def456 --include-properties --validate-backup

  # Check if schemas exist
  notion-markdown check-schema-exists --schema-id abc123 --data-source-id def456 --check-backups --format table

  # Initiate sync check
  notion-markdown sync-check --schema-id abc123 --data-source-id def456 --user-initiated

  # Initiate sync with backup and wait for completion
  notion-markdown sync-check --schema-id abc123 --data-source-id def456 --auto-backup --wait-completion

  # List all sync operations with statistics
  notion-markdown list-sync-operations --show-stats --format structured

  # List failed operations with pagination
  notion-markdown list-sync-operations --status FAILED --limit 20 --verbose

  # Verify backup integrity
  notion-markdown verify-backup --schema-id abc123 --data-source-id def456 --check-integrity

  # Comprehensive backup verification with live comparison
  notion-markdown verify-backup --schema-id abc123 --data-source-id def456 --check-properties --compare-live --repair-corruption

Environment Variables:
  NOTION_API_KEY           Default API key to use
  NOTION_DEFAULT_PAGE_ID   Default page ID for uploads
  NOTION_LOG_LEVEL         Default log level
  NOTION_VERBOSE           Enable verbose output
  NOTION_DEBUG             Enable debug mode

Configuration:
  The CLI automatically loads configuration from .env files in the current directory.
  Use --config-path to specify a different location.
  Use --show-config to see the current configuration.`);
}

async function main() {
  const args = parseArgs();
  
  if (args.help) {
    showHelp();
    return;
  }
  
  if (args.version) {
    console.log('notion-markdown v0.0.1');
    return;
  }
  
  if (!args.command) {
    console.error('Error: Command is required');
    console.error('Use --help for usage information');
    process.exit(1);
  }

  // Load configuration
  const overrides: any = {
    logging: {
      level: args.logLevel || (args.debug ? 'debug' : args.verbose ? 'info' : 'info') as any
    },
    verbose: args.verbose || args.debug,
    debug: args.debug
  };

  // Only add notion override if API key is explicitly provided
  if (args.apiKey) {
    overrides.notion = { apiKey: args.apiKey };
  }

  const configResult = ConfigLoader.load({
    envPath: args.configPath,
    overrides,
    validateRequired: args.command !== 'config'
  });

  // Setup logger
  const loggingConfig = configResult.config.getLoggingConfig();
  const logFormat = args.format || (args.debug ? 'structured' : 'simple');
  const logger = Logger.configure({
    level: loggingConfig.level as any,
    format: logFormat as any,
    enableColors: true,
    includeTimestamp: args.debug || args.verbose,
    includeStack: args.debug
  });

  // Show warnings if any
  if (configResult.warnings.length > 0 && (args.verbose || args.debug)) {
    console.warn('⚠️ Configuration warnings:');
    configResult.warnings.forEach(warning => {
      console.warn(`  ${warning}`);
    });
    console.log();
  }

  const apiKey = configResult.config.getNotionConfig().apiKey;
  
  try {
    switch (args.command) {
      case 'config':
        if (args.showConfig) {
          const summary = ConfigLoader.getConfigSummary(configResult);
          console.log(summary);
        } else {
          console.log('Configuration loaded successfully!');
          console.log(`Sources: ${configResult.sources.length}`);
          console.log(`Warnings: ${configResult.warnings.length}`);
          
          if (configResult.warnings.length > 0) {
            console.log('\nWarnings:');
            configResult.warnings.forEach(warning => {
              console.log(`  ⚠️  ${warning}`);
            });
          }
          
          console.log('\nUse --show-config to see detailed configuration.');
        }
        break;
      case 'test': {
        if (!apiKey) {
          console.error('Error: Notion API key is required');
          console.error('Provide it with --api-key or set the NOTION_API_KEY environment variable');
          process.exit(1);
        }

        logger.info('Testing Notion API connection...', { apiKey: apiKey ? '***' + apiKey.slice(-4) : 'NOT_SET' });
        console.log('Testing Notion API connection...');
        const testResult = await testNotionConnection(apiKey!);

        if (testResult.success) {
          logger.info('API connection test successful', { responseTime: testResult.responseTime });
          console.log('✅ Connection successful!');
          console.log(`Response time: ${testResult.responseTime}ms`);
        } else {
          logger.error('API connection test failed', { error: testResult.message });
          console.log('❌ Connection failed');
          console.log(testResult.message);
          process.exit(1);
        }
        break;
      }
        
      case 'validate': {
        if (!args.file) {
          console.error('Error: File path is required for validate command');
          console.error('Use -f or --file to specify the markdown file');
          process.exit(1);
        }

        logger.info('Starting file validation', { file: args.file });
        console.log(`Validating ${args.file}...`);
        const validateResult = await validateMarkdown({
          markdownPath: args.file!,
          notionApiKey: apiKey
        });

        if (validateResult.isValid) {
          logger.info('File validation successful', { file: args.file });
          console.log('✅ File is valid');
        } else {
          logger.error('File validation failed', { file: args.file, errors: validateResult.errors });
          console.log('❌ Validation failed');
          validateResult.errors.forEach((error: string) => {
            console.log(`  Error: ${error}`);
          });
          process.exit(1);
        }

        if (validateResult.warnings.length > 0) {
          logger.warn('File validation completed with warnings', { warnings: validateResult.warnings });
          console.log('Warnings:');
          validateResult.warnings.forEach((warning: string) => {
            console.log(`  Warning: ${warning}`);
          });
        }
        break;
      }
        
      case 'sync': {
        if (!args.file) {
          console.error('Error: File path is required for sync command');
          console.error('Use -f or --file to specify the markdown file');
          process.exit(1);
        }

        if (!args.pageId) {
          console.error('Error: Page ID is required for sync command');
          console.error('Use -p or --page-id to specify the target Notion page');
          process.exit(1);
        }

        if (!apiKey) {
          console.error('Error: Notion API key is required');
          console.error('Provide it with --api-key or set the NOTION_API_KEY environment variable');
          process.exit(1);
        }

        const syncConfig = configResult.config.getSyncConfig();
        const overwriteContent = args.overwrite || (!args.noOverwrite && syncConfig.overwriteExisting);

        logger.info('Starting sync operation', {
          file: args.file,
          pageId: args.pageId,
          dryRun: args.dryRun,
          overwrite: overwriteContent
        });
        console.log(`Syncing ${args.file} to Notion page ${args.pageId}...`);

        const syncResult = await syncMarkdownToNotion({
          markdownPath: args.file!,
          notionPageId: args.pageId!,
          notionApiKey: apiKey!,
          dryRun: args.dryRun,
          validateBeforeSync: !args.validateOnly
        });

        if (syncResult.success) {
          if (args.dryRun) {
            logger.info('Dry run completed successfully', {
              blocksCreated: syncResult.blocksCreated,
              file: args.file
            });
            console.log('✅ Dry run completed successfully');
            console.log(`Would create ${syncResult.blocksCreated} blocks`);
          } else {
            logger.info('Sync operation completed successfully', {
              blocksCreated: syncResult.blocksCreated,
              duration: syncResult.metadata.syncDuration,
              file: args.file,
              pageId: args.pageId
            });
            console.log('✅ Upload successful!');
            console.log(`Created ${syncResult.blocksCreated} blocks`);
            console.log(`Completed in ${syncResult.metadata.syncDuration}ms`);
          }
        } else {
          logger.error('Sync operation failed', {
            error: syncResult.error,
            file: args.file,
            pageId: args.pageId
          });
          console.log('❌ Upload failed');
          console.log(syncResult.error);
          process.exit(1);
        }
        break;
      }

      case 'upload-to-database': {
        if (!args.file) {
          console.error('Error: File path is required for upload-to-database command');
          console.error('Use -f or --file to specify the markdown file');
          process.exit(1);
        }

        if (!args.databaseId) {
          console.error('Error: Database ID is required for upload-to-database command');
          console.error('Use -d or --database-id to specify the target Notion database');
          process.exit(1);
        }

        if (!apiKey) {
          console.error('Error: Notion API key is required');
          console.error('Provide it with --api-key or set the NOTION_API_KEY environment variable');
          process.exit(1);
        }

        const uploadCommand = UploadToDatabaseCommand.create(apiKey, {
          debug: args.debug,
          verbose: args.verbose,
        });

        const uploadResult = await uploadCommand.execute({
          file: args.file,
          databaseId: args.databaseId,
          apiKey: apiKey,
          dryRun: args.dryRun,
          validateOnly: args.validateOnly,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        uploadCommand.displayResult(uploadResult, {
          file: args.file,
          databaseId: args.databaseId,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        if (!uploadResult.success) {
          process.exit(1);
        }
        break;
      }

      case 'validate-database': {
        if (!args.file) {
          console.error('Error: File path is required for validate-database command');
          console.error('Use -f or --file to specify the markdown file');
          process.exit(1);
        }

        if (!args.databaseId) {
          console.error('Error: Database ID is required for validate-database command');
          console.error('Use -d or --database-id to specify the target Notion database');
          process.exit(1);
        }

        if (!apiKey) {
          console.error('Error: Notion API key is required');
          console.error('Provide it with --api-key or set the NOTION_API_KEY environment variable');
          process.exit(1);
        }

        const validateDbCommand = ValidateDatabaseCommand.create(apiKey, {
          debug: args.debug,
          verbose: args.verbose,
        });

        const validateDbResult = await validateDbCommand.execute({
          file: args.file,
          databaseId: args.databaseId,
          apiKey: apiKey,
          strictMode: args.strictMode,
          checkSchema: args.checkSchema,
          checkFrontmatter: args.checkFrontmatter,
          checkProperties: args.checkProperties,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        validateDbCommand.displayResult(validateDbResult, {
          file: args.file,
          databaseId: args.databaseId,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        if (!validateDbResult.success || !validateDbResult.isValid) {
          process.exit(1);
        }
        break;
      }

      case 'inspect-database': {
        if (!args.databaseId) {
          console.error('Error: Database ID is required for inspect-database command');
          console.error('Use -d or --database-id to specify the target Notion database');
          process.exit(1);
        }

        if (!apiKey) {
          console.error('Error: Notion API key is required');
          console.error('Provide it with --api-key or set the NOTION_API_KEY environment variable');
          process.exit(1);
        }

        const inspectCommand = InspectDatabaseCommand.create(apiKey, {
          debug: args.debug,
          verbose: args.verbose,
        });

        const inspectResult = await inspectCommand.execute({
          databaseId: args.databaseId,
          apiKey: apiKey,
          showProperties: args.showProperties,
          showStats: args.showStats,
          showMappings: args.showMappings,
          frontmatterKeys: args.frontmatterKeys,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        inspectCommand.displayResult(inspectResult, {
          databaseId: args.databaseId,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        if (!inspectResult.success) {
          process.exit(1);
        }
        break;
      }

      case 'generate-test-data': {
        if (!args.outputDir) {
          console.error('Error: Output directory is required for generate-test-data command');
          console.error('Use -o or --output-dir to specify the output directory');
          process.exit(1);
        }

        const generateCommand = GenerateTestDataCommand.create(apiKey, {
          debug: args.debug,
          verbose: args.verbose,
        });

        const generateResult = await generateCommand.execute({
          outputDir: args.outputDir,
          databaseId: args.databaseId,
          apiKey: apiKey,
          scenarios: args.scenarios as any,
          count: args.count,
          includeValid: args.includeValid,
          includeInvalid: args.includeInvalid,
          includeEdgeCases: args.includeEdgeCases,
          overwrite: args.overwriteFiles,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        generateCommand.displayResult(generateResult, {
          outputDir: args.outputDir,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        if (!generateResult.success) {
          process.exit(1);
        }
        break;
      }

      case 'download-page': {
        if (!args.pageId) {
          console.error('Error: Page ID is required for download-page command');
          console.error('Use -p or --page-id to specify the Notion page ID');
          process.exit(1);
        }

        try {
          const downloadCommand = new DownloadPageCommand();

          const result = await downloadCommand.execute({
            pageId: args.pageId,
            outputPath: args.file, // Use -f for output path
            dryRun: args.dryRun,
            format: args.format === 'json' ? 'json' : 'markdown',
            includeMetadata: true
          });

          if (result.success) {
            if (args.dryRun) {
              console.log('✅ Dry run completed successfully');
            } else if (result.filePath) {
              console.log(`✅ Page downloaded successfully to: ${result.filePath}`);
            } else {
              console.log('✅ Page content retrieved successfully');
            }
          } else {
            console.error(`❌ Download failed: ${result.error}`);
            process.exit(1);
          }
        } catch (error) {
          console.error(`❌ Download error: ${error instanceof Error ? error.message : error}`);
          process.exit(1);
        }
        break;
      }


      case 'split-upload': {
        if (!args.file) {
          console.error('Error: File path is required for split-upload command');
          console.error('Use -f or --file to specify the markdown file');
          process.exit(1);
        }

        if (!args.databaseId) {
          console.error('Error: Database ID is required for split-upload command');
          console.error('Use -d or --database-id to specify the target Notion database');
          process.exit(1);
        }

        if (!apiKey) {
          console.error('Error: Notion API key is required');
          console.error('Provide it with --api-key or set the NOTION_API_KEY environment variable');
          process.exit(1);
        }

        const splitCommand = SplitUploadCommand.create(apiKey, {
          debug: args.debug,
          verbose: args.verbose,
        });

        const splitResult = await splitCommand.execute({
          file: args.file,
          databaseId: args.databaseId,
          apiKey: apiKey,
          maxBlocksPerChunk: args.maxBlocks || 90,
          delayBetweenUploads: args.delay || 2000,
          maxRetries: args.maxRetries || 3,
          preserveHeadings: true,
          includeNavigation: args.includeNavigation !== false,
          chunkNaming: (args.chunkNaming as any) || 'heading-based',
          continueOnError: args.continueOnError !== false,
          dryRun: args.dryRun,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        splitCommand.displayResult(splitResult, {
          file: args.file,
          databaseId: args.databaseId,
          apiKey: apiKey,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        if (!splitResult.success) {
          process.exit(1);
        }
        break;
      }

      case 'backup-schema': {
        if (!args.schemaId) {
          console.error('Error: Schema ID is required for backup-schema command');
          console.error('Use --schema-id to specify the database schema ID');
          process.exit(1);
        }

        if (!args.dataSourceId) {
          console.error('Error: Data source ID is required for backup-schema command');
          console.error('Use --data-source-id to specify the data source ID');
          process.exit(1);
        }

        if (!apiKey) {
          console.error('Error: Notion API key is required');
          console.error('Provide it with --api-key or set the NOTION_API_KEY environment variable');
          process.exit(1);
        }

        const backupCommand = BackupSchemaCommand.create(apiKey, {
          debug: args.debug,
          verbose: args.verbose,
        });

        const backupResult = await backupCommand.execute({
          schemaId: args.schemaId,
          dataSourceId: args.dataSourceId,
          userInitiated: args.userInitiated,
          includeProperties: args.includeProperties,
          validateBackup: args.validateBackup,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        backupCommand.displayResult(backupResult, {
          schemaId: args.schemaId,
          dataSourceId: args.dataSourceId,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        if (!backupResult.success) {
          process.exit(1);
        }
        break;
      }

      case 'check-schema-exists': {
        if (!args.schemaId || !args.dataSourceId) {
          console.error('Error: Schema ID and Data source ID are required for check-schema-exists command');
          console.error('Use --schema-id and --data-source-id to specify the composite key');
          process.exit(1);
        }

        if (!apiKey) {
          console.error('Error: Notion API key is required');
          console.error('Provide it with --api-key or set the NOTION_API_KEY environment variable');
          process.exit(1);
        }

        const checkCommand = CheckSchemaExistsCommand.create(apiKey, {
          debug: args.debug,
          verbose: args.verbose,
        });

        const checkResult = await checkCommand.execute({
          schemas: [{
            schemaId: args.schemaId,
            dataSourceId: args.dataSourceId,
          }],
          checkBackups: args.checkBackups,
          checkSync: args.checkSync,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        checkCommand.displayResult(checkResult, {
          schemas: [{
            schemaId: args.schemaId,
            dataSourceId: args.dataSourceId,
          }],
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        if (!checkResult.success) {
          process.exit(1);
        }
        break;
      }

      case 'sync-check': {
        if (!args.schemaId) {
          console.error('Error: Schema ID is required for sync-check command');
          console.error('Use --schema-id to specify the database schema ID');
          process.exit(1);
        }

        if (!args.dataSourceId) {
          console.error('Error: Data source ID is required for sync-check command');
          console.error('Use --data-source-id to specify the data source ID');
          process.exit(1);
        }

        if (!apiKey) {
          console.error('Error: Notion API key is required');
          console.error('Provide it with --api-key or set the NOTION_API_KEY environment variable');
          process.exit(1);
        }

        const syncCommand = SyncCheckCommand.create(apiKey, {
          debug: args.debug,
          verbose: args.verbose,
        });

        const syncResult = await syncCommand.execute({
          schemaId: args.schemaId,
          dataSourceId: args.dataSourceId,
          userInitiated: args.userInitiated,
          autoBackup: args.autoBackup,
          waitForCompletion: args.waitForCompletion,
          timeout: args.timeout,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        syncCommand.displayResult(syncResult, {
          schemaId: args.schemaId,
          dataSourceId: args.dataSourceId,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        if (!syncResult.success) {
          process.exit(1);
        }
        break;
      }

      case 'list-sync-operations': {
        if (!apiKey) {
          console.error('Error: Notion API key is required');
          console.error('Provide it with --api-key or set the NOTION_API_KEY environment variable');
          process.exit(1);
        }

        const listCommand = ListSyncOperationsCommand.create(apiKey, {
          debug: args.debug,
          verbose: args.verbose,
        });

        const listResult = await listCommand.execute({
          status: args.status as any,
          dataSourceId: args.dataSourceId,
          schemaId: args.schemaId,
          limit: args.limit,
          offset: args.offset,
          sortBy: args.sortBy as any,
          sortOrder: args.sortOrder as any,
          showStatistics: args.showStatistics,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        listCommand.displayResult(listResult, {
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        if (!listResult.success) {
          process.exit(1);
        }
        break;
      }

      case 'verify-backup': {
        if (!args.schemaId) {
          console.error('Error: Schema ID is required for verify-backup command');
          console.error('Use --schema-id to specify the database schema ID');
          process.exit(1);
        }

        if (!args.dataSourceId) {
          console.error('Error: Data source ID is required for verify-backup command');
          console.error('Use --data-source-id to specify the data source ID');
          process.exit(1);
        }

        if (!apiKey) {
          console.error('Error: Notion API key is required');
          console.error('Provide it with --api-key or set the NOTION_API_KEY environment variable');
          process.exit(1);
        }

        const verifyCommand = VerifyBackupCommand.create(apiKey, {
          debug: args.debug,
          verbose: args.verbose,
        });

        const verifyResult = await verifyCommand.execute({
          schemaId: args.schemaId,
          dataSourceId: args.dataSourceId,
          checkIntegrity: args.checkIntegrity,
          checkProperties: args.includeProperties,
          checkMetadata: args.checkMetadata,
          compareWithLive: args.compareWithLive,
          repairCorruption: args.repairCorruption,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        verifyCommand.displayResult(verifyResult, {
          schemaId: args.schemaId,
          dataSourceId: args.dataSourceId,
          format: args.format,
          verbose: args.verbose,
          debug: args.debug,
        });

        if (!verifyResult.success) {
          process.exit(1);
        }
        break;
      }

      default:
        console.error(`Error: Unknown command '${args.command}'`);
        console.error('Use --help for usage information');
        process.exit(1);
    }
  } catch (error) {
    const errorFeedback = ErrorHandler.handleError(error, {
      operation: args.command || 'unknown',
      timestamp: new Date()
    });

    logger.error('CLI operation failed', { 
      command: args.command,
      error: error instanceof Error ? error.message : error
    }, error instanceof Error ? error : undefined);

    // Display error to console
    console.error('\n❌ Error Details:');
    console.error(`Code: ${errorFeedback.code}`);
    console.error(`Message: ${errorFeedback.message}`);
    if (errorFeedback.details) {
      console.error(`Details: ${errorFeedback.details}`);
    }
    if (errorFeedback.suggestion) {
      console.error(`Suggestion: ${errorFeedback.suggestion}`);
    }
    process.exit(1);
  }
}

main();