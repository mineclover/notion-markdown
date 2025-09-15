import 'dotenv/config';
import { validateDatabaseFrontmatter } from './dist/lib/notion-markdown/index.js';

async function debugTitleTest() {
  const request = {
    databaseId: '26d48583746080d68428d0656175b5b8',
    yamlContent: 'status: "In Progress"\npriority: "High"', // missing title
    notionApiKey: process.env.NOTION_API_KEY
  };

  console.log('Testing the specific title test assertion...');
  const result = await validateDatabaseFrontmatter(request);

  const errors = result.validationErrors.getErrors();
  console.log('Errors found:');
  errors.forEach((e, i) => {
    console.log(`${i + 1}. Type: ${typeof e}, Message: "${e.message}"`);
    console.log(`   - Message type: ${typeof e.message}`);
    console.log(`   - Message constructor: ${e.message.constructor.name}`);
    console.log(`   - Property descriptor:`, Object.getOwnPropertyDescriptor(e, 'message'));

    const msg = String(e.message);
    console.log(`   - String(message): "${msg}"`);
    console.log(`   - includes 'Required': ${msg.includes('Required')}`);
    console.log(`   - includes 'required': ${msg.includes('required')}`);
    console.log(`   - includes 'title': ${msg.includes('title')}`);
  });

  const hasRequiredOrTitle = errors.some(e => e.message.includes('title') || e.message.includes('required'));
  console.log('Test assertion result:', hasRequiredOrTitle);
  console.log('Expected: true, Got:', hasRequiredOrTitle);
}

debugTitleTest().catch(console.error);