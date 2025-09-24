import { ConversionMapping } from './dist/index.esm.mjs';
import fs from 'fs';

const advancedContent = fs.readFileSync('advanced-notion-content.md', 'utf8');

console.log('=== 규칙 검증 디버깅 ===\n');

const mapping = new ConversionMapping();
const analysis = mapping.analyzeMarkdown(advancedContent);

// Get specific unsupported elements to debug
const unsupportedElements = [
  { type: 'equation', content: 'E = mc^2' },
  { type: 'bookmark', content: 'GitHub 메인', url: 'https://github.com' },
  { type: 'quote', content: '💡 **팁**: 이것은 팁 콜아웃입니다.' },
  { type: 'toggle', content: 'Toggle', children: [] },
  { type: 'table', content: '| 컬럼1 | 컬럼2 | 컬럼3 |', tableHeaders: ['컬럼1', '컬럼2', '컬럼3'] },
  { type: 'divider', content: '' }
];

console.log('🔍 개별 요소 검증:');

unsupportedElements.forEach(element => {
  console.log(`\n📋 [${element.type}] "${element.content.substring(0, 40)}..."`);

  // Find rules for this element type
  const allRules = mapping.rules || [];
  const matchingRules = allRules.filter(rule => rule.markdownType === element.type);

  console.log(`   매칭 규칙 수: ${matchingRules.length}`);

  matchingRules.forEach((rule, i) => {
    console.log(`   규칙 ${i+1}: ${rule.notionType} (우선순위: ${rule.priority})`);

    // Check matcher
    if (rule.matcher) {
      console.log(`     매처 있음: ${typeof rule.matcher}`);
      if (typeof rule.matcher === 'function') {
        try {
          const matchResult = rule.matcher(element.content);
          console.log(`     매처 결과: ${matchResult}`);
        } catch (e) {
          console.log(`     매처 오류: ${e.message}`);
        }
      } else {
        console.log(`     정규식 매처: ${rule.matcher}`);
        try {
          const regexResult = rule.matcher.test(element.content);
          console.log(`     정규식 결과: ${regexResult}`);
        } catch (e) {
          console.log(`     정규식 오류: ${e.message}`);
        }
      }
    } else {
      console.log(`     매처 없음 (타입만 매칭)`);
    }

    // Check validator
    if (rule.validator) {
      try {
        const validatorResult = rule.validator(element);
        console.log(`     검증자 결과: ${validatorResult}`);
      } catch (e) {
        console.log(`     검증자 오류: ${e.message}`);
      }
    } else {
      console.log(`     검증자 없음`);
    }
  });
});