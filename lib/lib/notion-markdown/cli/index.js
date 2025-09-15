#!/usr/bin/env node
/**
 * CLI Interface for Notion Markdown
 *
 * Simple command-line interface for uploading markdown files to Notion
 */
import { syncMarkdownToNotion, validateMarkdown, testNotionConnection } from '../index.js';
function parseArgs() {
    const args = process.argv.slice(2);
    const parsed = {};
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        switch (arg) {
            case 'sync':
            case 'validate':
            case 'test':
                if (!parsed.command)
                    parsed.command = arg;
                break;
            case '--file':
            case '-f':
                parsed.file = args[++i];
                break;
            case '--page-id':
            case '-p':
                parsed.pageId = args[++i];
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
  sync              Upload markdown file to Notion page
  validate          Validate markdown file without uploading
  test              Test Notion API connection

Options:
  -f, --file <path>        Markdown file to process
  -p, --page-id <id>       Target Notion page ID
  -d, --database-id <id>   Target Notion database ID (for new pages)
  -k, --api-key <key>      Notion API key (or set NOTION_API_KEY env var)
  --overwrite              Overwrite existing page content (default: true)
  --no-overwrite           Append to existing page content
  --validate-only          Only validate, don't upload
  --dry-run               Show what would be done without making changes
  -v, --verbose           Verbose output
  -h, --help              Show this help message
  --version               Show version information

Examples:
  # Upload a file to a specific page
  notion-markdown sync -f README.md -p abc123def456

  # Validate a file without uploading
  notion-markdown validate -f docs/guide.md

  # Test API connection
  notion-markdown test -k your-api-key

  # Dry run to see what would be uploaded
  notion-markdown sync -f content.md -p abc123def456 --dry-run

Environment Variables:
  NOTION_API_KEY           Default API key to use
  NOTION_DEFAULT_PAGE_ID   Default page ID for uploads`);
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
    const apiKey = args.apiKey || process.env.NOTION_API_KEY;
    try {
        switch (args.command) {
            case 'test':
                if (!apiKey) {
                    console.error('Error: Notion API key is required');
                    console.error('Provide it with --api-key or set the NOTION_API_KEY environment variable');
                    process.exit(1);
                }
                console.log('Testing Notion API connection...');
                const testResult = await testNotionConnection(apiKey);
                if (testResult.success) {
                    console.log('✅ Connection successful!');
                    console.log(`Response time: ${testResult.responseTime}ms`);
                }
                else {
                    console.log('❌ Connection failed');
                    console.log(testResult.message);
                    process.exit(1);
                }
                break;
            case 'validate':
                if (!args.file) {
                    console.error('Error: File path is required for validate command');
                    console.error('Use -f or --file to specify the markdown file');
                    process.exit(1);
                }
                console.log(`Validating ${args.file}...`);
                const validateResult = await validateMarkdown({
                    markdownPath: args.file,
                    notionApiKey: apiKey
                });
                if (validateResult.isValid) {
                    console.log('✅ File is valid');
                }
                else {
                    console.log('❌ Validation failed');
                    validateResult.errors.forEach((error) => {
                        console.log(`  Error: ${error}`);
                    });
                    process.exit(1);
                }
                if (validateResult.warnings.length > 0) {
                    console.log('Warnings:');
                    validateResult.warnings.forEach((warning) => {
                        console.log(`  Warning: ${warning}`);
                    });
                }
                break;
            case 'sync':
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
                console.log(`Syncing ${args.file} to Notion page ${args.pageId}...`);
                const syncResult = await syncMarkdownToNotion({
                    markdownPath: args.file,
                    notionPageId: args.pageId,
                    notionApiKey: apiKey,
                    dryRun: args.dryRun,
                    validateBeforeSync: true
                });
                if (syncResult.success) {
                    if (args.dryRun) {
                        console.log('✅ Dry run completed successfully');
                        console.log(`Would create ${syncResult.blocksCreated} blocks`);
                    }
                    else {
                        console.log('✅ Upload successful!');
                        console.log(`Created ${syncResult.blocksCreated} blocks`);
                        console.log(`Completed in ${syncResult.metadata.syncDuration}ms`);
                    }
                }
                else {
                    console.log('❌ Upload failed');
                    console.log(syncResult.error);
                    process.exit(1);
                }
                break;
            default:
                console.error(`Error: Unknown command '${args.command}'`);
                console.error('Use --help for usage information');
                process.exit(1);
        }
    }
    catch (error) {
        console.error('❌ Unexpected error:', error instanceof Error ? error.message : error);
        process.exit(1);
    }
}
main();
//# sourceMappingURL=index.js.map