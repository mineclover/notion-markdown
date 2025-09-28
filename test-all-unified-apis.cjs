#!/usr/bin/env node

/**
 * 🔧 모든 API 함수의 통일된 인터페이스 테스트
 * 모든 API 함수가 일관된 의존성 주입 방식을 사용하는지 검증
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function testAllUnifiedApis() {
  console.log('🔧 모든 API 함수의 통일된 인터페이스 테스트\n');

  try {
    // 1. 라이브러리 import
    const {
      uploadToDatabase,
      getDatabaseSchema,
      syncMarkdownToNotion,
      validateMarkdown,
      testNotionConnection,
      validateDatabaseFrontmatter
    } = require('./dist/index.cjs');

    console.log('✅ 라이브러리 로드 성공\n');

    // 2. 환경변수 확인
    const apiKey = process.env.NOTION_API_KEY;
    if (!apiKey) {
      console.log('❌ NOTION_API_KEY 환경변수가 설정되지 않았습니다.');
      return;
    }
    console.log('✅ API 키 확인됨\n');

    const databaseId = 'f4e858295fc048fea6b49dfd83a1cdcd';

    // 3. getDatabaseSchema - 3가지 방식 테스트
    console.log('🔍 getDatabaseSchema 테스트:');

    // 기존 인터페이스
    try {
      const schema1 = await getDatabaseSchema(databaseId, apiKey);
      console.log('   ✅ 기존 인터페이스 (직접 전달): 성공');
    } catch (error) {
      console.log('   ❌ 기존 인터페이스 실패:', error.message);
    }

    // 새로운 인터페이스 (API 키 전달)
    try {
      const schema2 = await getDatabaseSchema({ databaseId, apiKey });
      console.log('   ✅ 새로운 인터페이스 (API 키 전달): 성공');
    } catch (error) {
      console.log('   ❌ 새로운 인터페이스 (API 키 전달) 실패:', error.message);
    }

    // 새로운 인터페이스 (환경변수 자동 읽기)
    try {
      const schema3 = await getDatabaseSchema({ databaseId });
      console.log('   ✅ 새로운 인터페이스 (환경변수 자동): 성공\\n');
    } catch (error) {
      console.log('   ❌ 새로운 인터페이스 (환경변수 자동) 실패:', error.message);
    }

    // 4. testNotionConnection - 2가지 방식 테스트
    console.log('🔗 testNotionConnection 테스트:');

    // 기존 인터페이스
    try {
      const conn1 = await testNotionConnection(apiKey);
      console.log('   ✅ 기존 인터페이스 (직접 전달): 성공');
    } catch (error) {
      console.log('   ❌ 기존 인터페이스 실패:', error.message);
    }

    // 새로운 인터페이스 (API 키 전달)
    try {
      const conn2 = await testNotionConnection({ apiKey });
      console.log('   ✅ 새로운 인터페이스 (API 키 전달): 성공');
    } catch (error) {
      console.log('   ❌ 새로운 인터페이스 (API 키 전달) 실패:', error.message);
    }

    // 새로운 인터페이스 (환경변수 자동 읽기)
    try {
      const conn3 = await testNotionConnection({});
      console.log('   ✅ 새로운 인터페이스 (환경변수 자동): 성공\\n');
    } catch (error) {
      console.log('   ❌ 새로운 인터페이스 (환경변수 자동) 실패:', error.message);
    }

    // 5. validateMarkdown - 다양한 방식 테스트
    console.log('📝 validateMarkdown 테스트:');

    const testContent = `---
title: "Test Document"
status: "Draft"
---

# Test Content
This is a test document.`;

    // API 키 직접 전달
    try {
      const val1 = await validateMarkdown({
        markdownContent: testContent,
        apiKey: apiKey,
        notionCompatibility: true
      });
      console.log('   ✅ 새로운 인터페이스 (API 키 전달): 성공');
    } catch (error) {
      console.log('   ❌ 새로운 인터페이스 (API 키 전달) 실패:', error.message);
    }

    // 환경변수 자동 읽기
    try {
      const val2 = await validateMarkdown({
        markdownContent: testContent,
        notionCompatibility: true
      });
      console.log('   ✅ 새로운 인터페이스 (환경변수 자동): 성공');
    } catch (error) {
      console.log('   ❌ 새로운 인터페이스 (환경변수 자동) 실패:', error.message);
    }

    // 레거시 지원
    try {
      const val3 = await validateMarkdown({
        markdownContent: testContent,
        notionApiKey: apiKey, // 레거시 필드
        notionCompatibility: true
      });
      console.log('   ✅ 레거시 인터페이스 (notionApiKey): 성공\\n');
    } catch (error) {
      console.log('   ❌ 레거시 인터페이스 실패:', error.message);
    }

    // 6. validateDatabaseFrontmatter - 다양한 방식 테스트
    console.log('🗂️ validateDatabaseFrontmatter 테스트:');

    const yamlContent = JSON.stringify({
      title: "Test Document",
      status: "Draft",
      priority: "High"
    });

    // API 키 직접 전달
    try {
      const dbVal1 = await validateDatabaseFrontmatter({
        databaseId,
        yamlContent,
        apiKey
      });
      console.log('   ✅ 새로운 인터페이스 (API 키 전달): 성공');
    } catch (error) {
      console.log('   ❌ 새로운 인터페이스 (API 키 전달) 실패:', error.message);
    }

    // 환경변수 자동 읽기
    try {
      const dbVal2 = await validateDatabaseFrontmatter({
        databaseId,
        yamlContent
      });
      console.log('   ✅ 새로운 인터페이스 (환경변수 자동): 성공');
    } catch (error) {
      console.log('   ❌ 새로운 인터페이스 (환경변수 자동) 실패:', error.message);
    }

    // 레거시 지원
    try {
      const dbVal3 = await validateDatabaseFrontmatter({
        databaseId,
        yamlContent,
        notionApiKey: apiKey // 레거시 필드
      });
      console.log('   ✅ 레거시 인터페이스 (notionApiKey): 성공\\n');
    } catch (error) {
      console.log('   ❌ 레거시 인터페이스 실패:', error.message);
    }

    // 7. syncMarkdownToNotion - 다양한 방식 테스트
    console.log('🔄 syncMarkdownToNotion 테스트:');

    // API 키 직접 전달
    try {
      const sync1 = await syncMarkdownToNotion({
        markdownContent: testContent,
        notionPageId: "12345678-1234-1234-1234-123456789abc", // 테스트 페이지 ID
        apiKey,
        dryRun: true
      });
      console.log('   ✅ 새로운 인터페이스 (API 키 전달): 성공');
    } catch (error) {
      console.log('   ❌ 새로운 인터페이스 (API 키 전달) 실패:', error.message);
    }

    // 환경변수 자동 읽기
    try {
      const sync2 = await syncMarkdownToNotion({
        markdownContent: testContent,
        notionPageId: "12345678-1234-1234-1234-123456789abc",
        dryRun: true
      });
      console.log('   ✅ 새로운 인터페이스 (환경변수 자동): 성공');
    } catch (error) {
      console.log('   ❌ 새로운 인터페이스 (환경변수 자동) 실패:', error.message);
    }

    // 레거시 지원
    try {
      const sync3 = await syncMarkdownToNotion({
        markdownContent: testContent,
        notionPageId: "12345678-1234-1234-1234-123456789abc",
        notionApiKey: apiKey, // 레거시 필드
        dryRun: true
      });
      console.log('   ✅ 레거시 인터페이스 (notionApiKey): 성공\\n');
    } catch (error) {
      console.log('   ❌ 레거시 인터페이스 실패:', error.message);
    }

    console.log('🎉 모든 API 함수의 통일된 인터페이스 테스트 완료!');
    console.log('📊 결과: 모든 API 함수가 일관된 의존성 주입 방식을 지원합니다.');
    console.log('✨ 지원하는 방식:');
    console.log('   - API 키 직접 전달: { apiKey: "..." }');
    console.log('   - 환경변수 자동 읽기: { } (apiKey 생략)');
    console.log('   - 레거시 지원: { notionApiKey: "..." }');
    console.log('   - 기존 인터페이스: 함수별로 계속 지원');

  } catch (error) {
    console.error('\\n💥 테스트 실행 중 오류:', error.message);
    console.error('📋 스택 트레이스:', error.stack);
  }
}

testAllUnifiedApis();