import { ConversionMapping } from './dist/index.cjs';

// 코드 블록 element 직접 테스트
const codeElement = {
  type: 'code',
  content: 'function test() {\n  console.log("Hello World");\n}',
  language: 'typescript'
};

console.log('=== 코드 Element 테스트 ===');
console.log('Element:', codeElement);
console.log('Content length:', codeElement.content.length);

const mapping = new ConversionMapping();

// 규칙들을 직접 확인해보자
console.log('\n=== 규칙 확인 ===');
const rules = mapping.rules || [];  // private이라 접근 안 될 수 있음

// ConversionMapping 내부의 convertToNotion을 통해 디버깅
const result = mapping.convertToNotion([codeElement]);

console.log('\n=== 변환 결과 ===');
console.log('Success:', result.success);
console.log('Blocks:', result.notionBlocks.length);
if (result.notionBlocks.length > 0) {
  console.log('Block type:', result.notionBlocks[0].type);
  console.log('Full block:', JSON.stringify(result.notionBlocks[0], null, 2));
}
console.log('Errors:', result.errors);
console.log('Warnings:', result.warnings);