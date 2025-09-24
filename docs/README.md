# 📚 Documentation Index

## 🚀 Quick Start

새로 시작하는 개발자를 위한 가이드입니다.

1. **설치**: `npm install @context-action/notion-markdown`
2. **기본 설정**: [Environment Configuration Guide](./ENVIRONMENT.md)
3. **API 사용**: [Bundled API Documentation](./BUNDLED_API_DOCUMENTATION.md)

## 📋 Core Documentation

### 🎯 API Reference
- **[📦 Bundled API Documentation](./BUNDLED_API_DOCUMENTATION.md)**
  - 완전한 API 레퍼런스 및 사용 예제
  - 업로드/다운로드 기능 가이드
  - 환경 설정 및 타입 안전 가이드

### ✅ Testing & Verification
- **[🧪 Bundled API Success Criteria](./BUNDLED_API_SUCCESS_CRITERIA.md)**
  - API 테스트 결과 및 성공 기준
  - 성능 메트릭 및 플랫폼 호환성
  - 프로덕션 준비 체크리스트

### 🌍 Configuration
- **[⚙️ Environment Configuration Guide](./ENVIRONMENT.md)**
  - 중앙화된 환경 변수 관리
  - 타입 안전 설정 가이드
  - 테스팅 및 프로덕션 설정

### 🚀 Deployment
- **[🚢 Deployment Checklist & Release Guide](./DEPLOYMENT_CHECKLIST.md)**
  - 배포 전 체크리스트
  - 릴리즈 프로세스 가이드
  - 버전 관리 및 유지보수

## 📂 Documentation Structure

```
docs/
├── README.md                           # 📚 This documentation index
├── BUNDLED_API_DOCUMENTATION.md        # 📦 Complete API reference
├── BUNDLED_API_SUCCESS_CRITERIA.md     # ✅ Testing results & criteria
├── ENVIRONMENT.md                      # 🌍 Environment configuration
└── DEPLOYMENT_CHECKLIST.md            # 🚢 Deployment & release guide
```

## 🎯 주요 기능별 가이드

### 📤 업로드 기능 (Upload)

**페이지 업로드**
```javascript
const { syncMarkdownToNotion } = require('@context-action/notion-markdown');

const result = await syncMarkdownToNotion({
  markdownPath: './document.md',
  notionPageId: 'your-page-id',
  overwrite: true
});
```

**데이터베이스 업로드 (Frontmatter 지원)**
```javascript
const { uploadToDatabase } = require('@context-action/notion-markdown');

const result = await uploadToDatabase({
  filePath: './database-content.md', // YAML frontmatter 포함
  databaseId: 'your-database-id',
  options: { validateProperties: true }
});
```

→ 자세한 내용: [Bundled API Documentation](./BUNDLED_API_DOCUMENTATION.md#upload-functions)

### 📥 다운로드 기능 (Download)

**페이지 다운로드**
```javascript
const { NotionClientService, EnvironmentAdapter } = require('@context-action/notion-markdown');

const envAdapter = EnvironmentAdapter.createForTesting({
  NOTION_API_KEY: process.env.NOTION_API_KEY
});

const client = NotionClientService.fromEnvironment(envAdapter);
const page = await client.getPage('your-page-id');
const blocks = await client.getPageBlocks('your-page-id');
```

**데이터베이스 스키마 조회**
```javascript
const { getDatabaseSchema } = require('@context-action/notion-markdown');

const schema = await getDatabaseSchema('your-database-id');
if (schema.success) {
  console.log(`Database: ${schema.title}`);
  schema.properties.forEach(prop => {
    console.log(`Property: ${prop.name} (${prop.type})`);
  });
}
```

→ 자세한 내용: [Bundled API Documentation](./BUNDLED_API_DOCUMENTATION.md#download-functions)

### ⚙️ 환경 설정

**타입 안전 환경 변수 접근**
```javascript
const { EnvironmentAdapter } = require('@context-action/notion-markdown');

// 커스텀 환경 설정
const envAdapter = EnvironmentAdapter.createForTesting({
  NOTION_API_KEY: 'your-api-key',
  NOTION_TIMEOUT: '10000',
  DRY_RUN: 'true'
});

// 설정 섹션 가져오기
const notionConfig = envAdapter.getNotionConfig();
const syncConfig = envAdapter.getSyncConfig();
```

→ 자세한 내용: [Environment Configuration Guide](./ENVIRONMENT.md)

## 🛠️ 개발 및 테스팅

### 테스트 실행
```bash
# 유닛 테스트
npm run test:unit

# 통합 테스트
npm run test:integration

# 번들 API 검증
node tests/api/verify-bundled-api.cjs
```

### 빌드 및 품질 검사
```bash
# 프로젝트 빌드
npm run build

# 품질 검사 (TypeScript, Lint, 테스트)
npm run quality
```

→ 자세한 내용: [Deployment Checklist](./DEPLOYMENT_CHECKLIST.md)

## 🔗 추가 리소스

### 프로젝트 파일
- **[📖 Main README](../README.md)** - 프로젝트 개요 및 시작 가이드
- **[🏗️ Architecture Guide](../CLAUDE.md)** - 기술 아키텍처 상세 정보
- **[📄 Package Configuration](../package.json)** - NPM 패키지 설정

### 테스트 파일
- **[🧪 Bundled API Tests](../tests/api/)** - 번들 API 테스트 코드
- **[📝 Unit Tests](../tests/unit/)** - 유닛 테스트 스위트
- **[🔗 Integration Tests](../tests/integration/)** - 통합 테스트 스위트

### 빌드 출력
- **[📦 Distribution Files](../dist/)** - 빌드된 배포 파일들
  - `index.cjs` - CommonJS 번들
  - `index.esm.mjs` - ES Module 번들
  - `index.d.ts` - TypeScript 정의
  - `cli.js` - CLI 실행 파일

## 🚀 시작하기

1. **설치**
   ```bash
   npm install @context-action/notion-markdown
   ```

2. **환경 설정**
   ```bash
   export NOTION_API_KEY="your-notion-api-key"
   ```

3. **첫 번째 업로드**
   ```javascript
   const { syncMarkdownToNotion } = require('@context-action/notion-markdown');

   const result = await syncMarkdownToNotion({
     markdownContent: '# Hello Notion!\n\nThis is my first upload.',
     notionPageId: 'your-page-id',
     overwrite: true
   });

   if (result.success) {
     console.log('✅ Upload successful!');
   }
   ```

4. **문제 해결**
   - [환경 설정 가이드](./ENVIRONMENT.md) 확인
   - [API 문서](./BUNDLED_API_DOCUMENTATION.md) 참조
   - [테스트 결과](./BUNDLED_API_SUCCESS_CRITERIA.md) 검토

---

**📅 Last Updated**: 2025-09-24
**🏷️ Version**: 0.2.0
**📦 Package**: `@context-action/notion-markdown`
**🚀 Status**: Production Ready