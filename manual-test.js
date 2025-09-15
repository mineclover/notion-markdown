import { syncMarkdownToNotion, validateMarkdown, testNotionConnection } from './lib/notion-markdown/index.js';
import fs from 'fs';

async function testLibrary() {
  console.log('🚀 Notion Markdown 라이브러리 테스트 시작...\n');
  
  try {
    // 1. API 연결 테스트
    console.log('1. Notion API 연결 테스트...');
    const connectionResult = await testNotionConnection(process.env.NOTION_API_KEY);
    console.log('✅ API 연결 성공:', connectionResult);
    
    // 2. 마크다운 유효성 검사 테스트
    console.log('\n2. 마크다운 유효성 검사 테스트...');
    const validationResult = await validateMarkdown({
      markdownPath: './test-markdown.md'
    });
    console.log('✅ 유효성 검사 결과:', validationResult);
    
    // 3. 마크다운 파일이 있는지 확인
    if (!fs.existsSync('./test-markdown.md')) {
      console.log('❌ test-markdown.md 파일이 없습니다.');
      return;
    }
    
    console.log('\n📝 실제 업로드를 테스트하려면 Notion 페이지 ID가 필요합니다.');
    console.log('현재는 유효성 검사와 API 연결 테스트만 완료되었습니다.');
    
  } catch (error) {
    console.error('❌ 테스트 실패:', error.message);
    console.error('상세 오류:', error);
  }
}

testLibrary();