import 'dotenv/config';
import { validateDatabaseFrontmatter } from './dist/lib/notion-markdown/index.js';

async function debugInvalidTypesTest() {
  console.log('Testing invalid property types validation...');

  const request = {
    databaseId: '26d48583746080d68428d0656175b5b8',
    yamlContent: 'title: "Test Page"\nstatus: 123\npriority: []', // wrong types
    notionApiKey: process.env.NOTION_API_KEY || 'test-key'
  };

  try {
    const result = await validateDatabaseFrontmatter(request);

    console.log('Result success:', result.success);
    console.log('Has errors:', result.validationErrors.hasErrors());
    console.log('Has warnings:', result.validationErrors.hasWarnings());

    const allErrors = result.validationErrors.getAll();
    console.log('\nAll validation items:');
    allErrors.forEach((item, i) => {
      console.log(`${i + 1}. Severity: ${item.severity}, Type: ${item.type}, Message: "${item.message}"`);
    });

    if (result.validationErrors.hasErrors()) {
      const errors = result.validationErrors.getErrors();
      console.log('\nErrors found:', errors.length);
      errors.forEach((error, i) => {
        console.log(`Error ${i + 1}: "${error.message}"`);
        console.log(`  - includes 'type': ${error.message.includes('type')}`);
        console.log(`  - includes 'invalid': ${error.message.includes('invalid')}`);
      });
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

debugInvalidTypesTest();