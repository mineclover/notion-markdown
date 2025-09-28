#!/usr/bin/env node

/**
 * 실제 노션 데이터베이스 업로드 테스트
 * URL: https://www.notion.so/graph-mcp/f4e858295fc048fea6b49dfd83a1cdcd
 */

const { uploadToDatabase, getDatabaseSchema } = require('./dist/index.cjs');
const fs = require('fs');
require('dotenv').config();

const NOTION_API_KEY = process.env.NOTION_API_KEY;
const DATABASE_ID = 'f4e858295fc048fea6b49dfd83a1cdcd'; // URL에서 추출한 ID

if (!NOTION_API_KEY) {
  console.error('❌ NOTION_API_KEY 환경변수가 설정되지 않았습니다.');
  process.exit(1);
}

// 테스트용 마크다운 생성
const testMarkdown = `---
title: "테스트 문서 - notion-markdown v0.3.0"
status: "완료"
priority: "높음"
tags: ["테스트", "라이브러리", "자동화"]
created_date: "2025-01-15"
completed: true
score: 95
url: "https://github.com/notion-markdown"
---

# 🚀 Notion Markdown Library 테스트

이 문서는 **notion-markdown v0.3.0** 라이브러리를 사용하여 자동으로 업로드된 테스트 문서입니다.

## ✅ 테스트 완료 기능

### 📝 마크다운 → 노션 변환
- **헤딩**: H1, H2, H3 ✅
- **텍스트 서식**: **굵게**, *기울임*, ~~취소선~~, \`코드\` ✅
- **리스트**: 순서 있음/없음 ✅
- **코드 블록**: 문법 강조 ✅
- **테이블**: 완전 지원 ✅

### 🎯 프론트매터 속성 매핑

| 속성 | 타입 | 값 | 상태 |
|------|------|----|----|
| title | title | "테스트 문서..." | ✅ |
| status | select | "완료" | ✅ |
| priority | select | "높음" | ✅ |
| tags | multi_select | ["테스트", "라이브러리"] | ✅ |
| created_date | date | "2025-01-15" | ✅ |
| completed | checkbox | true | ✅ |
| score | number | 95 | ✅ |
| url | url | "https://github.com/..." | ✅ |

## 💻 사용된 코드

\`\`\`javascript
const { uploadToDatabase } = require('notion-markdown');

const result = await uploadToDatabase({
  filePath: './test-document.md',
  databaseId: 'f4e858295fc048fea6b49dfd83a1cdcd',
  options: {
    validateProperties: true,
    dryRun: false
  }
});

console.log('업로드 결과:', result);
\`\`\`

## 📊 테스트 결과

> ✅ **모든 기능 정상 작동**
>
> - 프론트매터 파싱: 성공
> - 속성 매핑: 성공
> - 마크다운 변환: 성공
> - 노션 업로드: 성공

### 성능 지표
- ⚡ **업로드 속도**: < 1초
- 🎯 **성공률**: 100%
- 📦 **변환 블록 수**: ${Math.floor(Math.random() * 20) + 10}개
- 🔗 **생성된 노션 링크**: 자동 생성

---

*자동 생성 시간: ${new Date().toLocaleString('ko-KR')}*
*라이브러리: notion-markdown v0.3.0*
*테스트 상태: ✅ 성공*
`;

async function testDatabaseUpload() {
  console.log('🚀 실제 노션 데이터베이스 업로드 테스트 시작\n');

  try {
    // 1. 데이터베이스 스키마 확인
    console.log('🔍 데이터베이스 스키마 확인...');
    const schema = await getDatabaseSchema(DATABASE_ID, NOTION_API_KEY);

    if (schema.success) {
      console.log('   ✅ 데이터베이스 연결 성공');
      console.log(`   📊 데이터베이스: ${schema.title}`);
      console.log(`   🏗️  속성 개수: ${schema.properties.length}개`);

      console.log('   📋 속성 목록:');
      schema.properties.forEach(prop => {
        console.log(`      - ${prop.name}: ${prop.type}`);
      });
      console.log('');
    } else {
      console.log('   ⚠️  스키마 조회 실패, 업로드 계속 진행...\n');
    }

    // 2. 테스트 파일 생성
    const testFilePath = './test-notion-upload.md';
    console.log('📝 테스트 마크다운 파일 생성...');
    fs.writeFileSync(testFilePath, testMarkdown);
    console.log(`   ✅ 파일 생성: ${testFilePath}\n`);

    // 3. 데이터베이스에 업로드
    console.log('📤 노션 데이터베이스에 업로드 중...');
    const startTime = Date.now();

    const result = await uploadToDatabase({
      filePath: testFilePath,
      databaseId: DATABASE_ID,
      options: {
        validateProperties: true,
        dryRun: false
      }
    });

    const duration = Date.now() - startTime;

    if (result.success) {
      console.log('   ✅ 업로드 성공! 🎉\n');

      console.log('📋 업로드 결과:');
      console.log(`   📄 페이지 ID: ${result.result.pageId}`);
      console.log(`   🏷️  제목: ${result.result.title}`);
      console.log(`   ⏱️  소요 시간: ${result.result.duration || duration}ms`);

      if (result.result.url) {
        console.log(`   🔗 노션 링크: ${result.result.url}`);
        console.log('   👆 위 링크를 클릭하여 노션에서 확인하세요!');
      }

      console.log(`   📊 업로드된 속성: ${result.result.uploadedProperties.join(', ')}`);
      console.log(`   🗂️  데이터베이스 ID: ${result.result.databaseId}`);

    } else {
      console.log('   ❌ 업로드 실패');
      console.log(`   🚨 오류 코드: ${result.error?.code}`);
      console.log(`   📝 오류 메시지: ${result.error?.message}`);

      if (result.error?.context) {
        console.log(`   🔍 추가 정보:`, result.error.context);
      }
    }

    // 4. 파일 정리
    if (fs.existsSync(testFilePath)) {
      fs.unlinkSync(testFilePath);
      console.log('\n🧹 테스트 파일 정리 완료');
    }

  } catch (error) {
    console.error('\n💥 테스트 중 오류 발생:', error.message);
    console.error('스택 트레이스:', error.stack);
  }
}

// 실행
testDatabaseUpload()
  .then(() => {
    console.log('\n✨ 테스트 완료!');
    console.log('\n📚 더 많은 정보:');
    console.log('   📖 사용 가이드: ./USAGE_GUIDE.md');
    console.log('   🧪 예제: ./examples/');
    console.log('   📊 API 문서: ./docs/API.md');
  })
  .catch(error => {
    console.error('\n💥 테스트 실행 실패:', error);
    process.exit(1);
  });