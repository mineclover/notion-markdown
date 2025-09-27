const { uploadToDatabase } = require('./dist/index.cjs');
require('dotenv').config();

async function testDatabaseSync() {
  console.log('Testing database sync with technical-specification.md');

  const testDatabaseId = 'c23b0921-5251-4d38-9488-acc07772ea1b'; // Previous created test database
  const testFilePath = './examples/small-test.md';

  try {
    // Test upload to database
    const result = await uploadToDatabase({
      databaseId: testDatabaseId,
      filePath: testFilePath,
      autoCreateProperties: true,
      updateExistingContent: true,
      validateBeforeUpload: true
    });

    console.log('\n=== Database Sync Results ===');
    console.log('Success:', result.success);

    if (result.success) {
      console.log('Page ID:', result.pageId);
      console.log('Page URL:', result.pageUrl);
      console.log('Properties Created:', result.propertiesCreated?.length || 0);
      console.log('Properties Updated:', result.propertiesUpdated?.length || 0);
      console.log('Blocks Created:', result.blocksCreated?.length || 0);

      if (result.syncMetadata) {
        console.log('\n=== Sync Metadata ===');
        console.log('Sync ID:', result.syncMetadata.syncId);
        console.log('Last Synced:', result.syncMetadata.lastSyncedAt);
        console.log('Checksum:', result.syncMetadata.checksum);
      }

      // Check if frontmatter was updated
      console.log('\n=== Checking frontmatter update ===');
      const fs = require('fs');
      const updatedContent = fs.readFileSync(testFilePath, 'utf-8');
      const frontmatterMatch = updatedContent.match(/^---\n([\s\S]*?)\n---/);

      if (frontmatterMatch) {
        console.log('Frontmatter found and updated:');
        console.log(frontmatterMatch[1]);
      } else {
        console.log('❌ No frontmatter found in file');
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

testDatabaseSync().catch(console.error);