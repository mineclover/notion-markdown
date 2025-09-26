---
title: "노션 데이터베이스 업로드 테스트"
status: "In Progress"
priority: "High"
due_date: "2025-12-31"
tags: ["test", "notion", "database", "markdown"]
completed: false
author: "Claude Code"
created_date: "2025-09-25"
---

# 🗄️ 데이터베이스 업로드 테스트 문서

이 문서는 frontmatter를 포함한 데이터베이스 업로드 기능을 테스트하기 위해 작성되었습니다.

## 📋 Frontmatter 속성 설명

위의 frontmatter에는 다양한 속성 타입들이 포함되어 있습니다:

- **title**: 문자열 타입, 페이지 제목
- **status**: 선택 타입, 진행 상태
- **priority**: 선택 타입, 우선순위
- **due_date**: 날짜 타입, 마감일
- **tags**: 다중 선택 타입, 태그 목록
- **completed**: 체크박스 타입, 완료 여부
- **author**: 텍스트 타입, 작성자
- **created_date**: 날짜 타입, 생성일

## 🧪 테스트 내용

이 문서는 다음을 확인합니다:

### ✅ Frontmatter 파싱
- YAML 형식의 메타데이터 추출
- 다양한 데이터 타입 처리
- 속성-값 매핑 정확성

### 🔄 데이터베이스 연동
- Notion 데이터베이스 스키마 매칭
- 속성 타입 자동 변환
- 페이지 생성 및 속성 설정

### 📊 지원되는 속성 타입들

1. **문자열**: `title`, `author`
2. **선택**: `status`, `priority`
3. **다중 선택**: `tags`
4. **날짜**: `due_date`, `created_date`
5. **체크박스**: `completed`

## 🚀 예상 결과

이 문서가 데이터베이스에 업로드되면:
- 메타데이터가 데이터베이스 속성으로 올바르게 매핑됨
- 본문 내용이 페이지 콘텐츠로 변환됨
- 모든 속성 타입이 정확하게 처리됨

---

**테스트 목표**: Frontmatter를 활용한 구조화된 데이터 업로드 검증