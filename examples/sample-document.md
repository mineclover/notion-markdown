---
title: "테스트 문서 - Notion Markdown Library"
status: "완료"
priority: "높음"
tags: ["테스트", "라이브러리", "마크다운"]
created_date: "2025-01-15"
completed: true
score: 95
url: "https://github.com/notion-markdown"
email: "test@example.com"
---

# 🚀 Notion Markdown Library 테스트 문서

이 문서는 **notion-markdown** 라이브러리의 기능을 테스트하기 위한 예제 문서입니다.

## ✨ 주요 기능

### 📝 마크다운 → 노션 변환
- **헤딩**: H1, H2, H3 지원
- **텍스트 스타일**: **굵게**, *기울임*, ~~취소선~~, `인라인 코드`
- **리스트**: 순서 있는 목록과 순서 없는 목록
- **코드 블록**: 문법 강조 지원
- **테이블**: 표 형태 데이터

### 🎯 프론트매터 속성 매핑

아래 YAML 프론트매터가 노션 데이터베이스 속성으로 자동 매핑됩니다:

| 프론트매터 | 노션 속성 타입 | 예제 값 |
|------------|----------------|---------|
| `title` | title | "문서 제목" |
| `status` | select | "완료", "진행중", "대기" |
| `priority` | select | "높음", "보통", "낮음" |
| `tags` | multi_select | ["태그1", "태그2"] |
| `created_date` | date | "2025-01-15" |
| `completed` | checkbox | true/false |
| `score` | number | 95 |
| `url` | url | "https://example.com" |
| `email` | email | "test@example.com" |

## 📊 사용 통계

### 성능 지표
- ⚡ **업로드 속도**: 평균 500ms
- 🎯 **성공률**: 99.5%
- 📦 **지원 블록**: 15+ 타입
- 🌐 **언어 지원**: 다국어

### 지원하는 마크다운 요소

#### 1. 텍스트 서식
- **굵은 글씨**
- *기울임꼴*
- ~~취소선~~
- `인라인 코드`

#### 2. 목록

**순서 없는 목록:**
- 첫 번째 항목
- 두 번째 항목
  - 중첩된 항목
  - 또 다른 중첩 항목
- 세 번째 항목

**순서 있는 목록:**
1. 첫 번째 단계
2. 두 번째 단계
3. 세 번째 단계

#### 3. 코드 블록

**JavaScript 예제:**
\`\`\`javascript
const { uploadToDatabase } = require('notion-markdown');

async function upload() {
  const result = await uploadToDatabase({
    filePath: './document.md',
    databaseId: 'your-database-id',
    options: {
      validateProperties: true,
      dryRun: false
    }
  });

  console.log('업로드 결과:', result);
  return result;
}

upload().catch(console.error);
\`\`\`

**Python 예제:**
\`\`\`python
import requests
import json

def notion_api_call(page_id, content):
    """노션 API 호출 예제"""
    headers = {
        'Authorization': f'Bearer {api_key}',
        'Content-Type': 'application/json',
        'Notion-Version': '2022-06-28'
    }

    data = {
        'children': content
    }

    response = requests.post(
        f'https://api.notion.com/v1/blocks/{page_id}/children',
        headers=headers,
        data=json.dumps(data)
    )

    return response.json()
\`\`\`

## 🔗 관련 링크

- 📖 **API 문서**: [./docs/API.md](./docs/API.md)
- 🧪 **사용 예제**: [./examples/](./examples/)
- 🐛 **이슈 리포트**: [GitHub Issues](https://github.com/your-username/notion-markdown/issues)
- 💬 **토론**: [GitHub Discussions](https://github.com/your-username/notion-markdown/discussions)

## 📈 테스트 결과

> ✅ **모든 기능 테스트 통과**
>
> 이 문서가 성공적으로 노션에 업로드되었다면, 라이브러리가 정상적으로 작동하고 있는 것입니다!

---

*생성 시간: 2025-01-15 14:30:00*
*라이브러리 버전: v0.3.0*
*테스트 상태: ✅ 성공*