import 'dotenv/config';
import { validateDatabaseFrontmatter } from './dist/lib/notion-markdown/index.js';

async function debugWarnings() {
  const request = {
    databaseId: '26d48583746080d68428d0656175b5b8',
    yamlContent: 'title: "Test Page"\nunknown_property: "value"\nanother_unknown: "test"',
    notionApiKey: process.env.NOTION_API_KEY
  };

  console.log('Testing specific warning test case...');
  const result = await validateDatabaseFrontmatter(request);

  console.log('Result:', {
    success: result.success,
    hasWarnings: result.validationErrors.hasWarnings(),
  });

  const warnings = result.validationErrors.getWarnings();
  console.log('Warnings:');
  warnings.forEach((w, i) => {
    console.log(`${i + 1}. Type: ${w.type}, Message: "${w.message}"`);
  });

  console.log('Looking for "unknown_property":', warnings.some(w => w.message.includes('unknown_property')));
  console.log('Looking for "Unknown Property":', warnings.some(w => w.message.includes('Unknown Property')));
}

debugWarnings().catch(console.error);