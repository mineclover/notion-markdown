#!/usr/bin/env node

/**
 * 간단한 업로드 예제
 * Simple Upload Example
 */

const { uploadToDatabase, syncMarkdownToNotion } = require('../dist/index.cjs');
require('dotenv').config();

const NOTION_API_KEY = process.env.NOTION_API_KEY;

async function uploadToDataBaseExample() {
  console.log('📤 데이터베이스 업로드 예제\n');

  try {
    const result = await uploadToDatabase({
      filePath: './sample-document.md',
      databaseId: 'your-database-id-here', // 실제 데이터베이스 ID로 교체
      options: {
        validateProperties: true,
        dryRun: false, // true로 설정하면 실제 업로드 없이 미리보기만
        propertyMappings: {
          'custom_field': 'Database Property Name'
        }
      }
    });

    if (result.success) {
      console.log('✅ 업로드 성공!');
      console.log(`📄 페이지 ID: ${result.result.pageId}`);
      console.log(`🏷️  제목: ${result.result.title}`);
      console.log(`🔗 노션 링크: ${result.result.url}`);
      console.log(`📊 업로드된 속성: ${result.result.uploadedProperties.join(', ')}`);
      console.log(`⏱️  소요 시간: ${result.result.duration}ms`);
    } else {
      console.log('❌ 업로드 실패');
      console.log(`오류 코드: ${result.error?.code}`);
      console.log(`오류 메시지: ${result.error?.message}`);
    }
  } catch (error) {
    console.error('💥 오류:', error.message);
  }
}

async function uploadToPageExample() {
  console.log('📄 페이지 업로드 예제\n');

  try {
    const result = await syncMarkdownToNotion({
      markdownPath: './sample-document.md',
      notionPageId: 'your-page-id-here', // 실제 페이지 ID로 교체
      notionApiKey: NOTION_API_KEY,
      overwrite: true,
      validateBeforeSync: true
    });

    if (result.success) {
      console.log('✅ 동기화 성공!');
      console.log(`📄 페이지 ID: ${result.notionPageId}`);
      console.log(`📦 생성된 블록: ${result.blocksCreated}개`);
      console.log(`🔄 업데이트된 블록: ${result.blocksUpdated}개`);
      console.log(`⏭️  건너뛴 블록: ${result.blocksSkipped}개`);
      console.log(`⏱️  소요 시간: ${result.metadata.syncDuration}ms`);
      console.log(`🕐 동기화 시간: ${result.syncedAt.toLocaleString('ko-KR')}`);
    } else {
      console.log('❌ 동기화 실패');
      console.log(`오류: ${result.error}`);
    }
  } catch (error) {
    console.error('💥 오류:', error.message);
  }
}

// 사용법 설명
function showUsage() {
  console.log('🚀 Notion Markdown 라이브러리 사용법\n');

  console.log('📋 필요한 설정:');
  console.log('1. .env 파일에 NOTION_API_KEY=your_api_key 추가');
  console.log('2. sample-document.md 파일 생성 (아래 예제 참조)');
  console.log('3. 실제 데이터베이스 ID 또는 페이지 ID로 교체\n');

  console.log('📄 sample-document.md 예제:');
  console.log('---');
  console.log('title: "나의 문서"');
  console.log('status: "작성중"');
  console.log('priority: "높음"');
  console.log('tags: ["중요", "프로젝트"]');
  console.log('created_date: "2025-01-15"');
  console.log('completed: false');
  console.log('---');
  console.log('');
  console.log('# 문서 제목');
  console.log('');
  console.log('이것은 **마크다운** 문서입니다.');
  console.log('');
  console.log('## 목록 예제');
  console.log('- 항목 1');
  console.log('- 항목 2');
  console.log('- 항목 3');
  console.log('');
  console.log('```javascript');
  console.log('console.log("Hello, Notion!");');
  console.log('```\n');

  console.log('🔗 노션에서 데이터베이스/페이지 ID 찾는 방법:');
  console.log('1. 노션에서 데이터베이스/페이지 열기');
  console.log('2. URL에서 ID 복사 (예: https://notion.so/database-name-abc123def456)');
  console.log('3. abc123def456 부분이 ID입니다\n');
}

// 실행
if (!NOTION_API_KEY) {
  console.error('❌ NOTION_API_KEY가 설정되지 않았습니다.');
  console.log('   .env 파일에 NOTION_API_KEY=your_api_key를 추가하세요.\n');
  showUsage();
} else {
  showUsage();

  console.log('💡 테스트하려면:');
  console.log('1. uploadToDataBaseExample() 함수 호출 - 데이터베이스 업로드');
  console.log('2. uploadToPageExample() 함수 호출 - 페이지 업로드\n');

  // 실제 ID가 있다면 아래 주석을 해제하고 실행
  // uploadToDataBaseExample();
  // uploadToPageExample();
}

module.exports = {
  uploadToDataBaseExample,
  uploadToPageExample,
  showUsage
};