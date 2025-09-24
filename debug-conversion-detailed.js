import { MarkdownParserService, BlockConverterService, ConversionMapping } from './dist/index.cjs';

const testMarkdown = `# 코드 테스트

간단한 코드 블록 테스트입니다.

\`\`\`typescript
function test() {
  console.log("Hello World");
}
\`\`\`

끝.`;

console.log('=== 원본 마크다운 ===');
console.log(testMarkdown);

// 파서 테스트
const parser = new MarkdownParserService();
const parseResult = parser.parseContent(testMarkdown);

console.log('\n=== 파싱 결과 상세 ===');
parseResult.elements.forEach((element, i) => {
  console.log(`\nElement ${i}:`);
  console.log(`  Type: ${element.type}`);
  console.log(`  Content: "${element.content}"`);
  console.log(`  Language: ${element.language || 'N/A'}`);
  console.log(`  Level: ${element.level || 'N/A'}`);
});

// 변환 매핑 직접 테스트
console.log('\n=== 변환 매핑 테스트 ===');
const mapping = new ConversionMapping();

// 각 element가 어떤 규칙과 매칭되는지 확인
parseResult.elements.forEach((element, i) => {
  console.log(`\nElement ${i} (${element.type}):`);

  // 지원되는 타입들 확인
  const supportedTypes = mapping.getSupportedTypes();
  console.log(`  Supported types: ${supportedTypes.join(', ')}`);
  console.log(`  Element type matches: ${supportedTypes.includes(element.type)}`);

  // 변환 시도
  const conversionResult = mapping.convertToNotion([element]);
  console.log(`  Conversion result: ${conversionResult.success}`);
  console.log(`  Blocks created: ${conversionResult.notionBlocks.length}`);
  if (conversionResult.notionBlocks.length > 0) {
    console.log(`  Block type: ${conversionResult.notionBlocks[0].type}`);
  }
  if (conversionResult.errors.length > 0) {
    console.log(`  Errors: ${conversionResult.errors.map(e => e.message)}`);
  }
});