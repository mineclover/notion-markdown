import { ConversionMapping } from './dist/index.esm.mjs';
import fs from 'fs';

console.log('=== 🔍 체크박스 미지원 원인 분석 ===\n');

const content = fs.readFileSync('comprehensive-upload-test.md', 'utf8');
const mapping = new ConversionMapping();
const analysis = mapping.analyzeMarkdown(content);

console.log('📋 체크박스 요소들 상세 분석:\n');

const checkboxElements = analysis.elements.filter(el => el.type === 'checkbox');

console.log(`발견된 체크박스: ${checkboxElements.length}개\n`);

checkboxElements.forEach((element, index) => {
  console.log(`${index + 1}. 체크박스 "${element.content}"`);
  console.log(`   체크됨: ${element.checked}`);
  console.log(`   라인: ${element.metadata?.lineNumber || 'unknown'}`);

  // 지원 여부 확인
  const isSupported = mapping.isSupported ? mapping.isSupported.call(mapping, element) : 'unknown';
  console.log(`   지원됨: ${isSupported}`);

  // 매칭 규칙 찾기
  const mappingRules = mapping.rules || [];
  const matchingRules = mappingRules.filter(rule => rule.markdownType === 'checkbox');

  console.log(`   매칭 규칙: ${matchingRules.length}개`);

  matchingRules.forEach((rule, ruleIndex) => {
    console.log(`     규칙 ${ruleIndex + 1}: ${rule.notionType} (우선순위: ${rule.priority})`);

    // 매처 확인
    if (rule.matcher) {
      console.log(`       매처 타입: ${typeof rule.matcher}`);
      if (typeof rule.matcher === 'object') {
        const regexResult = rule.matcher.test(element.content);
        console.log(`       매처 결과 (content): ${regexResult}`);

        // 원본 마크다운 라인으로도 테스트
        const lines = content.split('\n');
        const lineContent = lines[element.metadata?.lineNumber - 1] || '';
        const regexOnLine = rule.matcher.test(lineContent);
        console.log(`       매처 결과 (라인): ${regexOnLine}`);
        console.log(`       원본 라인: "${lineContent}"`);
      }
    } else {
      console.log(`       매처 없음 (타입만 매칭)`);
    }

    // 검증자 확인
    if (rule.validator) {
      try {
        const validatorResult = rule.validator(element);
        console.log(`       검증자 결과: ${validatorResult}`);
      } catch (e) {
        console.log(`       검증자 오류: ${e.message}`);
      }
    } else {
      console.log(`       검증자 없음`);
    }
  });

  console.log();
});

// 체크박스 규칙 상세 확인
console.log('🔍 체크박스 규칙 상세:\n');

const checkboxRules = mappingRules.filter(rule => rule.markdownType === 'checkbox');
checkboxRules.forEach((rule, index) => {
  console.log(`규칙 ${index + 1}:`);
  console.log(`  타입: ${rule.markdownType} → ${rule.notionType}`);
  console.log(`  우선순위: ${rule.priority}`);
  console.log(`  매처: ${rule.matcher ? rule.matcher.toString() : '없음'}`);
  console.log(`  검증자: ${rule.validator ? '있음' : '없음'}`);

  if (rule.validator) {
    // 샘플 체크박스로 테스트
    const testElement = {
      type: 'checkbox',
      content: '완료된 개발 작업',
      checked: true,
      metadata: { lineNumber: 25 }
    };

    try {
      const result = rule.validator(testElement);
      console.log(`  검증자 테스트: ${result}`);
    } catch (e) {
      console.log(`  검증자 테스트 오류: ${e.message}`);
    }
  }

  console.log();
});

// 옵션 확인
console.log('⚙️ 변환 옵션 확인:');
const options = mapping.options || {};
console.log(`  enableCheckboxes: ${options.enableCheckboxes}`);

console.log('\n=== 분석 완료 ===');