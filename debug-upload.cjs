#!/usr/bin/env node

/**
 * 업로드 디버깅 스크립트
 */

const { uploadToDatabase, getDatabaseSchema } = require('./dist/index.cjs');
require('dotenv').config();

const NOTION_API_KEY = process.env.NOTION_API_KEY;
const DATABASE_ID = 'f4e858295fc048fea6b49dfd83a1cdcd';

const testMarkdown = `---
title: "실제 업로드 테스트"
status: "완료"
priority: "높음"
tags: ["테스트", "업로드"]
created_date: "2025-01-15"
completed: true
author: "Claude"
---

# 🚀 실제 업로드 테스트

이 문서는 권한 설정 후 실제 데이터베이스에 업로드되는 테스트 문서입니다.

## ✅ 테스트 내용
- 스키마 조회: 성공
- 속성 매핑: 자동 처리
- 실제 업로드: 진행중

### 데이터베이스 속성
1. **Name**: 문서 제목
2. **Status**: 완료 상태
3. **Priority**: 우선순위
4. **Tags**: 태그 배열
5. **Created Date**: 생성일
6. **Completed**: 완료 여부
7. **Author**: 작성자

> 이 업로드가 성공하면 노션에서 확인하실 수 있습니다!
`;

async function debugUpload() {
  console.log('🔍 상세 디버깅 업로드 테스트\n');

  try {
    // 1. 스키마 재확인
    console.log('1️⃣ 데이터베이스 스키마 재확인...');
    const schema = await getDatabaseSchema(DATABASE_ID, NOTION_API_KEY);
    console.log('스키마 조회 결과:', JSON.stringify(schema, null, 2));

    if (!schema.success) {
      console.log('❌ 스키마 조회 실패');
      return;
    }

    // 2. 테스트 파일 생성
    const fs = require('fs');
    const testFilePath = './debug-upload-test.md';
    fs.writeFileSync(testFilePath, testMarkdown);
    console.log('\n2️⃣ 테스트 파일 생성 완료');

    // 3. 상세 업로드 시도
    console.log('\n3️⃣ 상세 로깅과 함께 업로드 시도...');

    const uploadRequest = {
      filePath: testFilePath,
      databaseId: DATABASE_ID,
      options: {
        validateProperties: true,
        dryRun: false
      }
    };

    console.log('업로드 요청:', JSON.stringify(uploadRequest, null, 2));

    const result = await uploadToDatabase(uploadRequest);

    console.log('\n📊 업로드 결과 상세:');
    console.log(JSON.stringify(result, null, 2));

    if (result.success) {
      console.log('\n🎉 업로드 성공!');
      console.log(`📄 페이지 ID: ${result.result.pageId}`);
      console.log(`🏷️  제목: ${result.result.title}`);
      if (result.result.url) {
        console.log(`🔗 노션 링크: ${result.result.url}`);
        console.log('👆 위 링크를 클릭해서 노션에서 확인하세요!');
      }
    } else {
      console.log('\n❌ 업로드 실패');
      console.log('오류 상세:', result.error);
    }

    // 4. 파일 정리
    if (fs.existsSync(testFilePath)) {
      fs.unlinkSync(testFilePath);
      console.log('\n🧹 테스트 파일 정리 완료');
    }

  } catch (error) {
    console.error('\n💥 디버깅 중 오류:', error);
    console.error('스택:', error.stack);
  }
}

debugUpload();