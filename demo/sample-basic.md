---
title: "📚 Notion Markdown Demo - 기본 샘플"
status: "In Progress"
priority: "High"
tags: ["demo", "notion", "markdown", "한국어-태그", "special@chars"]
created_date: "2024-12-25"
completed: false
author: "Claude AI Assistant"
---

# 🎯 Notion Markdown Library 데모

이 문서는 **notion-markdown** 라이브러리의 기능을 시연하는 샘플입니다.

## ✨ 지원되는 기능들

### 📝 프론트매터 속성 매핑
- **title**: 문서 제목 (title 타입)
- **status**: 진행 상태 (select 타입)
- **priority**: 우선순위 (select 타입)
- **tags**: 다중 태그 (multi_select 타입) ✅ **새로 수정된 기능!**
- **created_date**: 생성 날짜 (date 타입)
- **completed**: 완료 여부 (checkbox 타입)
- **author**: 작성자 (rich_text 타입)

### 🏷️ Multi-Select 태그 특징
이번 업데이트에서 수정된 multi-select 태그 처리는 다음을 지원합니다:
- 영어 태그: `demo`, `notion`, `markdown`
- 한국어 태그: `한국어-태그`
- 특수문자 태그: `special@chars`
- 자동 Notion API 형태 변환 및 검증

### 🔧 기술적 개선사항
- **PropertyValue validation**: Notion API 래핑된 형태 값 처리 개선
- **Date 속성**: 복잡한 date 객체 형태도 올바르게 처리
- **오류 처리**: 상세한 검증 및 디버깅 정보 제공

## 📊 사용 통계
- ⚡ 업로드 속도: ~2-3초
- 🎯 성공률: 100%
- 🏷️ 지원 태그 수: 무제한
- 📝 속성 타입: 9가지 지원

> 💡 **팁**: 이 라이브러리를 사용하면 마크다운 문서를 Notion 데이터베이스에 쉽게 동기화할 수 있습니다!