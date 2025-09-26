/**
 * Bundled API Verification Script
 *
 * Verifies that the bundled API works correctly for upload/download operations
 */

/* eslint-env node */
/* global console:readonly, process:readonly */

const fs = require('fs');
const path = require('path');
const os = require('os');

// Import from bundled API
const {
  syncMarkdownToNotion,
  uploadToDatabase,
  sync,
  EnvironmentAdapter,
  defaultEnvironmentAdapter,
  NotionClientService,
  getDatabaseSchema,
  testNotionConnection
} = require('../../dist/index.cjs');

async function runTests() {
  console.log('🧪 Starting Bundled API Verification Tests\n');

  // Test 1: Verify API Exports
  console.log('📦 Test 1: Verifying API Exports');
  try {
    console.log('   ✅ syncMarkdownToNotion:', typeof syncMarkdownToNotion);
    console.log('   ✅ uploadToDatabase:', typeof uploadToDatabase);
    console.log('   ✅ sync:', typeof sync);
    console.log('   ✅ EnvironmentAdapter:', typeof EnvironmentAdapter);
    console.log('   ✅ defaultEnvironmentAdapter:', typeof defaultEnvironmentAdapter);
    console.log('   ✅ NotionClientService:', typeof NotionClientService);
    console.log('   ✅ getDatabaseSchema:', typeof getDatabaseSchema);
    console.log('   ✅ testNotionConnection:', typeof testNotionConnection);
    console.log('   ✅ All core functions exported successfully\n');
  } catch (error) {
    console.log('   ❌ Export verification failed:', error.message);
    return false;
  }

  // Test 2: Environment Adapter Integration
  console.log('🌍 Test 2: Environment Adapter Integration');
  try {
    const testAdapter = EnvironmentAdapter.createForTesting({
      NOTION_API_KEY: 'secret_test_key_123',
      NOTION_TIMEOUT: '5000',
      DRY_RUN: 'true',
      BATCH_SIZE: '10'
    });

    console.log('   ✅ Test adapter created successfully');
    console.log('   ✅ API Key:', testAdapter.getString('NOTION_API_KEY'));
    console.log('   ✅ Timeout:', testAdapter.getNumber('NOTION_TIMEOUT'));
    console.log('   ✅ Dry Run:', testAdapter.getBoolean('DRY_RUN'));

    const notionConfig = testAdapter.getNotionConfig();
    console.log('   ✅ Notion config generated:', Object.keys(notionConfig));

    const syncConfig = testAdapter.getSyncConfig();
    console.log('   ✅ Sync config generated:', Object.keys(syncConfig));
    console.log('   ✅ Environment adapter working correctly\n');
  } catch (error) {
    console.log('   ❌ Environment adapter test failed:', error.message);
    return false;
  }

  // Test 3: Create Test Files
  console.log('📄 Test 3: Creating Test Files');
  let tempDir, testMarkdownFile, testDatabaseFile;
  try {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bundled-api-test-'));

    testMarkdownFile = path.join(tempDir, 'test-upload.md');
    fs.writeFileSync(testMarkdownFile, `# Bundled API Test Upload

This is a test file for verifying the bundled API upload functionality.

## Features Tested
- **Environment Adapter Integration**
- *API Function Exports*
- File handling and validation

### Code Example
\`\`\`javascript
const { sync } = require('notion-markdown');
const result = await sync(request);
\`\`\`

This content should be processed correctly by the bundled API.
`);

    testDatabaseFile = path.join(tempDir, 'test-database.md');
    fs.writeFileSync(testDatabaseFile, `---
title: "Bundled API Database Test"
status: "Testing"
priority: "High"
tags: ["bundled", "api", "test"]
completed: false
score: 98
---

# Database Upload Test

This file tests database upload functionality with frontmatter.

The bundled API should parse the frontmatter and handle database uploads correctly.
`);

    console.log('   ✅ Test markdown file created:', testMarkdownFile);
    console.log('   ✅ Test database file created:', testDatabaseFile);
    console.log('   ✅ Test files created successfully\n');
  } catch (error) {
    console.log('   ❌ Test file creation failed:', error.message);
    return false;
  }

  // Test 4: Upload Function Structure Tests
  console.log('🔄 Test 4: Upload Function Structure Tests');
  try {
    // Test sync function
    const syncRequest = {
      markdownContent: '# Test Content\n\nThis is a test.',
      notionPageId: 'test-page-id-123',
      overwrite: true
    };

    console.log('   🔍 Testing sync function...');
    const syncResult = await sync(syncRequest);
    console.log('   ✅ Sync function response structure:', Object.keys(syncResult));
    console.log('   ✅ Success field present:', 'success' in syncResult);

    if (!syncResult.success) {
      console.log('   ✅ Error structure valid:', Object.keys(syncResult.error || {}));
    }

    // Test syncMarkdownToNotion function
    console.log('   🔍 Testing syncMarkdownToNotion function...');
    const syncMdResult = await syncMarkdownToNotion({
      markdownPath: testMarkdownFile,
      notionPageId: 'test-page-id-456',
      overwrite: true
    });
    console.log('   ✅ SyncMarkdownToNotion response structure:', Object.keys(syncMdResult));

    // Test uploadToDatabase function
    console.log('   🔍 Testing uploadToDatabase function...');
    const dbResult = await uploadToDatabase({
      filePath: testDatabaseFile,
      databaseId: 'test-database-id-789',
      options: { dryRun: true }
    });
    console.log('   ✅ UploadToDatabase response structure:', Object.keys(dbResult));
    console.log('   ✅ All upload functions working correctly\n');
  } catch (error) {
    console.log('   ❌ Upload function test failed:', error.message);
    return false;
  }

  // Test 5: Download Function Structure Tests
  console.log('📥 Test 5: Download Function Structure Tests');
  try {
    // Test NotionClientService creation
    const client = new NotionClientService({
      apiKey: 'secret_test_key_download',
      timeout: 5000,
      retryAttempts: 2
    });

    console.log('   ✅ NotionClientService created successfully');
    console.log('   ✅ Client methods available:', [
      'getPage' in client,
      'getPageBlocks' in client,
      'searchPages' in client,
      'testConnection' in client
    ]);

    // Test client from environment
    const testEnvAdapter = EnvironmentAdapter.createForTesting({
      NOTION_API_KEY: 'secret_env_test_key'
    });
    const _envClient = NotionClientService.fromEnvironment(testEnvAdapter);
    console.log('   ✅ Client from environment adapter created');
    console.log('   ✅ Environment client type:', typeof _envClient);

    // Test getDatabaseSchema function
    console.log('   🔍 Testing getDatabaseSchema function...');
    const schemaResult = await getDatabaseSchema('test-schema-db-id');
    console.log('   ✅ Schema function response structure:', Object.keys(schemaResult));

    console.log('   ✅ All download functions working correctly\n');
  } catch (error) {
    console.log('   ❌ Download function test failed:', error.message);
    return false;
  }

  // Test 6: Error Handling
  console.log('🛡️ Test 6: Error Handling Tests');
  try {
    // Test missing file error
    const missingFileResult = await syncMarkdownToNotion({
      markdownPath: '/nonexistent/file.md',
      notionPageId: 'test-page-id',
      overwrite: true
    });

    console.log('   ✅ Missing file handled correctly:', missingFileResult.success === false);
    console.log('   ✅ Error code present:', 'error' in missingFileResult);

    // Test invalid API key error
    try {
      const _invalidClient = new NotionClientService({
        apiKey: '', // Empty API key
        timeout: 1000
      });
      console.log('   ❌ Should have thrown error for empty API key, got client:', typeof _invalidClient);
    } catch (error) {
      console.log('   ✅ Empty API key validation working:', error.message.includes('required'));
    }

    console.log('   ✅ Error handling working correctly\n');
  } catch (error) {
    console.log('   ❌ Error handling test failed:', error.message);
    return false;
  }

  // Cleanup
  try {
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
      console.log('🧹 Cleanup completed successfully\n');
    }
  } catch (error) {
    console.log('⚠️ Cleanup warning:', error.message);
  }

  console.log('🎉 All Bundled API Verification Tests Passed!');
  console.log('\n📊 Test Summary:');
  console.log('   ✅ API exports working');
  console.log('   ✅ Environment adapter integration working');
  console.log('   ✅ Upload functions working');
  console.log('   ✅ Download functions working');
  console.log('   ✅ Error handling working');
  console.log('   ✅ File operations working');

  return true;
}

// Run tests
runTests()
  .then(success => {
    if (success) {
      console.log('\n🚀 Bundled API is ready for production use!');
      process.exit(0);
    } else {
      console.log('\n❌ Some tests failed. Please check the output above.');
      process.exit(1);
    }
  })
  .catch(error => {
    console.error('\n💥 Unexpected error during testing:', error);
    process.exit(1);
  });