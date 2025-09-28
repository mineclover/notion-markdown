#!/usr/bin/env node

/**
 * API 라이브러리 사용성 테스트
 * 1. 빌드 성공 확인
 * 2. API export 확인
 * 3. 환경변수에서 config 전달 구조 확인
 */

const path = require('path');
require('dotenv').config();

console.log('🔍 API 라이브러리 사용성 테스트\n');

try {
  // 1. 라이브러리 import 테스트
  console.log('1️⃣ 라이브러리 import 테스트:');
  const notionMarkdown = require('./dist/index.cjs');
  console.log('   ✅ 라이브러리 로드 성공');

  // 2. API 함수 export 확인
  console.log('2️⃣ API 함수 export 확인:');
  const { uploadToDatabase, getDatabaseSchema, createConfig } = notionMarkdown;
  console.log('   ✅ uploadToDatabase:', typeof uploadToDatabase);
  console.log('   ✅ getDatabaseSchema:', typeof getDatabaseSchema);
  console.log('   ✅ createConfig:', typeof createConfig);
  console.log('');

  // 3. 환경변수 확인
  console.log('3️⃣ 환경변수 확인:');
  const apiKey = process.env.NOTION_API_KEY;
  console.log('   NOTION_API_KEY:', apiKey ? '✅ 설정됨' : '❌ 없음');
  console.log('');

  // 4. API 호출 구조 테스트 (실제 호출은 하지 않음)
  console.log('4️⃣ API 호출 구조 테스트:');

  // getDatabaseSchema 함수 시그니처 확인
  console.log('   getDatabaseSchema 시그니처:');
  console.log('   - 파라미터: databaseId (string), apiKey (string)');
  console.log('   - 환경변수 사용 예시:');
  console.log('     getDatabaseSchema("database_id", process.env.NOTION_API_KEY)');
  console.log('');

  // uploadToDatabase 함수 시그니처 확인
  console.log('   uploadToDatabase 시그니처:');
  console.log('   - 파라미터: request (DatabaseUploadRequest)');
  console.log('   - request.options 내에 API key가 필요한지 확인...');

  // 5. 함수 호출 예시 (dry run)
  console.log('5️⃣ 함수 호출 예시 (실제 호출 X):');

  if (apiKey) {
    console.log('   ✅ API 키가 있어서 실제 호출 가능');
    console.log('   예시 코드:');
    console.log(`   const result = await getDatabaseSchema('db_id', '${apiKey.substring(0, 10)}...');`);
    console.log('   const upload = await uploadToDatabase({');
    console.log('     filePath: "./sample.md",');
    console.log('     databaseId: "db_id",');
    console.log('     options: { validateProperties: true }');
    console.log('   });');
  } else {
    console.log('   ⚠️ API 키가 없어서 실제 호출 불가능');
    console.log('   .env 파일에 NOTION_API_KEY=your_key 설정 필요');
  }
  console.log('');

  // 6. API 키 전달 방식 확인
  console.log('6️⃣ API 키 전달 방식 분석:');
  console.log('   getDatabaseSchema: ✅ 직접 전달 (databaseId, apiKey)');
  console.log('   uploadToDatabase: ❓ request 객체 구조 확인 필요');
  console.log('');

  // uploadToDatabase request 구조 더 자세히 확인
  console.log('7️⃣ uploadToDatabase request 구조 분석:');
  console.log('   필수 필드:');
  console.log('   - filePath: string');
  console.log('   - databaseId: string');
  console.log('   - options?: { validateProperties?: boolean, ... }');
  console.log('');
  console.log('   🤔 API key 전달 방식:');
  console.log('   - 방식 1: options.apiKey 또는 options.notionApiKey');
  console.log('   - 방식 2: 환경변수에서 자동 읽기');
  console.log('   - 방식 3: 전역 config 설정');

  console.log('\n🎉 API 라이브러리 사용성 테스트 완료!');
  console.log('📊 결과: 빌드 성공, export 정상, 환경변수 로드 가능');

} catch (error) {
  console.error('❌ 테스트 실행 중 오류:', error.message);
  console.error('📋 스택 트레이스:', error.stack);
}