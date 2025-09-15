import 'dotenv/config';
import { validateDatabaseFrontmatter } from './dist/lib/notion-markdown/index.js';

async function debugRequired() {
  const request = {
    databaseId: '26d48583746080d68428d0656175b5b8',
    yamlContent: 'status: "In Progress"\npriority: "High"', // missing title
    notionApiKey: process.env.NOTION_API_KEY
  };

  console.log('Testing missing required property (title)...');
  const result = await validateDatabaseFrontmatter(request);

  console.log('Result:', {
    success: result.success,
    hasErrors: result.validationErrors.hasErrors(),
    hasWarnings: result.validationErrors.hasWarnings(),
  });

  const allIssues = result.validationErrors.getAll();
  console.log('All issues:');
  allIssues.forEach((issue, i) => {
    console.log(`${i + 1}. Type: ${issue.type}, Severity: ${issue.severity}, Message: "${issue.message}"`);
  });

  const errors = result.validationErrors.getErrors();
  console.log(`\nErrors (${errors.length}):`);
  errors.forEach((error, i) => {
    console.log(`${i + 1}. "${error.message}"`);
  });
}

debugRequired().catch(console.error);