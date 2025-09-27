const { uploadToDatabaseWithAlias } = require('./dist/index.cjs');
require('dotenv').config();

async function testAliasDatabaseCreation() {
  console.log('Testing alias-based database creation and sync');

  // Get a parent page ID from environment or use a known page
  const parentPageId = process.env.NOTION_DEFAULT_PAGE_ID || '25a8e50a-9d5c-4a3a-adf7-2e27a9d0e8ed'; // From previous search

  try {
    // Test with meaningful alias
    const result = await uploadToDatabaseWithAlias({
      databaseAlias: 'korean-docs',
      filePath: './examples/small-test.md',
      parentPageId: parentPageId,
      databaseTitle: '한국어 문서 데이터베이스',
      autoCreateProperties: true,
      updateExistingContent: true,
      validateBeforeUpload: true
    });

    console.log('\n=== Alias Database Sync Results ===');
    console.log('Success:', result.success);

    if (result.success) {
      console.log('Page ID:', result.pageId);
      console.log('Page URL:', result.pageUrl);
      console.log('Properties Created:', result.propertiesCreated?.length || 0);
      console.log('Properties Updated:', result.propertiesUpdated?.length || 0);
      console.log('Blocks Created:', result.blocksCreated?.length || 0);

      if (result.aliasInfo) {
        console.log('\n=== Alias Information ===');
        console.log('Alias:', result.aliasInfo.alias);
        console.log('Database ID:', result.aliasInfo.databaseId);
        console.log('Auto Created:', result.aliasInfo.autoCreated);
      }

      if (result.syncMetadata) {
        console.log('\n=== Sync Metadata ===');
        console.log('Sync ID:', result.syncMetadata.syncId);
        console.log('Last Synced:', result.syncMetadata.lastSyncedAt);
        console.log('Checksum:', result.syncMetadata.checksum);
      }

      // Check if frontmatter was updated with sync info
      console.log('\n=== Checking frontmatter update ===');
      const fs = require('fs');
      const updatedContent = fs.readFileSync('./examples/small-test.md', 'utf-8');
      const frontmatterMatch = updatedContent.match(/^---\n([\s\S]*?)\n---/);

      if (frontmatterMatch) {
        console.log('Updated frontmatter:');
        console.log(frontmatterMatch[1]);

        // Check for sync metadata
        if (frontmatterMatch[1].includes('notion_sync')) {
          console.log('✅ Sync metadata found in frontmatter!');
        } else {
          console.log('⚠️ No sync metadata found in frontmatter');
        }
      } else {
        console.log('❌ No frontmatter found in file');
      }

      // Test second upload with same alias (should reuse database)
      console.log('\n=== Testing alias reuse ===');
      const reuseResult = await uploadToDatabaseWithAlias({
        databaseAlias: 'korean-docs',
        filePath: './examples/small-test.md',
        parentPageId: parentPageId,
        updateExistingContent: true
      });

      if (reuseResult.success && reuseResult.aliasInfo) {
        console.log('Reused database ID:', reuseResult.aliasInfo.databaseId);
        console.log('Auto created (should be false):', reuseResult.aliasInfo.autoCreated);
      }

    } else {
      console.log('❌ Error:', result.error);
      if (result.validationErrors) {
        console.log('Validation Errors:', result.validationErrors);
      }
    }

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack:', error.stack);
  }
}

testAliasDatabaseCreation().catch(console.error);