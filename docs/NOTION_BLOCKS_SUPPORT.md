# Notion Blocks Support Documentation

Notion 블록 타입 지원 현황과 변환 규칙을 관리하는 문서입니다.

## 📊 지원 현황 요약

- **지원 블록**: 9개 타입
- **미지원 블록**: 15개+ 타입
- **지원률**: ~37% (기본 텍스트 및 구조화 블록 중심)

## ✅ 지원하는 블록 타입

### 1. 텍스트 블록
| 블록 타입 | Notion API | 마크다운 변환 | 상태 | 구현 위치 |
|-----------|------------|---------------|------|-----------|
| `paragraph` | `block.paragraph.rich_text` | 일반 텍스트 | ✅ 완료 | `convertSingleBlockToMarkdown:1249` |

### 2. 헤딩 블록
| 블록 타입 | Notion API | 마크다운 변환 | 상태 | 구현 위치 |
|-----------|------------|---------------|------|-----------|
| `heading_1` | `block.heading_1.rich_text` | `# 텍스트` | ✅ 완료 | `convertSingleBlockToMarkdown:1252` |
| `heading_2` | `block.heading_2.rich_text` | `## 텍스트` | ✅ 완료 | `convertSingleBlockToMarkdown:1257` |
| `heading_3` | `block.heading_3.rich_text` | `### 텍스트` | ✅ 완료 | `convertSingleBlockToMarkdown:1261` |

### 3. 리스트 블록
| 블록 타입 | Notion API | 마크다운 변환 | 상태 | 구현 위치 |
|-----------|------------|---------------|------|-----------|
| `bulleted_list_item` | `block.bulleted_list_item.rich_text` | `- 텍스트` | ✅ 완료 | `convertSingleBlockToMarkdown:1264` |
| `numbered_list_item` | `block.numbered_list_item.rich_text` | `1. 텍스트` | ✅ 완료 | `convertSingleBlockToMarkdown:1268` |
| `to_do` | `block.to_do.rich_text`, `checked` | `- [x] 텍스트` | ✅ 완료 | `convertSingleBlockToMarkdown:1286` |

### 4. 특수 블록
| 블록 타입 | Notion API | 마크다운 변환 | 상태 | 구현 위치 |
|-----------|------------|---------------|------|-----------|
| `quote` | `block.quote.rich_text` | `> 텍스트` | ✅ 완료 | `convertSingleBlockToMarkdown:1272` |
| `code` | `block.code.rich_text`, `language` | `` ```lang\n코드\n``` `` | ✅ 완료 | `convertSingleBlockToMarkdown:1276` |
| `callout` | `block.callout.rich_text`, `icon` | `아이콘 텍스트` | ✅ 완료 | `convertSingleBlockToMarkdown:1281` |
| `divider` | - | `---` | ✅ 완료 | `convertSingleBlockToMarkdown:1291` |

## 🚧 미지원 블록 타입 (우선순위별)

### 우선순위 1 (높음) - 기본 콘텐츠
| 블록 타입 | 설명 | 예상 마크다운 | 난이도 |
|-----------|------|---------------|--------|
| `image` | 이미지 | `![alt](url)` | 🟡 중간 |
| `file` | 파일 첨부 | `[파일명](url)` | 🟡 중간 |
| `video` | 비디오 | `[비디오](url)` | 🟡 중간 |
| `embed` | 임베드 콘텐츠 | `<iframe>` | 🔴 어려움 |
| `bookmark` | 북마크 | `[제목](url)` | 🟢 쉬움 |

### 우선순위 2 (중간) - 구조화 블록
| 블록 타입 | 설명 | 예상 마크다운 | 난이도 |
|-----------|------|---------------|--------|
| `table` | 테이블 | 마크다운 테이블 | 🔴 어려움 |
| `column_list` | 컬럼 레이아웃 | HTML 또는 확장 문법 | 🔴 어려움 |
| `toggle` | 토글 블록 | `<details>` | 🟡 중간 |
| `synced_block` | 동기화 블록 | 참조 링크 | 🔴 어려움 |

### 우선순위 3 (낮음) - 고급 기능
| 블록 타입 | 설명 | 예상 마크다운 | 난이도 |
|-----------|------|---------------|--------|
| `equation` | 수식 | `$$ 수식 $$` | 🟡 중간 |
| `breadcrumb` | 브레드크럼 | 텍스트 경로 | 🟢 쉬움 |
| `template` | 템플릿 블록 | 주석 처리 | 🔴 어려움 |
| `pdf` | PDF | `[PDF](url)` | 🟡 중간 |
| `audio` | 오디오 | `[오디오](url)` | 🟡 중간 |

## 🎨 Rich Text 서식 지원

### ✅ 지원하는 서식
| 서식 | Notion API | 마크다운 | 구현 위치 |
|------|------------|----------|-----------|
| **굵게** | `annotations.bold` | `**텍스트**` | `extractRichText:1321` |
| *기울임* | `annotations.italic` | `*텍스트*` | `extractRichText:1324` |
| `코드` | `annotations.code` | `` `텍스트` `` | `extractRichText:1327` |
| ~~취소선~~ | `annotations.strikethrough` | `~~텍스트~~` | `extractRichText:1330` |
| [링크](url) | `text.link.url` | `[텍스트](url)` | `extractRichText:1336` |

### 🚧 미지원 서식
| 서식 | Notion API | 예상 마크다운 | 난이도 |
|------|------------|---------------|--------|
| <u>밑줄</u> | `annotations.underline` | `<u>텍스트</u>` | 🟢 쉬움 |
| 색상 | `annotations.color` | HTML 태그 | 🟡 중간 |
| 하이라이트 | `annotations.color` (배경) | `==텍스트==` | 🟡 중간 |
| 수식 | `equation` 타입 | `$수식$` | 🟡 중간 |
| 멘션 | `mention` 타입 | `@사용자` | 🔴 어려움 |

## 🔧 구현 구조

### ✅ 새로운 구조화된 시스템 (구현 완료)
```typescript
// NotionBlockConverter.ts - 메인 변환 시스템
export class NotionBlockConverter {
  private converters: Map<string, BlockConverter>

  // 블록 변환 및 통계
  public convertBlocksToMarkdown(blocks: any[], options?: ConversionOptions)
  public generateStats(blocks: any[]): ConversionStats

  // 지원 현황 관리
  public getSupportedBlockTypes(): string[]
  public getUnsupportedBlockTypes(blocks: any[]): string[]
  public getConverterInfo(): ConverterInfo[]

  // 확장성
  public registerConverter(converter: BlockConverter): void
}

// 개별 블록 변환기들
export class TextBlockConverter implements BlockConverter
export class HeadingBlockConverter implements BlockConverter
export class ListBlockConverter implements BlockConverter
export class SpecialBlockConverter implements BlockConverter
```

### DatabaseService 통합
```typescript
// DatabaseService.ts
export class DatabaseService extends NotionClientService {
  private blockConverter: NotionBlockConverter

  // 공개 API
  public getSupportedBlockTypes(): string[]
  public getUnsupportedBlockTypes(blocks: any[]): string[]
  public getBlockConverterInfo(): ConverterInfo[]
  public generateBlockConversionStats(blocks: any[]): ConversionStats
}
```

## 📈 개발 로드맵

### Phase 1: 기본 콘텐츠 블록 (현재 - 완료 ✅)
- [x] 텍스트 블록 (paragraph, heading)
- [x] 리스트 블록 (bulleted, numbered, todo)
- [x] 기본 서식 (bold, italic, code, strikethrough, link)

### Phase 2: 미디어 블록 (다음 목표)
- [ ] 이미지 블록 지원
- [ ] 파일 첨부 지원
- [ ] 북마크 블록 지원
- [ ] 밑줄, 색상, 하이라이트 서식

### Phase 3: 고급 블록
- [ ] 테이블 블록
- [ ] 토글 블록
- [ ] 수식 블록
- [ ] 임베드 블록

### Phase 4: 레이아웃 블록
- [ ] 컬럼 레이아웃
- [ ] 동기화 블록
- [ ] 템플릿 블록

## 🧪 테스트 케이스

### ✅ 자동 테스트 시스템 (구현 완료)
- **테스트 스크립트**: `test-block-converter.js`
- **지원 현황 추적**: `block-support-tracking.json`
- **실시간 통계**: 변환율, 지원/미지원 블록 자동 감지

### 최신 테스트 결과 (2025-09-14)
```json
{
  "totalBlocks": 15,
  "supportedBlocks": 15,
  "conversionRate": 100,
  "supportedTypes": 11,
  "blockTypeDistribution": {
    "heading_1": 1,
    "paragraph": 2,
    "heading_2": 3,
    "bulleted_list_item": 9
  }
}
```

### 자동 감지 기능
- `getSupportedBlockTypes()`: 지원 블록 목록 반환
- `getUnsupportedBlockTypes()`: 미지원 블록 자동 감지
- `generateBlockConversionStats()`: 실시간 변환 통계
- `getBlockConverterInfo()`: 변환기 정보 조회

## 📚 참고 자료

- [Notion API 블록 타입 문서](https://developers.notion.com/reference/block)
- [마크다운 표준 문법](https://commonmark.org/)
- [확장 마크다운 문법](https://github.github.com/gfm/)

---

## 🚀 새로운 기능 하이라이트

### ✅ 완료된 기능들
1. **구조화된 블록 변환 시스템**: 확장 가능한 변환기 아키텍처
2. **자동 지원 현황 추적**: 실시간 통계 및 미지원 블록 감지
3. **100% 변환율 달성**: 현재 테스트 페이지에서 완벽한 변환
4. **4개 전문 변환기**: 텍스트, 헤딩, 리스트, 특수 블록

### 🔧 사용법
```javascript
const databaseService = new DatabaseService(options);

// 지원 블록 타입 확인
const supportedTypes = databaseService.getSupportedBlockTypes();

// 변환 통계 생성
const stats = databaseService.generateBlockConversionStats(blocks);

// 미지원 블록 감지
const unsupported = databaseService.getUnsupportedBlockTypes(blocks);
```

**마지막 업데이트**: 2025-09-14 (구조화된 시스템 구현 완료)
**다음 리뷰**: 새로운 블록 타입 추가 시