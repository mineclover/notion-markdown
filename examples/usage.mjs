// ESM example usage of notion-markdown library

import {
  syncMarkdownToNotion,
  uploadToDatabase,
  validateMarkdown,
  testNotionConnection,
  createSyncEngine,
  createValidator,
  SyncEngine,
  DatabaseService
} from '../dist/index.esm.mjs';

async function esmUsageExample() {
  console.log('=== ESM Usage Example ===\n');

  const apiKey = process.env.NOTION_API_KEY;
  if (!apiKey) {
    console.error('❌ NOTION_API_KEY environment variable is required');
    return;
  }

  try {
    // 1. Test connection
    console.log('1. Testing connection with ESM import...');
    const connectionTest = await testNotionConnection(apiKey);
    console.log('✓ Connection test:', connectionTest.success ? 'Success' : 'Failed');

    // 2. Create and use sync engine
    console.log('\n2. Using SyncEngine class...');
    const engine = SyncEngine.create(apiKey);

    const validationResult = await engine.validateOnly({
      markdownContent: '# ESM Test\n\nTesting ESM imports.'
    });

    console.log('✓ Validation result:', {
      isValid: validationResult.isValid,
      errorCount: validationResult.errors.length,
      warningCount: validationResult.warnings.length
    });

    // 3. Demonstrate type-safe usage
    console.log('\n3. Type-safe database operations...');
    // This would normally use a real database ID
    // const dbService = new DatabaseService({ apiKey });
    // const schemaResult = await dbService.getDatabaseSchema('database-id');

    console.log('✓ All ESM imports working correctly');

  } catch (error) {
    console.error('❌ ESM Error:', error.message);
  }
}

// Run example
esmUsageExample().catch(console.error);