import 'dotenv/config';
import { validateDatabaseFrontmatter } from './dist/lib/notion-markdown/index.js';
import { DatabaseService } from './dist/lib/notion-markdown/services/DatabaseService.js';

async function debugUnknownPropsTest() {
  // First get the schema directly to see what's available
  console.log('=== Getting Database Schema ===');
  const dbService = new DatabaseService({ auth: process.env.NOTION_API_KEY });
  const schemaResult = await dbService.getDatabaseSchema('26d48583746080d68428d0656175b5b8');

  if (schemaResult.success && schemaResult.data) {
    console.log('Database properties:');
    schemaResult.data.properties.forEach((prop, i) => {
      console.log(`  ${i + 1}. ${prop.name} (${prop.type})`);
    });
    console.log('Required properties:', schemaResult.data.getValidationRules().requiredProperties);
    console.log('Optional properties:', schemaResult.data.getValidationRules().optionalProperties);
  }

  console.log('\n=== Testing Validation ===');
  const request = {
    databaseId: '26d48583746080d68428d0656175b5b8',
    yamlContent: 'title: "Test Page"\nunknown_property: "value"\nanother_unknown: "test"',
    notionApiKey: process.env.NOTION_API_KEY
  };

  console.log('Testing unknown properties validation...');
  const result = await validateDatabaseFrontmatter(request);

  console.log('Result success:', result.success);
  console.log('Has errors:', result.validationErrors.hasErrors());
  console.log('Has warnings:', result.validationErrors.hasWarnings());

  const allErrors = result.validationErrors.getAll();
  console.log('All validation items:');
  allErrors.forEach((item, i) => {
    console.log(`${i + 1}. Severity: ${item.severity}, Type: ${item.type}, Message: "${item.message}"`);
  });

  // Check if warnings method exists
  try {
    const warnings = result.validationErrors.getBySeverity('warning');
    console.log('Warnings found:', warnings.length);
  } catch (e) {
    console.log('getBySeverity method does not exist:', e.message);
  }
}

debugUnknownPropsTest().catch(console.error);