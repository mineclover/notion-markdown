// Example usage of notion-markdown library

// CommonJS usage
const {
  syncMarkdownToNotion,
  uploadToDatabase,
  validateMarkdown,
  testNotionConnection,
  createSyncEngine,
  createValidator
} = require('../dist/index.cjs');

// ESM usage (ES modules)
// import {
//   syncMarkdownToNotion,
//   uploadToDatabase,
//   validateMarkdown,
//   testNotionConnection,
//   createSyncEngine,
//   createValidator
// } from '../dist/index.esm.mjs';

async function basicUsageExample() {
  console.log('=== Basic Usage Examples ===\n');

  const apiKey = process.env.NOTION_API_KEY;
  if (!apiKey) {
    console.error('❌ NOTION_API_KEY environment variable is required');
    return;
  }

  try {
    // 1. Test connection
    console.log('1. Testing Notion connection...');
    const connectionResult = await testNotionConnection(apiKey);
    console.log('Connection result:', connectionResult);

    // 2. Validate markdown content
    console.log('\n2. Validating markdown content...');
    const validationResult = await validateMarkdown({
      markdownContent: '# Test Title\n\nThis is a test content.',
      notionApiKey: apiKey,
      strictMarkdown: false
    });
    console.log('Validation result:', validationResult);

    // 3. Sync markdown to page (example - replace with actual page ID)
    // const pageId = 'your-page-id-here';
    // console.log('\n3. Syncing markdown to Notion page...');
    // const syncResult = await syncMarkdownToNotion({
    //   markdownContent: '# Updated Title\n\nThis is updated content.',
    //   notionPageId: pageId,
    //   notionApiKey: apiKey,
    //   overwrite: true
    // });
    // console.log('Sync result:', syncResult);

    // 4. Upload to database (example - replace with actual database ID)
    // const databaseId = 'your-database-id-here';
    // console.log('\n4. Uploading to database...');
    // const uploadResult = await uploadToDatabase({
    //   filePath: './test-file.md', // Create this file with frontmatter
    //   databaseId: databaseId
    // });
    // console.log('Upload result:', uploadResult);

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

async function advancedUsageExample() {
  console.log('\n=== Advanced Usage Examples ===\n');

  const apiKey = process.env.NOTION_API_KEY;
  if (!apiKey) {
    console.error('❌ NOTION_API_KEY environment variable is required');
    return;
  }

  try {
    // 1. Create sync engine with custom configuration
    console.log('1. Creating custom sync engine...');
    const syncEngine = createSyncEngine(apiKey);
    console.log('✓ Sync engine created');

    // 2. Create validator
    console.log('\n2. Creating validator...');
    const validator = createValidator(apiKey);
    console.log('✓ Validator created');

    // 3. Advanced sync with progress callback
    // const syncRequest = {
    //   markdownContent: '# Advanced Example\n\nWith progress tracking.',
    //   notionPageId: 'your-page-id',
    //   options: {
    //     dryRun: true,
    //     validateBeforeSync: true
    //   }
    // };

    // const progressCallback = (progress) => {
    //   console.log(`Progress: ${progress.stage} - ${progress.progress}% - ${progress.message}`);
    // };

    // const result = await syncEngine.sync(syncRequest, progressCallback);
    // console.log('Advanced sync result:', result);

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

// Run examples
async function main() {
  await basicUsageExample();
  await advancedUsageExample();
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = {
  basicUsageExample,
  advancedUsageExample
};