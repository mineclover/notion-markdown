import { MarkdownParserService, BlockConverterService } from './dist/index.cjs';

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

console.log('\n=== 파싱 결과 ===');
console.log('Success:', parseResult.success);
console.log('Elements:', parseResult.elements.length);
parseResult.elements.forEach((element, i) => {
  console.log(`${i}: ${element.type} - "${element.content?.slice(0, 50)}"${element.content?.length > 50 ? '...' : ''}`);
  if (element.type === 'code') {
    console.log(`   Language: ${element.language}`);
    console.log(`   Full content: "${element.content}"`);
  }
});

if (parseResult.errors.length > 0) {
  console.log('Errors:', parseResult.errors);
}

// 변환기 테스트
const converter = new BlockConverterService();
const conversionResult = converter.convertToNotionBlocks(parseResult.elements);

console.log('\n=== 변환 결과 ===');
console.log('Success:', conversionResult.success);
console.log('Blocks created:', conversionResult.notionBlocks.length);
conversionResult.notionBlocks.forEach((block, i) => {
  console.log(`${i}: ${block.type}`);
  if (block.type === 'code') {
    console.log('   Code block content:', block.code);
  }
});

if (conversionResult.errors.length > 0) {
  console.log('Errors:', conversionResult.errors);
}