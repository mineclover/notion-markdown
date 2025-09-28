# CLI 사용법 데모

## 설치 및 설정

```bash
# 라이브러리 설치
npm install notion-markdown

# 환경 변수 설정
export NOTION_API_KEY="your_notion_api_key"

# 또는 .env 파일 생성
echo "NOTION_API_KEY=your_notion_api_key" > .env
```

## CLI 명령어

### 1. 데이터베이스에 업로드
```bash
# 기본 업로드
npx notion-markdown upload-to-database ./document.md --database-id abc123

# 미리보기 모드 (실제 업로드 없음)
npx notion-markdown upload-to-database ./document.md --database-id abc123 --dry-run

# 속성 검증 포함
npx notion-markdown upload-to-database ./document.md --database-id abc123 --validate
```

### 2. 페이지에 동기화
```bash
# 페이지 동기화
npx notion-markdown sync ./document.md --page-id xyz789

# 덮어쓰기 모드
npx notion-markdown sync ./document.md --page-id xyz789 --overwrite
```

### 3. 데이터베이스 스키마 확인
```bash
# 스키마 정보 출력
npx notion-markdown inspect-database --database-id abc123

# JSON 형태로 출력
npx notion-markdown inspect-database --database-id abc123 --format json
```

### 4. 마크다운 검증
```bash
# 파일 검증
npx notion-markdown validate ./document.md

# 엄격 모드
npx notion-markdown validate ./document.md --strict
```

### 5. 테스트 데이터 생성
```bash
# 테스트 마크다운 파일 생성
npx notion-markdown generate-test-data --database-id abc123 --output ./test-files/
```

## 프로그래밍 방식 사용

### JavaScript/Node.js
```javascript
const { uploadToDatabase, syncMarkdownToNotion } = require('notion-markdown');

// 데이터베이스 업로드
const result = await uploadToDatabase({
  filePath: './document.md',
  databaseId: 'your-database-id',
  options: {
    validateProperties: true,
    dryRun: false
  }
});

// 페이지 동기화
const syncResult = await syncMarkdownToNotion({
  markdownPath: './document.md',
  notionPageId: 'your-page-id',
  notionApiKey: process.env.NOTION_API_KEY,
  overwrite: true
});
```

### TypeScript
```typescript
import { uploadToDatabase, DatabaseUploadRequest, DatabaseUploadResponse } from 'notion-markdown';

const request: DatabaseUploadRequest = {
  filePath: './document.md',
  databaseId: 'your-database-id',
  options: {
    validateProperties: true,
    propertyMappings: {
      'custom_field': 'Notion Property Name'
    }
  }
};

const response: DatabaseUploadResponse = await uploadToDatabase(request);

if (response.success) {
  console.log('업로드 성공:', response.result?.pageId);
} else {
  console.error('업로드 실패:', response.error?.message);
}
```