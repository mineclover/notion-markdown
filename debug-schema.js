import 'dotenv/config';
import { validateDatabaseFrontmatter } from './dist/lib/notion-markdown/index.js';

async function debugSchema() {
  console.log('=== 실제 데이터베이스 스키마 확인 ===');

  // 실제 API 키로 테스트
  const request = {
    databaseId: '26d48583746080d68428d0656175b5b8',
    yamlContent: 'title: "Test Page"',
    notionApiKey: process.env.NOTION_API_KEY || 'test-key'
  };

  try {
    const result = await validateDatabaseFrontmatter(request);

    console.log('검증 결과:', {
      success: result.success,
      errors: result.validationErrors.getCount('error'),
      warnings: result.validationErrors.getCount('warning')
    });

    if (result.metadata) {
      console.log('메타데이터:', result.metadata);
    }

    // 실제 property type 테스트
    console.log('\n=== Property Type 테스트 ===');
    const typeTest = {
      databaseId: '26d48583746080d68428d0656175b5b8',
      yamlContent: 'title: "Test Page"\nstatus: 123\npriority: []',
      notionApiKey: process.env.NOTION_API_KEY || 'test-key'
    };

    const typeResult = await validateDatabaseFrontmatter(typeTest);
    console.log('Type 테스트 결과:', {
      success: typeResult.success,
      hasErrors: typeResult.validationErrors.hasErrors(),
      hasWarnings: typeResult.validationErrors.hasWarnings(),
      totalItems: typeResult.validationErrors.getCount()
    });

    const allItems = typeResult.validationErrors.getAll();
    console.log('\n검증 항목들:');
    allItems.forEach((item, i) => {
      console.log(`${i + 1}. [${item.severity}] ${item.message}`);
    });

  } catch (error) {
    console.error('에러:', error.message);
  }
}

debugSchema();