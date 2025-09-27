import fs from "fs";
import { ConversionMapping } from "./dist/index.esm.mjs";

console.log("=== 📤 Notion 업로드 테스트 ===\n");

// 테스트 마크다운 읽기
const testMarkdown = fs.readFileSync("comprehensive-upload-test.md", "utf8");

console.log("📋 마크다운 문서 분석 중...");
const mapping = new ConversionMapping();
const analysis = mapping.analyzeMarkdown(testMarkdown);

console.log(`\n📊 분석 결과:`);
console.log(`- 총 요소: ${analysis.elements.length}개`);
console.log(`- 지원: ${analysis.supportedCount}개`);
console.log(`- 미지원: ${analysis.unsupportedCount}개`);
console.log(
	`- 호환성: ${(analysis.conversionCompatibility * 100).toFixed(1)}%\n`,
);

// 블록 타입별 통계
console.log("🔍 블록 타입별 분석:");
const typeStats = {};
analysis.elements.forEach((el) => {
	typeStats[el.type] = (typeStats[el.type] || 0) + 1;
});

Object.entries(typeStats)
	.sort(([, a], [, b]) => b - a)
	.forEach(([type, count]) => {
		console.log(`  ${type}: ${count}개`);
	});

// Notion 블록으로 변환
console.log("\n🚀 Notion 블록 변환 중...");
const conversionResult = mapping.convertToNotion(analysis.elements);

console.log(`\n📈 변환 결과:`);
console.log(`- 변환 성공: ${conversionResult.success ? "✅" : "❌"}`);
console.log(`- 변환된 블록: ${conversionResult.notionBlocks.length}개`);
console.log(`- 에러: ${conversionResult.errors.length}개`);
console.log(`- 경고: ${conversionResult.warnings.length}개`);

if (conversionResult.success) {
	console.log("\n🎯 생성된 Notion 블록 타입들:");
	const notionBlockStats = {};
	conversionResult.notionBlocks.forEach((block) => {
		notionBlockStats[block.type] = (notionBlockStats[block.type] || 0) + 1;
	});

	Object.entries(notionBlockStats)
		.sort(([, a], [, b]) => b - a)
		.forEach(([type, count]) => {
			console.log(`  ${type}: ${count}개`);
		});

	console.log("\n✅ 변환 완료! Notion MCP로 업로드 준비됨");

	// 변환된 블록들을 JSON 파일로 저장 (디버깅용)
	fs.writeFileSync(
		"converted-notion-blocks.json",
		JSON.stringify(conversionResult.notionBlocks, null, 2),
	);
	console.log("📁 변환된 블록들이 converted-notion-blocks.json에 저장됨");
} else {
	console.log("\n❌ 변환 실패:");
	conversionResult.errors.forEach((error) => {
		console.log(`  - ${error.message}`);
	});
}

if (conversionResult.warnings.length > 0) {
	console.log("\n⚠️ 경고사항:");
	conversionResult.warnings.forEach((warning) => {
		console.log(`  - ${warning.message}`);
	});
}

console.log("\n=== 변환 테스트 완료 ===");
