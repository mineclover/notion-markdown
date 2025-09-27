import fs from "fs";
import { ConversionMapping } from "./dist/index.esm.mjs";

const advancedContent = fs.readFileSync("advanced-notion-content.md", "utf8");

console.log("=== 상세 파싱 디버깅 ===\n");

const mapping = new ConversionMapping();
const analysis = mapping.analyzeMarkdown(advancedContent);

console.log("📋 모든 파싱된 요소들:");
analysis.elements.forEach((el, i) => {
	const preview =
		el.content.length > 60 ? el.content.substring(0, 60) + "..." : el.content;
	const extra = [];
	if (el.level) extra.push(`level=${el.level}`);
	if (el.url) extra.push(`url=${el.url.substring(0, 30)}...`);
	if (el.icon) extra.push(`icon=${el.icon}`);
	if (el.checked !== undefined) extra.push(`checked=${el.checked}`);
	if (el.tableHeaders) extra.push(`headers=${el.tableHeaders.length}`);
	if (el.children) extra.push(`children=${el.children.length}`);

	console.log(
		`${(i + 1).toString().padStart(2)}. [${el.type}] ${preview} ${extra.length ? "(" + extra.join(", ") + ")" : ""}`,
	);
});

console.log("\n🔍 타입별 통계:");
const typeStats = {};
analysis.elements.forEach((el) => {
	typeStats[el.type] = (typeStats[el.type] || 0) + 1;
});
Object.entries(typeStats)
	.sort(([, a], [, b]) => b - a)
	.forEach(([type, count]) => {
		console.log(`  ${type}: ${count}개`);
	});

console.log("\n⚡ 지원되지 않는 요소들:");
const supported = mapping.isSupported;
analysis.elements.forEach((el, i) => {
	if (!supported.call(mapping, el)) {
		console.log(`  ${i + 1}. [${el.type}] ${el.content.substring(0, 40)}...`);
	}
});
