import 'dotenv/config';
import { validateDatabaseFrontmatter } from './dist/lib/notion-markdown/index.js';

async function debugSimpleTest() {
  console.log('Testing unknown properties validation...');

  const request = {
    databaseId: '26d48583746080d68428d0656175b5b8',
    yamlContent: 'title: "Test Page"\nunknown_property: "value"\nanother_unknown: "test"',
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
      console.log(`${i + 1}. Severity: ${item.severity}, Message: "${item.message}"`);
    });

    const warnings = result.validationErrors.getWarnings();
    console.log('\nWarnings found:', warnings.length);
    warnings.forEach((warning, i) => {
      console.log(`Warning ${i + 1}: "${warning.message}"`);
    });
  } catch (error) {
    console.error('Error:', error.message);
  }
}

debugSimpleTest();