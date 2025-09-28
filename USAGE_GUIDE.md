# 🚀 Notion Markdown Library - 사용 가이드

**최신 버전 v0.3.0** - 레거시 API 제거 완료, 안정화된 인터페이스

## 📦 설치

```bash
npm install notion-markdown
# 또는
yarn add notion-markdown
```

## ⚙️ 설정

### 1. Notion API 키 발급
1. [Notion Developers](https://developers.notion.com/) 접속
2. "New integration" 클릭
3. 통합 이름 입력 후 "Submit" 클릭
4. API 키 복사 (secret_으로 시작)

### 2. 환경 변수 설정
```bash
# .env 파일 생성
echo "NOTION_API_KEY=secret_your_api_key_here" > .env
```

### 3. 노션 페이지/데이터베이스에 권한 부여
- 노션에서 페이지 또는 데이터베이스 열기
- 우측 상단 "..." → "연결" → "통합 추가" → 생성한 통합 선택

## 🎯 주요 기능

### 1. 데이터베이스 업로드 (프론트매터 → 속성 매핑)

```javascript
const { uploadToDatabase } = require('notion-markdown');

const result = await uploadToDatabase({
  filePath: './document.md',
  databaseId: 'your-database-id',
  options: {
    validateProperties: true,    // 속성 검증
    dryRun: false,              // 미리보기 모드
    propertyMappings: {         // 사용자 정의 매핑
      'custom_field': 'Database Property Name'
    }
  }
});

if (result.success) {
  console.log('✅ 업로드 성공!');
  console.log(`📄 페이지 ID: ${result.result.pageId}`);
  console.log(`🔗 노션 링크: ${result.result.url}`);
  console.log(`📊 속성: ${result.result.uploadedProperties.join(', ')}`);
} else {
  console.log('❌ 업로드 실패:', result.error?.message);
}
```

### 2. 페이지 동기화 (마크다운 → 노션 블록)

```javascript
const { syncMarkdownToNotion } = require('notion-markdown');

const result = await syncMarkdownToNotion({
  markdownPath: './document.md',
  notionPageId: 'your-page-id',
  notionApiKey: process.env.NOTION_API_KEY,
  overwrite: true,
  validateBeforeSync: true
});

if (result.success) {
  console.log('✅ 동기화 성공!');
  console.log(`📦 블록 생성: ${result.blocksCreated}개`);
  console.log(`🔄 블록 업데이트: ${result.blocksUpdated}개`);
  console.log(`⏱️ 소요 시간: ${result.metadata.syncDuration}ms`);
}
```

### 3. 데이터베이스 스키마 조회

```javascript
const { getDatabaseSchema } = require('notion-markdown');

const schema = await getDatabaseSchema('database-id', 'api-key');

if (schema.success) {
  console.log(`📊 데이터베이스: ${schema.title}`);
  schema.properties.forEach(prop => {
    console.log(`  - ${prop.name}: ${prop.type}`);
  });
}
```

## 📝 마크다운 파일 예제

### 데이터베이스용 (프론트매터 포함)

```markdown
---
title: "프로젝트 문서"
status: "진행중"
priority: "높음"
tags: ["중요", "프로젝트", "2025"]
due_date: "2025-02-15"
completed: false
score: 85
assignee: "김개발"
url: "https://github.com/project"
email: "dev@company.com"
---

# 📋 프로젝트 개요

이 문서는 **notion-markdown** 라이브러리를 사용하여 생성되었습니다.

## ✨ 주요 특징

- **자동 변환**: 마크다운 → 노션 블록
- **속성 매핑**: YAML 프론트매터 → 데이터베이스 속성
- **타입 지원**: 15가지 노션 속성 타입 지원

### 📊 지원 속성 타입

| 마크다운 | 노션 속성 | 예제 |
|----------|-----------|------|
| `string` | title, rich_text | "텍스트" |
| `number` | number | 42 |
| `boolean` | checkbox | true/false |
| `Date` | date | "2025-01-15" |
| `array` | multi_select | ["태그1", "태그2"] |

## 📋 할 일

1. [ ] 프로젝트 계획 수립
2. [x] 개발 환경 구성
3. [ ] 첫 번째 버전 개발
4. [ ] 테스트 및 배포

## 💻 코드 예제

\`\`\`javascript
const { uploadToDatabase } = require('notion-markdown');

async function upload() {
  const result = await uploadToDatabase({
    filePath: './document.md',
    databaseId: 'abc123',
    options: { validateProperties: true }
  });

  return result;
}
\`\`\`

> 💡 **팁**: 이 문서가 성공적으로 노션에 업로드되면 모든 프론트매터 속성이 데이터베이스 컬럼으로 자동 매핑됩니다!

---

*생성: ${new Date().toLocaleString('ko-KR')} | 라이브러리: notion-markdown v0.3.0*
```

### 일반 페이지용 (프론트매터 없음)

```markdown
# 🌟 Welcome to Notion Markdown

이 문서는 일반 노션 페이지로 업로드됩니다.

## 📚 지원하는 마크다운 요소

- **텍스트 서식**: **굵게**, *기울임*, ~~취소선~~, `코드`
- **헤딩**: H1, H2, H3
- **목록**: 순서 있음/없음, 중첩 지원
- **코드 블록**: 문법 강조 지원
- **테이블**: 완전 지원
- **인용문**: > 인용 텍스트
- **구분선**: ---

\`\`\`python
# Python 코드 예제
def hello_notion():
    print("Hello, Notion! 👋")
    return "success"

hello_notion()
\`\`\`

| 기능 | 지원 여부 | 비고 |
|------|----------|------|
| 헤딩 | ✅ | H1-H3 |
| 목록 | ✅ | 중첩 지원 |
| 코드 | ✅ | 문법 강조 |
| 테이블 | ✅ | 완전 지원 |
| 이미지 | ⚠️ | URL만 지원 |
```

## 🔧 CLI 사용법

```bash
# 데이터베이스 업로드
npx notion-markdown upload-to-database ./document.md --database-id abc123

# 페이지 동기화
npx notion-markdown sync ./document.md --page-id xyz789 --overwrite

# 스키마 조회
npx notion-markdown inspect-database --database-id abc123

# 파일 검증
npx notion-markdown validate ./document.md --strict

# 도움말
npx notion-markdown --help
```

## 🔗 관련 링크

### 📖 문서
- **API 문서**: [docs/API.md](./docs/API.md)
- **번들 API**: [docs/BUNDLED_API_DOCUMENTATION.md](./docs/BUNDLED_API_DOCUMENTATION.md)
- **CLI 가이드**: [examples/cli-demo.md](./examples/cli-demo.md)

### 🧪 예제
- **간단한 업로드**: [examples/simple-upload.cjs](./examples/simple-upload.cjs)
- **샘플 문서**: [examples/sample-document.md](./examples/sample-document.md)
- **CommonJS 사용**: [examples/usage.cjs](./examples/usage.cjs)
- **ES 모듈 사용**: [examples/usage.mjs](./examples/usage.mjs)

### 🏗️ 개발자용
- **아키텍처**: [lib/notion-markdown/llms.txt](./lib/notion-markdown/llms.txt)
- **레거시 마이그레이션**: [LEGACY_API_MIGRATION_GUIDE.md](./LEGACY_API_MIGRATION_GUIDE.md)
- **변경 로그**: [CHANGELOG.md](./CHANGELOG.md)

## 💡 사용 팁

### 1. 노션 ID 찾기
- **데이터베이스**: URL에서 `https://notion.so/database-name-abc123def456` → `abc123def456`
- **페이지**: URL에서 `https://notion.so/page-title-xyz789ghi012` → `xyz789ghi012`

### 2. 프론트매터 속성 매핑
- 속성명은 대소문자를 구분하지 않음
- 한글 속성명 지원
- 사용자 정의 매핑으로 이름 변경 가능

### 3. 오류 해결
- **401 Unauthorized**: API 키 확인
- **404 Not Found**: 데이터베이스/페이지 ID 확인 및 권한 부여
- **Property Not Found**: 데이터베이스 스키마와 프론트매터 속성 일치 확인

## 🆘 지원

- **이슈 리포트**: [GitHub Issues](https://github.com/your-username/notion-markdown/issues)
- **기능 요청**: [GitHub Discussions](https://github.com/your-username/notion-markdown/discussions)
- **문서 개선**: Pull Request 환영

---

**notion-markdown v0.3.0** | Made with ❤️ for the Notion community