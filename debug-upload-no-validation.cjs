#!/usr/bin/env node

/**
 * 유효성 검사 없이 업로드 테스트
 */

const { uploadToDatabase } = require('./dist/index.cjs');
require('dotenv').config();

const DATABASE_ID = 'f4e858295fc048fea6b49dfd83a1cdcd';

const testMarkdown = `---
title: "유효성검사 없는 테스트"
status: "Done"
priority: "High"
tags: ["test", "notion"]
created_date: "2025-01-15"
completed: true
author: "Claude"
---

# 🚀 유효성 검사 없는 업로드 테스트

이 테스트는 유효성 검사를 건너뛰고 직접 업로드를 시도합니다.

## 데이터베이스 속성 확인
- Name: 유효성검사 없는 테스트
- Status: Done (기존 옵션)
- Priority: High (기존 옵션)
- Tags: test, notion (기존 옵션들)
- Created Date: 2025-01-15
- Completed: true
- Author: Claude

> 이번에는 성공할까요? 🤞
`;

async function testWithoutValidation() {
  console.log('🔍 유효성 검사 없이 업로드 테스트\n');

  try {
    const fs = require('fs');
    const testFilePath = './test-no-validation.md';
    fs.writeFileSync(testFilePath, testMarkdown);
    console.log('📝 테스트 파일 생성 완료');

    console.log('\n📤 유효성 검사 없이 업로드 시도...');
    const result = await uploadToDatabase({
      filePath: testFilePath,
      databaseId: DATABASE_ID,
      options: {
        validateProperties: false,  // 🔑 유효성 검사 비활성화
        dryRun: false
      }
    });

    console.log('\n📊 결과:');
    if (result.success) {
      console.log('🎉 업로드 성공!');
      console.log(`📄 페이지 ID: ${result.result.pageId}`);
      console.log(`🏷️  제목: ${result.result.title}`);
      if (result.result.url) {
        console.log(`🔗 노션 링크: ${result.result.url}`);
        console.log('👆 위 링크를 클릭해서 노션에서 확인하세요!');
      }
      console.log(`📊 업로드된 속성: ${result.result.uploadedProperties.join(', ')}`);
      console.log(`⏱️  소요 시간: ${result.result.duration}ms`);
    } else {
      console.log('❌ 여전히 실패');
      console.log('오류:', result.error);
    }

    // 파일 정리
    if (fs.existsSync(testFilePath)) {
      fs.unlinkSync(testFilePath);
      console.log('\n🧹 테스트 파일 정리 완료');
    }

  } catch (error) {
    console.error('\n💥 오류:', error);
  }
}

testWithoutValidation();