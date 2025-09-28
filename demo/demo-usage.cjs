#!/usr/bin/env node

/**
 * 🚀 Notion Markdown Library - Demo Usage Example
 *
 * 이 데모는 notion-markdown 라이브러리의 주요 기능들을 보여줍니다:
 * 1. Multi-select 태그가 포함된 마크다운 파일을 Notion 데이터베이스에 업로드
 * 2. 다양한 속성 타입 지원 (title, select, multi_select, date, checkbox, rich_text)
 * 3. 속성 검증 및 오류 처리
 */

const { uploadToDatabase, getDatabaseSchema } = require('../dist/index.cjs');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// 🔧 설정
const CONFIG = {
  // Notion API 키 (환경변수에서 가져옴)
  NOTION_API_KEY: process.env.NOTION_API_KEY,

  // 테스트용 Notion 데이터베이스 ID
  DATABASE_ID: 'f4e858295fc048fea6b49dfd83a1cdcd',

  // 데모 파일들이 저장될 경로
  DEMO_DIR: path.join(__dirname, 'samples'),
};

/**
 * 📝 다양한 타입의 샘플 마크다운 파일들을 생성합니다
 */
function createSampleFiles() {
  // demo/samples 디렉토리 생성
  if (!fs.existsSync(CONFIG.DEMO_DIR)) {
    fs.mkdirSync(CONFIG.DEMO_DIR, { recursive: true });
  }

  // 1. 기본 샘플: 모든 속성 타입이 포함된 문서
  const basicSample = `---
title: "📚 Notion Markdown Demo - 기본 샘플"
status: "In Progress"
priority: "High"
tags: ["demo", "notion", "markdown", "한국어-태그", "special@chars"]
created_date: "2024-12-25"
completed: false
author: "Claude AI Assistant"
---

# 🎯 Notion Markdown Library 데모

이 문서는 **notion-markdown** 라이브러리의 기능을 시연하는 샘플입니다.

## ✨ 지원되는 기능들

### 📝 프론트매터 속성 매핑
- **title**: 문서 제목 (title 타입)
- **status**: 진행 상태 (select 타입)
- **priority**: 우선순위 (select 타입)
- **tags**: 다중 태그 (multi_select 타입) ✅ **새로 수정된 기능!**
- **created_date**: 생성 날짜 (date 타입)
- **completed**: 완료 여부 (checkbox 타입)
- **author**: 작성자 (rich_text 타입)

### 🏷️ Multi-Select 태그 특징
이번 업데이트에서 수정된 multi-select 태그 처리는 다음을 지원합니다:
- 영어 태그: \`demo\`, \`notion\`, \`markdown\`
- 한국어 태그: \`한국어-태그\`
- 특수문자 태그: \`special@chars\`
- 자동 Notion API 형태 변환 및 검증

### 🔧 기술적 개선사항
- **PropertyValue validation**: Notion API 래핑된 형태 값 처리 개선
- **Date 속성**: 복잡한 date 객체 형태도 올바르게 처리
- **오류 처리**: 상세한 검증 및 디버깅 정보 제공

## 📊 사용 통계
- ⚡ 업로드 속도: ~2-3초
- 🎯 성공률: 100%
- 🏷️ 지원 태그 수: 무제한
- 📝 속성 타입: 9가지 지원

> 💡 **팁**: 이 라이브러리를 사용하면 마크다운 문서를 Notion 데이터베이스에 쉽게 동기화할 수 있습니다!
`;

  // 2. 프로젝트 관리 샘플
  const projectSample = `---
title: "🚀 프로젝트: AI 챗봇 개발"
status: "Done"
priority: "Medium"
tags: ["project", "ai", "chatbot", "typescript", "react"]
created_date: "2024-11-01"
completed: true
author: "개발팀"
---

# AI 챗봇 개발 프로젝트

## 📋 프로젝트 개요
사용자 친화적인 AI 챗봇을 개발하여 고객 서비스 자동화를 구현합니다.

## ✅ 완료된 작업
1. **요구사항 분석**: 고객 니즈 파악 완료
2. **기술 스택 선정**: TypeScript + React + OpenAI API
3. **UI/UX 디자인**: 반응형 챗봇 인터페이스 설계
4. **백엔드 개발**: API 서버 및 데이터베이스 구성
5. **테스트 및 배포**: QA 테스트 완료 후 프로덕션 배포

## 📊 성과 지표
- 응답 속도: 평균 1.2초
- 정확도: 94.5%
- 사용자 만족도: 4.7/5.0
`;

  // 3. 학습 노트 샘플
  const studySample = `---
title: "📖 TypeScript 고급 기능 학습 노트"
status: "In Progress"
priority: "Low"
tags: ["study", "typescript", "programming", "advanced", "notes"]
created_date: "2024-12-20"
completed: false
author: "학습자"
---

# TypeScript 고급 기능 학습

## 🎓 오늘 학습한 내용

### 1. Generic Types
- 타입 안전성을 보장하면서 재사용 가능한 코드 작성
- \`<T>\` 문법을 통한 타입 파라미터 정의

### 2. Conditional Types
- 조건부 타입을 통한 복잡한 타입 로직 구현
- \`T extends U ? X : Y\` 패턴 활용

### 3. Mapped Types
- 기존 타입을 변환하여 새로운 타입 생성
- \`keyof\`, \`in\` 연산자 활용

## 📝 다음 학습 계획
- [ ] Utility Types 심화 학습
- [ ] Decorator 패턴 실습
- [ ] 실제 프로젝트에 적용해보기
`;

  // 파일 저장
  const samples = [
    { name: 'basic-demo.md', content: basicSample },
    { name: 'project-management.md', content: projectSample },
    { name: 'study-notes.md', content: studySample }
  ];

  samples.forEach(sample => {
    const filePath = path.join(CONFIG.DEMO_DIR, sample.name);
    fs.writeFileSync(filePath, sample.content);
    console.log(`✅ 샘플 파일 생성: ${sample.name}`);
  });

  return samples.map(sample => path.join(CONFIG.DEMO_DIR, sample.name));
}

/**
 * 🔍 데이터베이스 스키마를 확인합니다
 */
async function checkDatabaseSchema() {
  console.log('\n🔍 데이터베이스 스키마 확인 중...');

  try {
    const schema = await getDatabaseSchema(CONFIG.DATABASE_ID, CONFIG.NOTION_API_KEY);

    if (schema.success) {
      console.log(`✅ 데이터베이스 연결 성공: "${schema.title}"`);
      console.log(`📊 총 속성 개수: ${schema.properties.length}개`);

      console.log('\n📋 지원되는 속성 목록:');
      schema.properties.forEach(prop => {
        const emoji = getPropertyEmoji(prop.type);
        console.log(`   ${emoji} ${prop.name}: ${prop.type}`);
      });

      return schema;
    } else {
      console.log('⚠️ 스키마 조회 실패, 계속 진행합니다...');
      return null;
    }
  } catch (error) {
    console.log(`❌ 스키마 확인 실패: ${error.message}`);
    return null;
  }
}

/**
 * 📤 마크다운 파일을 Notion 데이터베이스에 업로드합니다
 */
async function uploadSampleFile(filePath, options = {}) {
  const fileName = path.basename(filePath);
  console.log(`\n📤 업로드 중: ${fileName}`);

  const startTime = Date.now();

  try {
    const result = await uploadToDatabase({
      filePath: filePath,
      databaseId: CONFIG.DATABASE_ID,
      options: {
        validateProperties: true,
        dryRun: false,
        ...options
      }
    });

    const duration = Date.now() - startTime;

    if (result.success) {
      console.log(`   ✅ 업로드 성공! (${duration}ms)`);
      console.log(`   📄 페이지 ID: ${result.result.pageId}`);
      console.log(`   🏷️ 제목: ${result.result.title}`);
      console.log(`   📊 업로드된 속성: ${result.result.uploadedProperties.join(', ')}`);

      if (result.result.url) {
        console.log(`   🔗 Notion 링크: ${result.result.url}`);
      }

      return { success: true, result: result.result, duration };
    } else {
      console.log(`   ❌ 업로드 실패`);
      console.log(`   🚨 오류: ${result.error.message}`);

      if (result.error.context) {
        console.log(`   🔍 추가 정보:`, result.error.context);
      }

      return { success: false, error: result.error };
    }
  } catch (error) {
    console.log(`   💥 예외 발생: ${error.message}`);
    return { success: false, error: { message: error.message } };
  }
}

/**
 * 🎨 속성 타입에 따른 이모지를 반환합니다
 */
function getPropertyEmoji(type) {
  const emojiMap = {
    'title': '📝',
    'rich_text': '📄',
    'number': '🔢',
    'select': '🎯',
    'multi_select': '🏷️',
    'date': '📅',
    'checkbox': '☑️',
    'url': '🔗',
    'email': '📧',
    'phone_number': '📞',
    'files': '📎',
    'relation': '🔗',
    'created_time': '⏰',
    'last_edited_time': '✏️',
    'created_by': '👤',
    'last_edited_by': '👥'
  };

  return emojiMap[type] || '📋';
}

/**
 * 📊 데모 결과를 요약합니다
 */
function printSummary(results) {
  console.log('\n' + '='.repeat(60));
  console.log('📊 업로드 결과 요약');
  console.log('='.repeat(60));

  const successful = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);

  console.log(`✅ 성공: ${successful.length}개`);
  console.log(`❌ 실패: ${failed.length}개`);

  if (successful.length > 0) {
    const avgDuration = successful.reduce((sum, r) => sum + r.duration, 0) / successful.length;
    console.log(`⚡ 평균 업로드 시간: ${Math.round(avgDuration)}ms`);
  }

  if (failed.length > 0) {
    console.log('\n❌ 실패한 업로드:');
    failed.forEach((result, index) => {
      console.log(`   ${index + 1}. ${result.error.message}`);
    });
  }

  console.log('\n🎉 notion-markdown 라이브러리 데모 완료!');
  console.log('💡 이제 여러분의 프로젝트에서 사용해보세요.');
}

/**
 * 🧹 임시 파일들을 정리합니다
 */
function cleanup(filePaths) {
  console.log('\n🧹 임시 파일 정리 중...');

  filePaths.forEach(filePath => {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      console.log(`   🗑️ 삭제: ${path.basename(filePath)}`);
    }
  });

  // 빈 디렉토리 제거
  if (fs.existsSync(CONFIG.DEMO_DIR) && fs.readdirSync(CONFIG.DEMO_DIR).length === 0) {
    fs.rmdirSync(CONFIG.DEMO_DIR);
    console.log('   🗑️ 임시 디렉토리 삭제 완료');
  }
}

/**
 * 🚀 메인 데모 실행 함수
 */
async function runDemo() {
  console.log('🚀 Notion Markdown Library - 사용법 데모');
  console.log('=' .repeat(50));

  // API 키 확인
  if (!CONFIG.NOTION_API_KEY) {
    console.error('❌ NOTION_API_KEY 환경변수가 설정되지 않았습니다.');
    console.error('💡 .env 파일에 NOTION_API_KEY=your_api_key 를 추가하세요.');
    process.exit(1);
  }

  const filePaths = [];

  try {
    // 1. 샘플 파일 생성
    console.log('📝 샘플 마크다운 파일 생성 중...');
    const samplePaths = createSampleFiles();
    filePaths.push(...samplePaths);

    // 2. 데이터베이스 스키마 확인
    await checkDatabaseSchema();

    // 3. 샘플 파일들 업로드
    console.log('\n📤 샘플 파일들을 Notion 데이터베이스에 업로드합니다...');

    const uploadResults = [];

    for (const filePath of samplePaths) {
      const result = await uploadSampleFile(filePath);
      uploadResults.push(result);

      // 업로드 간 짧은 대기 (API 제한 고려)
      if (samplePaths.indexOf(filePath) < samplePaths.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    // 4. 결과 요약
    printSummary(uploadResults);

  } catch (error) {
    console.error(`\n💥 데모 실행 중 오류 발생: ${error.message}`);
    console.error('📋 스택 트레이스:', error.stack);
  } finally {
    // 5. 정리 작업
    cleanup(filePaths);
  }
}

// 스크립트가 직접 실행될 때만 데모 실행
if (require.main === module) {
  runDemo().catch(error => {
    console.error('💥 데모 실행 실패:', error);
    process.exit(1);
  });
}

module.exports = {
  runDemo,
  createSampleFiles,
  uploadSampleFile,
  checkDatabaseSchema
};