#!/usr/bin/env node

/**
 * Notion Markdown Library Usage Example
 * 실제 업로드/다운로드 테스트
 */

const { syncMarkdownToNotion, uploadToDatabase, getDatabaseSchema } = require('./dist/index.cjs');
const fs = require('fs');
const path = require('path');

// 환경 변수에서 API 키 가져오기
require('dotenv').config();

const NOTION_API_KEY = process.env.NOTION_API_KEY;

if (!NOTION_API_KEY) {
  console.error('❌ NOTION_API_KEY 환경변수가 설정되지 않았습니다.');
  console.log('   .env 파일에 NOTION_API_KEY=your_api_key 를 추가하세요.');
  process.exit(1);
}

// 테스트용 마크다운 파일 생성
const testMarkdownContent = `---
title: "테스트 문서"
status: "작성중"
priority: "높음"
tags: ["테스트", "예제"]
created_date: "2025-01-15"
completed: false
---

# 노션 마크다운 라이브러리 테스트

이 문서는 **notion-markdown** 라이브러리를 사용하여 자동으로 업로드된 테스트 문서입니다.

## 주요 기능

### ✅ 마크다운 → 노션 변환
- 헤딩, 리스트, 코드 블록 지원
- 프론트매터를 통한 데이터베이스 속성 매핑
- 실시간 업로드 및 동기화

### 📊 지원하는 속성 타입
- **텍스트**: title, rich_text
- **숫자**: number
- **날짜**: date (ISO 형식)
- **체크박스**: checkbox (true/false)
- **선택**: select, multi_select
- **URL**: url

## 코드 예제

\`\`\`javascript
const { uploadToDatabase } = require('notion-markdown');

const result = await uploadToDatabase({
  filePath: './document.md',
  databaseId: 'your-database-id'
});

console.log('업로드 결과:', result);
\`\`\`

## 테스트 데이터

| 항목 | 값 | 설명 |
|------|----|----- |
| 라이브러리 | notion-markdown | TypeScript 기반 |
| 버전 | v0.3.0 | 레거시 API 제거 완료 |
| 상태 | ✅ 정상 | 모든 테스트 통과 |

---

*생성 시간: ${new Date().toLocaleString('ko-KR')}*
*라이브러리: notion-markdown v0.3.0*
`;

const testFilePath = path.join(__dirname, 'test-document.md');

async function main() {
  try {
    console.log('🚀 Notion Markdown 라이브러리 사용 예제 시작\n');

    // 1. 테스트 파일 생성
    console.log('📝 테스트 마크다운 파일 생성...');
    fs.writeFileSync(testFilePath, testMarkdownContent);
    console.log(`   ✅ 파일 생성: ${testFilePath}\n`);

    // 2. 데이터베이스 스키마 확인 (예시 데이터베이스 ID)
    const testDatabaseId = '26d48583746080d68428d0656175b5b8'; // 예시 ID
    console.log('🔍 데이터베이스 스키마 확인...');

    try {
      const schema = await getDatabaseSchema(testDatabaseId, NOTION_API_KEY);
      if (schema.success) {
        console.log('   ✅ 데이터베이스 연결 성공');
        console.log(`   📊 데이터베이스: ${schema.title}`);
        console.log(`   🏗️  속성 개수: ${schema.properties.length}개`);

        // 속성 목록 출력
        schema.properties.forEach(prop => {
          console.log(`      - ${prop.name}: ${prop.type}`);
        });
        console.log('');
      } else {
        console.log('   ⚠️  데이터베이스 스키마 가져오기 실패');
        console.log(`   📄 일반 페이지 업로드로 전환합니다.\n`);
      }
    } catch (schemaError) {
      console.log('   ⚠️  데이터베이스 스키마 확인 실패 (데모 계속 진행)');
      console.log(`   📄 일반 페이지 업로드로 전환합니다.\n`);
    }

    // 3. 데이터베이스에 업로드 시도
    console.log('📤 데이터베이스 업로드 시도...');
    try {
      const uploadResult = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: testDatabaseId,
        options: {
          validateProperties: true,
          dryRun: false
        }
      });

      if (uploadResult.success) {
        console.log('   ✅ 데이터베이스 업로드 성공!');
        console.log(`   📄 페이지 ID: ${uploadResult.result.pageId}`);
        console.log(`   🏷️  제목: ${uploadResult.result.title}`);
        console.log(`   ⏱️  소요 시간: ${uploadResult.result.duration}ms`);

        if (uploadResult.result.url) {
          console.log(`   🔗 노션 링크: ${uploadResult.result.url}`);
        }

        console.log(`   📊 업로드된 속성: ${uploadResult.result.uploadedProperties.join(', ')}\n`);
      } else {
        console.log('   ❌ 데이터베이스 업로드 실패');
        console.log(`   🚨 오류: ${uploadResult.error?.message}\n`);

        // 일반 페이지 업로드로 폴백
        console.log('📄 일반 페이지 업로드로 재시도...');
        await uploadToPage();
      }
    } catch (uploadError) {
      console.log('   ❌ 데이터베이스 업로드 중 오류 발생');
      console.log(`   🚨 오류: ${uploadError.message}\n`);

      // 일반 페이지 업로드로 폴백
      console.log('📄 일반 페이지 업로드로 재시도...');
      await uploadToPage();
    }

  } catch (error) {
    console.error('❌ 실행 중 오류 발생:', error.message);
  } finally {
    // 테스트 파일 정리
    if (fs.existsSync(testFilePath)) {
      fs.unlinkSync(testFilePath);
      console.log('🧹 테스트 파일 정리 완료');
    }
  }
}

// 일반 페이지 업로드 함수
async function uploadToPage() {
  // 일반 페이지 업로드는 페이지 ID가 필요하므로 시뮬레이션만
  console.log('   ⚠️  일반 페이지 업로드는 기존 페이지 ID가 필요합니다.');
  console.log('   📖 사용법:');
  console.log('   ```javascript');
  console.log('   const result = await syncMarkdownToNotion({');
  console.log('     markdownPath: "./document.md",');
  console.log('     notionPageId: "your-page-id",');
  console.log('     notionApiKey: process.env.NOTION_API_KEY');
  console.log('   });');
  console.log('   ```\n');
}

// 실행
main().then(() => {
  console.log('✨ 예제 실행 완료!');
  console.log('\n📚 추가 정보:');
  console.log('   📖 API 문서: ./docs/API.md');
  console.log('   🔧 사용 예제: ./examples/');
  console.log('   🌐 GitHub: https://github.com/your-username/notion-markdown');
}).catch(error => {
  console.error('💥 예제 실행 실패:', error);
  process.exit(1);
});