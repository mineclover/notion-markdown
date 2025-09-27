import fs from "fs";
import { ConversionMapping } from "./dist/index.esm.mjs";

const advancedContent = fs.readFileSync("advanced-notion-content.md", "utf8");

console.log("=== 규칙 매칭 디버깅 ===\n");

const mapping = new ConversionMapping();
const analysis = mapping.analyzeMarkdown(advancedContent);

console.log("🔍 각 요소별 규칙 매칭 결과:");
analysis.elements.forEach((el, i) => {
	console.log(`\n${i + 1}. [${el.type}] "${el.content.substring(0, 50)}..."`);

	// Check if element is supported
	const isSupported = mapping.isSupported
		? mapping.isSupported.call(mapping, el)
		: "unknown";
	console.log(`   지원됨: ${isSupported}`);

	// Try to find matching rules manually
	const allRules = mapping.rules || [];
	const matchingRules = allRules.filter(
		(rule) => rule.markdownType === el.type,
	);
	console.log(`   타입 매칭 규칙: ${matchingRules.length}개`);
	if (matchingRules.length > 0) {
		matchingRules.forEach((rule) => {
			console.log(`     - ${rule.notionType} (우선순위: ${rule.priority})`);
		});
	}
});

console.log("\n📋 사용 가능한 모든 규칙들:");
const allRules = mapping.rules || [];
const rulesByType = {};
allRules.forEach((rule) => {
	if (!rulesByType[rule.markdownType]) {
		rulesByType[rule.markdownType] = [];
	}
	rulesByType[rule.markdownType].push(rule.notionType);
});

Object.entries(rulesByType)
	.sort()
	.forEach(([type, notionTypes]) => {
		console.log(`  ${type} → ${notionTypes.join(", ")}`);
	});
