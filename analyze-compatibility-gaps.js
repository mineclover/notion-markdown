import { ConversionMapping } from './dist/index.esm.mjs';
import fs from 'fs';

console.log('=== 🔍 호환성 격차 상세 분석 ===\n');

// 테스트 문서들 분석
const documents = [
  { name: 'comprehensive-upload-test.md', file: 'comprehensive-upload-test.md' },
  { name: 'advanced-notion-content.md', file: 'advanced-notion-content.md' }
];

const mapping = new ConversionMapping();

console.log('📋 문서별 호환성 분석:\n');

documents.forEach(doc => {
  console.log(`📄 ${doc.name}:`);

  const content = fs.readFileSync(doc.file, 'utf8');
  const analysis = mapping.analyzeMarkdown(content);

  console.log(`  - 총 요소: ${analysis.elements.length}개`);
  console.log(`  - 지원: ${analysis.supportedCount}개`);
  console.log(`  - 미지원: ${analysis.unsupportedCount}개`);
  console.log(`  - 호환성: ${(analysis.conversionCompatibility * 100).toFixed(1)}%\n`);

  // 미지원 요소들 상세 분석
  if (analysis.unsupportedCount > 0) {
    console.log('  ❌ 미지원 요소들:');

    analysis.elements.forEach((element, index) => {
      const isSupported = mapping.isSupported ? mapping.isSupported.call(mapping, element) : false;

      if (!isSupported) {
        const preview = element.content.length > 60
          ? element.content.substring(0, 60) + '...'
          : element.content;

        console.log(`    ${index + 1}. [${element.type}] "${preview}"`);

        // 추가 정보
        const details = [];
        if (element.level) details.push(`레벨=${element.level}`);
        if (element.url) details.push(`URL=${element.url}`);
        if (element.language) details.push(`언어=${element.language}`);
        if (element.checked !== undefined) details.push(`체크=${element.checked}`);
        if (element.tableHeaders) details.push(`테이블헤더=${element.tableHeaders.length}개`);
        if (element.children) details.push(`자식=${element.children.length}개`);

        if (details.length > 0) {
          console.log(`       ${details.join(', ')}`);
        }

        // 라인 번호 정보
        if (element.metadata?.lineNumber) {
          console.log(`       라인: ${element.metadata.lineNumber}`);
        }
      }
    });

    console.log();
  }
});

// 미지원 요소 패턴 분석
console.log('🔍 미지원 요소 패턴 분석:\n');

const allContent = documents.map(doc => fs.readFileSync(doc.file, 'utf8')).join('\n---\n');
const combinedAnalysis = mapping.analyzeMarkdown(allContent);

// 타입별 지원 현황
const typeSupport = {};
combinedAnalysis.elements.forEach(element => {
  if (!typeSupport[element.type]) {
    typeSupport[element.type] = { total: 0, supported: 0, unsupported: 0 };
  }

  typeSupport[element.type].total++;

  const isSupported = mapping.isSupported ? mapping.isSupported.call(mapping, element) : false;
  if (isSupported) {
    typeSupport[element.type].supported++;
  } else {
    typeSupport[element.type].unsupported++;
  }
});

console.log('📊 블록 타입별 지원 현황:');
Object.entries(typeSupport)
  .sort(([,a], [,b]) => b.total - a.total)
  .forEach(([type, stats]) => {
    const supportRate = ((stats.supported / stats.total) * 100).toFixed(1);
    const status = stats.unsupported === 0 ? '✅' : stats.supported === 0 ? '❌' : '🟡';

    console.log(`  ${status} ${type}: ${stats.supported}/${stats.total} (${supportRate}%)`);
    if (stats.unsupported > 0) {
      console.log(`      미지원: ${stats.unsupported}개`);
    }
  });

// 가능한 해결책 분석
console.log('\n🛠️ 미지원 요소 해결 방안:\n');

const analysisResults = documents.map(doc => {
  const content = fs.readFileSync(doc.file, 'utf8');
  return mapping.analyzeMarkdown(content);
});

const allUnsupported = [];
analysisResults.forEach(analysis => {
  analysis.elements.forEach(element => {
    const isSupported = mapping.isSupported ? mapping.isSupported.call(mapping, element) : false;
    if (!isSupported) {
      allUnsupported.push(element);
    }
  });
});

// 미지원 요소들을 타입별로 그룹화
const unsupportedByType = {};
allUnsupported.forEach(element => {
  if (!unsupportedByType[element.type]) {
    unsupportedByType[element.type] = [];
  }
  unsupportedByType[element.type].push(element);
});

Object.entries(unsupportedByType).forEach(([type, elements]) => {
  console.log(`🔧 ${type} (${elements.length}개):`);

  // 각 타입별 특성 분석
  switch (type) {
    case 'paragraph':
      console.log('  - 원인: 특수한 형식이나 복잡한 인라인 요소 포함');
      console.log('  - 해결: 인라인 형식 파싱 로직 강화');
      console.log('  - 우선순위: 중간 (일반 텍스트는 대부분 지원됨)');
      break;
    case 'list_item':
      console.log('  - 원인: 복잡한 중첩 구조나 특수 형식');
      console.log('  - 해결: 중첩 레벨 처리 로직 개선');
      console.log('  - 우선순위: 높음 (리스트는 자주 사용됨)');
      break;
    case 'quote':
      console.log('  - 원인: 복합 인용문이나 특수 형식');
      console.log('  - 해결: 다중 라인 인용문 처리 개선');
      console.log('  - 우선순위: 중간 (기본 인용문은 지원됨)');
      break;
    case 'table_row':
      console.log('  - 원인: 파싱된 개별 행이 테이블로 통합되지 않음');
      console.log('  - 해결: 테이블 행 그룹화 로직 개선');
      console.log('  - 우선순위: 낮음 (테이블 자체는 지원됨)');
      break;
    default:
      console.log(`  - 원인: ${type} 타입에 대한 규칙 누락 또는 검증 실패`);
      console.log('  - 해결: 해당 타입 전용 규칙 추가/수정 필요');
      console.log('  - 우선순위: 사용 빈도에 따라 결정');
  }
  console.log();
});

console.log('=== 분석 완료 ===');