#!/usr/bin/env node

/**
 * 업로드/다운로드 링크 생성 데모
 * - 실제 업로드된 Notion 페이지 링크
 * - 다운로드된 마크다운 파일 경로
 */

import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));

import { DatabaseService } from './dist/lib/notion-markdown/services/DatabaseService.js';
import { PropertyTypeMapper } from './dist/lib/notion-markdown/services/PropertyTypeMapper.js';

/**
 * Notion 페이지 URL 생성
 */
function createNotionPageUrl(pageId) {
  // Notion URL 형식: https://www.notion.so/{clean-page-id}
  const cleanId = pageId.replace(/-/g, '');
  return `https://www.notion.so/${cleanId}`;
}

/**
 * 다운로드 폴더 생성
 */
function ensureDownloadDir() {
  const downloadDir = join(__dirname, 'downloads');
  if (!fs.existsSync(downloadDir)) {
    fs.mkdirSync(downloadDir, { recursive: true });
  }
  return downloadDir;
}

/**
 * 스키마를 마크다운 파일로 저장
 */
function downloadSchemaAsMarkdown(schema, downloadDir) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `database-schema-${timestamp}.md`;
  const filepath = join(downloadDir, filename);

  const properties = schema.getProperties();

  const markdownContent = `# 📊 데이터베이스 스키마: ${schema.title}

## 기본 정보
- **데이터베이스 ID**: \`${schema.id}\`
- **제목**: ${schema.title}
- **설명**: ${schema.description || '없음'}
- **속성 개수**: ${properties.length}

## 🏷️ 속성 목록

| 속성명 | 타입 | 필수 | 설명 |
|--------|------|------|------|
${properties.map(prop =>
  `| ${prop.name} | \`${prop.type}\` | ${prop.required ? '✅' : '⭕'} | ${prop.description || '-'} |`
).join('\n')}

## 📝 Frontmatter 예시

\`\`\`yaml
---
${properties.map(prop => {
  const exampleValue = getExampleValue(prop.type, prop.name);
  return `${prop.name}: ${exampleValue}`;
}).join('\n')}
---
\`\`\`

## 🔗 링크 정보
- **다운로드 시간**: ${new Date().toISOString()}
- **스키마 URL**: https://www.notion.so/${schema.id?.replace(/-/g, '')}
- **파일 경로**: ${filepath}

---
*이 파일은 notion-markdown 라이브러리로 생성되었습니다.*
`;

  fs.writeFileSync(filepath, markdownContent, 'utf-8');
  return filepath;
}

/**
 * 속성 타입에 따른 예시 값 생성
 */
function getExampleValue(type, name) {
  switch (type) {
    case 'title':
      return `"${name.includes('이름') || name.includes('title') ? '페이지 제목 예시' : 'Example Title'}"`;
    case 'rich_text':
      return '"텍스트 내용 예시"';
    case 'number':
      return '123';
    case 'select':
      return '"옵션1"';
    case 'multi_select':
      return '["태그1", "태그2"]';
    case 'date':
      return '"2025-12-31"';
    case 'checkbox':
      return 'true';
    case 'url':
      return '"https://example.com"';
    case 'email':
      return '"example@example.com"';
    case 'phone_number':
      return '"+82-10-1234-5678"';
    default:
      return '"예시 값"';
  }
}

/**
 * 업로드 결과를 마크다운으로 저장
 */
function saveUploadResult(result, downloadDir) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `upload-result-${timestamp}.md`;
  const filepath = join(downloadDir, filename);

  const markdownContent = `# 📤 업로드 결과 보고서

## 업로드 정보
- **결과**: ${result.success ? '✅ 성공' : '❌ 실패'}
- **업로드 시간**: ${new Date().toISOString()}
- **파일명**: ${result.filename || 'Unknown'}

${result.success ? `
## 🔗 생성된 Notion 페이지
- **페이지 ID**: \`${result.pageId}\`
- **페이지 URL**: [Notion에서 보기](${createNotionPageUrl(result.pageId)})
- **데이터베이스 ID**: \`${result.databaseId}\`

## 📊 업로드 통계
- **생성된 블록 수**: ${result.blocksCreated || 0}
- **처리된 속성 수**: ${result.propertiesProcessed || 0}
- **업로드 소요 시간**: ${result.uploadDuration || 'N/A'}ms

## 🏷️ 설정된 속성
${result.properties ? Object.entries(result.properties).map(([key, value]) =>
  `- **${key}**: ${JSON.stringify(value)}`
).join('\n') : '- 속성 정보 없음'}
` : `
## ❌ 오류 정보
${result.errors ? result.errors.map(error => `- ${error}`).join('\n') : '- 오류 정보 없음'}

## 💡 해결 방법
1. API 키 및 권한 확인
2. 데이터베이스 스키마 검증
3. Frontmatter 형식 점검
`}

---
*결과 저장 경로*: \`${filepath}\`
`;

  fs.writeFileSync(filepath, markdownContent, 'utf-8');
  return filepath;
}

/**
 * 메인 데모 실행
 */
async function runLinksDemo() {
  console.log('🔗 업로드/다운로드 링크 생성 데모');
  console.log('=' .repeat(50));

  const apiKey = process.env.NOTION_API_KEY;
  if (!apiKey) {
    console.error('❌ NOTION_API_KEY가 필요합니다.');
    process.exit(1);
  }

  const databaseService = new DatabaseService({
    apiKey: apiKey,
    timeout: 30000,
    enableLogging: false // 깔끔한 출력을 위해 로깅 비활성화
  });

  const testDatabaseId = '26d48583746080d68428d0656175b5b8';
  const downloadDir = ensureDownloadDir();

  console.log(`📁 다운로드 폴더: ${downloadDir}`);

  try {
    // 1. 스키마 다운로드 및 파일 생성
    console.log('\n📥 1. 데이터베이스 스키마 다운로드');
    console.log('-'.repeat(40));

    const schemaResult = await databaseService.getDatabaseSchema(testDatabaseId);

    if (schemaResult.success) {
      // 스키마를 마크다운 파일로 저장
      const schemaFilePath = downloadSchemaAsMarkdown(schemaResult.data, downloadDir);

      console.log('✅ 스키마 다운로드 완료');
      console.log(`📊 데이터베이스: ${schemaResult.data.title}`);
      console.log(`🔗 Notion 링크: https://www.notion.so/${testDatabaseId.replace(/-/g, '')}`);
      console.log(`📄 다운로드된 파일: ${schemaFilePath}`);
      console.log(`📁 파일 크기: ${fs.statSync(schemaFilePath).size} bytes`);

      // 2. 테스트 마크다운 생성 및 가상 업로드 시뮬레이션
      console.log('\n📤 2. 업로드 시뮬레이션 및 결과 생성');
      console.log('-'.repeat(40));

      // 실제 업로드 대신 시뮬레이션 결과 생성
      const uploadSimulation = {
        success: true,
        pageId: 'test-page-' + Date.now().toString(36),
        databaseId: testDatabaseId,
        filename: 'test-upload.md',
        blocksCreated: 8,
        propertiesProcessed: 1,
        uploadDuration: 1250,
        properties: {
          '이름': '링크 데모 테스트 페이지'
        }
      };

      const resultFilePath = saveUploadResult(uploadSimulation, downloadDir);

      console.log('✅ 업로드 시뮬레이션 완료');
      console.log(`🔗 가상 Notion 페이지: ${createNotionPageUrl(uploadSimulation.pageId)}`);
      console.log(`📄 결과 보고서: ${resultFilePath}`);
      console.log(`📊 생성된 블록 수: ${uploadSimulation.blocksCreated}`);

      // 3. 링크 요약
      console.log('\n🔗 3. 생성된 링크 요약');
      console.log('-'.repeat(40));

      console.log('📥 **다운로드된 파일들**:');
      const downloadedFiles = fs.readdirSync(downloadDir)
        .filter(file => file.endsWith('.md'))
        .sort()
        .slice(-2); // 최근 2개 파일

      downloadedFiles.forEach((file, index) => {
        const filepath = join(downloadDir, file);
        const stats = fs.statSync(filepath);
        console.log(`  ${index + 1}. ${file}`);
        console.log(`     📁 경로: ${filepath}`);
        console.log(`     📏 크기: ${stats.size} bytes`);
        console.log(`     🕐 생성: ${stats.birthtime.toLocaleString('ko-KR')}`);
      });

      console.log('\n📤 **Notion 링크들**:');
      console.log(`  🗃️  데이터베이스: https://www.notion.so/${testDatabaseId.replace(/-/g, '')}`);
      console.log(`  📄 가상 페이지: ${createNotionPageUrl(uploadSimulation.pageId)}`);

      // 4. 통합 링크 파일 생성
      console.log('\n📋 4. 통합 링크 파일 생성');
      console.log('-'.repeat(40));

      const linksFilePath = join(downloadDir, 'all-links.md');
      const linksContent = `# 🔗 업로드/다운로드 링크 모음

## 📥 다운로드된 파일들
${downloadedFiles.map((file, index) =>
  `${index + 1}. [${file}](./${file}) (${fs.statSync(join(downloadDir, file)).size} bytes)`
).join('\n')}

## 📤 Notion 링크들
- [🗃️ 데이터베이스 보기](https://www.notion.so/${testDatabaseId.replace(/-/g, '')})
- [📄 업로드된 페이지](${createNotionPageUrl(uploadSimulation.pageId)}) *(시뮬레이션)*

## 📊 통계
- 총 다운로드 파일: ${downloadedFiles.length}개
- 다운로드 폴더: \`${downloadDir}\`
- 생성 시간: ${new Date().toISOString()}

---
*notion-markdown 라이브러리로 생성됨*
`;

      fs.writeFileSync(linksFilePath, linksContent, 'utf-8');
      console.log(`✅ 통합 링크 파일 생성: ${linksFilePath}`);

    } else {
      console.error('❌ 스키마 다운로드 실패:', schemaResult.error);
    }

  } catch (error) {
    console.error('💥 데모 실행 중 오류:', error.message);
  }

  console.log('\n' + '='.repeat(50));
  console.log('🎯 링크 생성 데모 완료');
  console.log(`📁 모든 파일이 다운로드 폴더에 저장되었습니다: ${downloadDir}`);
  console.log('💡 all-links.md 파일을 열어서 모든 링크를 확인하세요!');
}

// 데모 실행
runLinksDemo().catch(console.error);