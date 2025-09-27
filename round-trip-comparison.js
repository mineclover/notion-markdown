import fs from "fs";

console.log("=== 🔄 라운드트립 비교 분석 ===\n");

// 원본과 다운로드된 파일 읽기
const originalContent = fs.readFileSync("comprehensive-upload-test.md", "utf8");
const downloadedContent = fs.readFileSync("downloaded-from-notion.md", "utf8");

console.log("📋 파일 크기 비교:");
console.log(`- 원본: ${originalContent.length} 문자`);
console.log(`- 다운로드: ${downloadedContent.length} 문자`);

// 줄 단위로 나누어 비교
const originalLines = originalContent.split("\n");
const downloadedLines = downloadedContent.split("\n");

console.log(`\n📏 줄 수 비교:`);
console.log(`- 원본: ${originalLines.length} 줄`);
console.log(`- 다운로드: ${downloadedLines.length} 줄`);

// 주요 차이점 분석
console.log("\n🔍 주요 변화 사항:\n");

let identicalLines = 0;
let modifiedLines = 0;
let addedLines = 0;
let removedLines = 0;

const maxLines = Math.max(originalLines.length, downloadedLines.length);

for (let i = 0; i < maxLines; i++) {
	const originalLine = originalLines[i] || "";
	const downloadedLine = downloadedLines[i] || "";

	if (originalLine === downloadedLine) {
		identicalLines++;
	} else {
		if (originalLine && downloadedLine) {
			modifiedLines++;
			if (originalLine.trim() !== downloadedLine.trim()) {
				console.log(`📝 줄 ${i + 1} 수정:`);
				console.log(`   원본: "${originalLine}"`);
				console.log(`   변경: "${downloadedLine}"`);
				console.log();
			}
		} else if (originalLine && !downloadedLine) {
			removedLines++;
			console.log(`❌ 줄 ${i + 1} 제거: "${originalLine}"`);
		} else if (!originalLine && downloadedLine) {
			addedLines++;
			console.log(`✅ 줄 ${i + 1} 추가: "${downloadedLine}"`);
		}
	}
}

console.log("\n📊 라운드트립 통계:");
console.log(`- 동일한 줄: ${identicalLines}개`);
console.log(`- 수정된 줄: ${modifiedLines}개`);
console.log(`- 추가된 줄: ${addedLines}개`);
console.log(`- 제거된 줄: ${removedLines}개`);

const similarity = ((identicalLines / maxLines) * 100).toFixed(1);
console.log(`- 유사도: ${similarity}%`);

// 특정 블록 타입별 보존 상태 확인
console.log("\n🔍 블록 타입별 보존 상태:");

const checkBlockType = (name, pattern, original, downloaded) => {
	const originalMatches = (original.match(pattern) || []).length;
	const downloadedMatches = (downloaded.match(pattern) || []).length;
	const preserved = originalMatches === downloadedMatches;

	console.log(
		`  ${name}: ${originalMatches} → ${downloadedMatches} ${preserved ? "✅" : "❌"}`,
	);
	return preserved;
};

let allPreserved = true;

// 각 블록 타입 체크
allPreserved &= checkBlockType(
	"헤딩",
	/^#{1,6}\s/gm,
	originalContent,
	downloadedContent,
);
allPreserved &= checkBlockType(
	"코드 블록",
	/```[\s\S]*?```/g,
	originalContent,
	downloadedContent,
);
allPreserved &= checkBlockType(
	"수식",
	/\$\$[\s\S]*?\$\$/g,
	originalContent,
	downloadedContent,
);
allPreserved &= checkBlockType(
	"체크박스",
	/- \[[x ]\]/g,
	originalContent,
	downloadedContent,
);
allPreserved &= checkBlockType(
	"인용문",
	/^>/gm,
	originalContent,
	downloadedContent,
);
allPreserved &= checkBlockType(
	"번호 리스트",
	/^\d+\./gm,
	originalContent,
	downloadedContent,
);
allPreserved &= checkBlockType(
	"불릿 리스트",
	/^-\s/gm,
	originalContent,
	downloadedContent,
);
allPreserved &= checkBlockType(
	"테이블",
	/\|.*\|/g,
	originalContent,
	downloadedContent,
);
allPreserved &= checkBlockType(
	"콜아웃",
	/<callout/g,
	originalContent,
	downloadedContent,
);

console.log("\n🎯 라운드트립 테스트 결과:");
if (similarity >= 95 && allPreserved) {
	console.log("✅ 성공! 높은 충실도로 라운드트립이 완료되었습니다.");
} else if (similarity >= 80) {
	console.log("🟡 양호! 일부 형식 변화가 있지만 대체로 잘 보존되었습니다.");
} else {
	console.log("❌ 개선 필요! 상당한 내용 손실이 발생했습니다.");
}

console.log(`\n📈 최종 점수: ${similarity}% 유사도`);
console.log("=== 비교 완료 ===");
