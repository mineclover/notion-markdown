import { validateDatabaseFrontmatter } from './dist/lib/notion-markdown/index.js';

async function debug() {
  const request = {
    databaseId: '26d48583746080d68428d0656175b5b8',
    yamlContent: 'title: "Test Page"\nunknown_property: "value"',
    notionApiKey: process.env.NOTION_API_KEY || 'test-key'
  };

  console.log('Testing validation with unknown property...');
  const result = await validateDatabaseFrontmatter(request);

  console.log('Result:', {
    success: result.success,
    hasWarnings: result.validationErrors.hasWarnings(),
    allErrors: result.validationErrors.getAll(),
    warnings: result.validationErrors.getWarnings()
  });

  if (result.validationErrors.getAll().length > 0) {
    console.log('All validation issues:');
    result.validationErrors.getAll().forEach((error, i) => {
      console.log(`${i + 1}. Type: ${error.type}, Severity: ${error.severity}, Message: ${error.message}`);
    });
  }
}

debug().catch(console.error);