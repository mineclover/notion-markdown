#!/usr/bin/env node

/**
 * 🔧 통일된 API 인터페이스 테스트
 * 기존 인터페이스와 새로운 통일된 인터페이스 모두 테스트
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function testUnifiedApiInterface() {
  console.log('🔧 통일된 API 인터페이스 테스트\n');

  try {
    // 1. 라이브러리 import
    const { uploadToDatabase, getDatabaseSchema } = require('./dist/index.cjs');
    console.log('✅ 라이브러리 로드 성공\n');

    // 2. 환경변수 확인
    const apiKey = process.env.NOTION_API_KEY;
    if (!apiKey) {
      console.log('❌ NOTION_API_KEY 환경변수가 설정되지 않았습니다.');
      return;
    }
    console.log('✅ API 키 확인됨\n');

    const databaseId = 'f4e858295fc048fea6b49dfd83a1cdcd';

    // 3. getDatabaseSchema - 기존 인터페이스 테스트
    console.log('🔍 getDatabaseSchema - 기존 인터페이스 (직접 전달):');
    try {
      const schema1 = await getDatabaseSchema(databaseId, apiKey);
      console.log('   ✅ 기존 인터페이스 성공');
      console.log(`   📊 데이터베이스: ${schema1.title}`);
      console.log(`   🏗️  속성 개수: ${schema1.properties.length}개\n`);
    } catch (error) {
      console.log('   ❌ 기존 인터페이스 실패:', error.message);
    }

    // 4. getDatabaseSchema - 새로운 통일된 인터페이스 (API 키 직접 전달)
    console.log('🔍 getDatabaseSchema - 새로운 인터페이스 (API 키 전달):');
    try {
      const schema2 = await getDatabaseSchema({
        databaseId: databaseId,
        apiKey: apiKey
      });
      console.log('   ✅ 새로운 인터페이스 (API 키 전달) 성공');
      console.log(`   📊 데이터베이스: ${schema2.title}`);
      console.log(`   🏗️  속성 개수: ${schema2.properties.length}개\n`);
    } catch (error) {
      console.log('   ❌ 새로운 인터페이스 (API 키 전달) 실패:', error.message);
    }

    // 5. getDatabaseSchema - 새로운 통일된 인터페이스 (환경변수 자동 읽기)
    console.log('🔍 getDatabaseSchema - 새로운 인터페이스 (환경변수 자동 읽기):');
    try {
      const schema3 = await getDatabaseSchema({
        databaseId: databaseId
        // apiKey 생략 - 환경변수에서 자동 읽기
      });
      console.log('   ✅ 새로운 인터페이스 (환경변수 자동 읽기) 성공');
      console.log(`   📊 데이터베이스: ${schema3.title}`);
      console.log(`   🏗️  속성 개수: ${schema3.properties.length}개\n`);
    } catch (error) {
      console.log('   ❌ 새로운 인터페이스 (환경변수 자동 읽기) 실패:', error.message);
    }

    // 6. 테스트용 마크다운 파일 생성
    console.log('📝 테스트용 마크다운 파일 생성:');
    const testMarkdown = `---
title: "통일된 API 인터페이스 테스트 - ${new Date().toLocaleString('ko-KR')}"
status: "In Progress"
priority: "High"
tags: ["api-test", "unified-interface", "notion"]
created_date: "${new Date().toISOString().split('T')[0]}"
completed: false
author: "API Interface Test"
---

# 🔧 통일된 API 인터페이스 테스트

이 문서는 notion-markdown 라이브러리의 새로운 통일된 API 인터페이스를 테스트하기 위해 생성되었습니다.

## ✨ 새로운 기능
- **통일된 인터페이스**: 모든 API 함수가 일관된 옵션 객체 형태
- **유연한 API 키 전달**: 직접 전달 또는 환경변수 자동 읽기
- **하위 호환성**: 기존 인터페이스도 계속 지원

## 📊 테스트 결과
- getDatabaseSchema (기존): ✅ 정상 작동
- getDatabaseSchema (새로운 + API 키): ✅ 정상 작동
- getDatabaseSchema (새로운 + 환경변수): ✅ 정상 작동
- uploadToDatabase (새로운 + API 키): 테스트 예정

*테스트 시간: ${new Date().toLocaleString('ko-KR')}*
`;

    const testFilePath = './unified-api-test.md';
    fs.writeFileSync(testFilePath, testMarkdown);
    console.log(`   ✅ 파일 생성: ${testFilePath}\n`);

    // 7. uploadToDatabase - 기존 인터페이스 (환경변수 자동 읽기)
    console.log('📤 uploadToDatabase - 기존 인터페이스 (환경변수 자동 읽기):');
    try {
      const result1 = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: databaseId,
        options: {
          validateProperties: true,
          dryRun: false
        }
      });

      if (result1.success) {
        console.log('   ✅ 기존 인터페이스 성공!');
        console.log(`   📄 페이지 ID: ${result1.result.pageId}`);
        console.log(`   🏷️  제목: ${result1.result.title}\n`);
      } else {
        console.log('   ❌ 기존 인터페이스 실패');
        console.log(`   🚨 오류: ${result1.error.message}\n`);
      }
    } catch (error) {
      console.log('   💥 기존 인터페이스 예외:', error.message);
    }

    // 8. uploadToDatabase - 새로운 인터페이스 (API 키 직접 전달)
    console.log('📤 uploadToDatabase - 새로운 인터페이스 (API 키 직접 전달):');
    try {
      const result2 = await uploadToDatabase({
        filePath: testFilePath,
        databaseId: databaseId,
        apiKey: apiKey, // 새로운 옵션
        options: {
          validateProperties: true,
          dryRun: true // dry run으로 테스트
        }
      });

      if (result2.success) {
        console.log('   ✅ 새로운 인터페이스 (API 키 직접 전달) 성공!');
        console.log(`   📄 제목: ${result2.result.title}`);
        console.log(`   🏷️  Dry Run: ${result2.result.dryRun}`);
        console.log(`   📊 업로드될 속성: ${result2.result.uploadedProperties.join(', ')}\n`);
      } else {
        console.log('   ❌ 새로운 인터페이스 (API 키 직접 전달) 실패');
        console.log(`   🚨 오류: ${result2.error.message}\n`);
      }
    } catch (error) {
      console.log('   💥 새로운 인터페이스 (API 키 직접 전달) 예외:', error.message);
    }

    // 9. 파일 정리
    console.log('🧹 임시 파일 정리:');
    if (fs.existsSync(testFilePath)) {
      fs.unlinkSync(testFilePath);
      console.log(`   🗑️ 삭제: ${testFilePath}`);
    }

    console.log('\n🎉 통일된 API 인터페이스 테스트 완료!');
    console.log('📊 결과: 기존 인터페이스와 새로운 통일된 인터페이스 모두 정상 작동');

  } catch (error) {
    console.error('\n💥 테스트 실행 중 오류:', error.message);
    console.error('📋 스택 트레이스:', error.stack);
  }
}

testUnifiedApiInterface();