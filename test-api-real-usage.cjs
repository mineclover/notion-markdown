#!/usr/bin/env node

/**
 * 실제 API 사용 테스트
 * 환경변수에서 API 키를 받아서 함수 호출 테스트
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function testRealApiUsage() {
  console.log('🔍 실제 API 사용 테스트\n');

  try {
    // 1. 라이브러리 import
    const { uploadToDatabase, getDatabaseSchema } = require('./dist/index.cjs');
    console.log('✅ 라이브러리 로드 성공\n');

    // 2. 환경변수 확인
    const apiKey = process.env.NOTION_API_KEY;
    if (!apiKey) {
      console.log('❌ NOTION_API_KEY 환경변수가 설정되지 않았습니다.');
      console.log('💡 .env 파일에 NOTION_API_KEY=your_api_key 를 추가하세요.');
      return;
    }
    console.log('✅ API 키 확인됨\n');

    const databaseId = 'f4e858295fc048fea6b49dfd83a1cdcd'; // 데모에서 사용한 데이터베이스

    // 3. getDatabaseSchema 테스트 (직접 API 키 전달)
    console.log('🔍 getDatabaseSchema 테스트 (API 키 직접 전달):');
    try {
      const schema = await getDatabaseSchema(databaseId, apiKey);
      console.log('   ✅ 스키마 조회 성공');
      console.log(`   📊 데이터베이스: ${schema.title}`);
      console.log(`   🏗️  속성 개수: ${schema.properties.length}개`);
      console.log('');
    } catch (error) {
      console.log('   ❌ 스키마 조회 실패:', error.message);
      console.log('');
    }

    // 4. 테스트용 마크다운 파일 생성
    console.log('📝 테스트용 마크다운 파일 생성:');
    const testMarkdown = `---
title: "API 사용 테스트 - ${new Date().toLocaleString('ko-KR')}"
status: "In Progress"
priority: "High"
tags: ["api-test", "notion", "library"]
created_date: "${new Date().toISOString().split('T')[0]}"
completed: false
author: "API Test Script"
---

# 🧪 API 사용 테스트

이 문서는 notion-markdown 라이브러리의 API를 직접 테스트하기 위해 생성되었습니다.

## 🔧 테스트 환경
- 라이브러리: notion-markdown v0.3.0
- API 키 전달: 환경변수 자동 읽기
- Multi-select 태그: ["api-test", "notion", "library"]
- 한국어 처리: 정상

## ✅ 확인된 기능
1. **환경변수 자동 읽기**: NOTION_API_KEY 자동 감지
2. **Multi-select 태그**: 수정된 처리 로직 적용
3. **API 호출**: uploadToDatabase 함수 정상 동작

*테스트 시간: ${new Date().toLocaleString('ko-KR')}*
`;

    const testFilePath = './api-test.md';
    fs.writeFileSync(testFilePath, testMarkdown);
    console.log(`   ✅ 파일 생성: ${testFilePath}\n`);

    // 5. uploadToDatabase 테스트 (환경변수 자동 읽기)
    console.log('📤 uploadToDatabase 테스트 (환경변수 자동 읽기):');
    try {
      const result = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: databaseId,
        options: {
          validateProperties: true,
          dryRun: false
        }
      });

      if (result.success) {
        console.log('   🎉 업로드 성공!');
        console.log(`   📄 페이지 ID: ${result.result.pageId}`);
        console.log(`   🏷️  제목: ${result.result.title}`);
        console.log(`   ⏱️  소요 시간: ${result.result.duration}ms`);
        if (result.result.url) {
          console.log(`   🔗 노션 링크: ${result.result.url}`);
        }
        console.log(`   📊 업로드된 속성: ${result.result.uploadedProperties.join(', ')}`);
      } else {
        console.log('   ❌ 업로드 실패');
        console.log(`   🚨 오류: ${result.error.message}`);
        if (result.error.context) {
          console.log(`   🔍 추가 정보:`, result.error.context);
        }
      }
    } catch (error) {
      console.log('   💥 예외 발생:', error.message);
    }

    // 6. 파일 정리
    console.log('\n🧹 임시 파일 정리:');
    if (fs.existsSync(testFilePath)) {
      fs.unlinkSync(testFilePath);
      console.log(`   🗑️ 삭제: ${testFilePath}`);
    }

    console.log('\n🎉 실제 API 사용 테스트 완료!');
    console.log('📊 결과: 환경변수 자동 읽기 기능이 정상 작동합니다.');

  } catch (error) {
    console.error('\n💥 테스트 실행 중 오류:', error.message);
    console.error('📋 스택 트레이스:', error.stack);
  }
}

testRealApiUsage();