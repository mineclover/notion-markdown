# 📚 Notion Markdown Library - Demo

이 디렉토리는 notion-markdown 라이브러리의 사용법을 보여주는 데모와 예제를 포함합니다.

## 🎯 주요 기능

### Multi-Select 태그 처리 수정 완료 ✅
- **문제**: multi-select 속성에서 "Multi-select options must be strings or have name property" 오류 발생
- **원인**: PropertyMapper가 Notion API 형태로 변환한 값을 PropertyValue가 다시 검증할 때 형태 불일치
- **해결**: PropertyValue 검증 및 표시 로직에서 Notion API 래핑된 형태 자동 언래핑 처리

### 지원되는 태그 형태
- 기본 문자열 배열: `["demo", "notion", "markdown"]`
- 한국어 태그: `["한국어-태그", "테스트"]`
- 특수문자 태그: `["special@chars", "tag-with-dash"]`
- Notion API 래핑 형태: `[{ multi_select: [{ name: "test" }] }]` (자동 처리)

## 📁 파일 구조

### 데모 스크립트
- **`demo-usage.cjs`**: 완전한 라이브러리 사용법 데모
  - 샘플 마크다운 파일 생성
  - 데이터베이스 스키마 확인
  - 파일 업로드 및 결과 검증
  - 한국어 UI 및 상세한 오류 처리

- **`test-multi-select-fix.cjs`**: Multi-select 수정 검증 테스트
  - API 키 없이 PropertyValue 로직 테스트
  - 다양한 태그 형태 검증
  - Date 속성 래핑 처리도 확인

### 샘플 마크다운 파일
- **`sample-basic.md`**: 기본 기능 데모 (모든 속성 타입 포함)
- **`sample-project.md`**: 프로젝트 관리 예제
- **`sample-study.md`**: 학습 노트 예제

## 🚀 사용법

### 1. 환경 설정
```bash
# 프로젝트 루트의 .env 파일에 Notion API 키 설정
# (데모가 자동으로 ../env 파일을 읽어옵니다)
NOTION_API_KEY=your_notion_api_key_here
```

### 2. 전체 데모 실행
```bash
cd demo
node demo-usage.cjs
```

### 3. Multi-select 수정 검증
```bash
node demo/test-multi-select-fix.cjs
```

## 📊 테스트 결과

✅ **Multi-select 태그 처리**: 완전 수정
✅ **한국어 태그**: 정상 처리
✅ **특수문자 태그**: 정상 처리
✅ **Date 속성 래핑**: 정상 처리
✅ **Notion API 변환**: 정상 동작

## 💡 주요 개선사항

1. **PropertyValue.ts 수정**:
   - `validate()` 메서드에서 Notion API 래핑 형태 언래핑
   - `getDisplayValue()` 메서드에서 올바른 값 표시
   - Multi-select와 Date 속성 모두 처리

2. **안정성 향상**:
   - 다양한 입력 형태에 대한 강력한 처리
   - 명확한 오류 메시지와 디버깅 정보
   - 후진 호환성 유지

3. **사용자 경험**:
   - 직관적인 데모 스크립트
   - 한국어 UI 지원
   - 상세한 결과 리포팅

---

*notion-markdown v0.3.0 - Multi-select 태그 처리 수정 완료*