# CLI 테스트 문서 - 실용적인 예시와 핵심 시나리오

이 문서는 notion-markdown 라이브러리의 CLI 명령어들을 실제 업무에서 사용할 수 있는 실용적인 마크다운 파일들로 테스트한 결과를 정리합니다.

## 테스트 환경

- **대상 데이터베이스**: https://www.notion.so/graph-mcp/26d48583746080d68428d0656175b5b8
- **데이터베이스 ID**: `26d48583746080d68428d0656175b5b8`
- **데이터베이스 이름**: Test Database
- **데이터베이스 속성**: 1개 속성 ("이름" / title)

## 테스트용 예시 파일들

### 1. 프로젝트 제안서 (`examples/project-proposal.md`)
```yaml
---
title: "새로운 마케팅 자동화 프로젝트 제안서"
status: "검토중"
priority: "높음"
due_date: "2024-12-31"
tags: ["마케팅", "자동화", "프로젝트"]
completed: false
---
```

**내용**: 실제 업무에서 사용하는 프로젝트 제안서 형태
- 개요, 문제점, 해결방안
- 표, 다이어그램, 예산 계획
- 리스크 분석 및 결론

### 2. 회의록 (`examples/meeting-notes.md`)
```yaml
---
title: "주간 팀 미팅 - 2024년 9월 24일"
meeting_type: "정기회의"
attendees: ["김철수", "이영희", "박민수", "정지영"]
date: "2024-09-24"
duration: "60분"
---
```

**내용**: 팀 미팅 회의록 형태
- 참석자, 안건, 진행 상황
- 액션 아이템 테이블
- 다음 미팅 일정

### 3. 기술 명세서 (`examples/technical-specification.md`)
```yaml
---
title: "사용자 인증 시스템 기술 명세서"
document_type: "기술문서"
version: "1.2"
author: "이영희"
reviewers: ["김철수", "박민수"]
status: "승인됨"
---
```

**내용**: 상세한 기술 문서
- API 설계, 데이터베이스 스키마
- 보안 요구사항, 에러 처리
- 테스트 계획, 배포 가이드

### 4. 제품 로드맵 (`examples/product-roadmap.md`)
```yaml
---
title: "2024 Q4 - 2025 Q2 제품 로드맵"
document_type: "로드맵"
quarter: "2024-Q4"
product: "모바일 앱"
owner: "김제품"
---
```

**내용**: 제품 개발 로드맵
- 분기별 목표, KPI 지표
- 기능 개발 일정
- 리소스 계획, 위험 관리

## 핵심 시나리오 테스트 결과

### 1. API 연결 테스트
```bash
npm run start -- test
```
**결과**: ✅ 성공
```
✅ Connection successful!
Response time: 759ms
```

### 2. 데이터베이스 스키마 확인
```bash
npm run start -- inspect-database -d 26d48583746080d68428d0656175b5b8 --show-properties --verbose
```
**결과**: ✅ 성공
```
📊 Database: Test Database
🆔 ID: 26d48583-7460-80d6-8428-d0656175b5b8
📝 Properties: 1 total
📋 Properties:
  • 이름: title
```

### 3. 프로젝트 제안서 업로드
```bash
npm run start -- upload-to-database -f examples/project-proposal.md -d 26d48583746080d68428d0656175b5b8 --verbose
```
**결과**: ✅ 성공 (57개 블록 생성)
- **페이지 ID**: `27848583-7460-8140-ad1a-cbedb2132109`
- **노션 URL**: https://www.notion.so/2784858374608140ad1acbedb2132109
- **블록 수**: 57개
- **프론트매터 속성**: title, status, priority, due_date, tags, completed

### 4. 회의록 업로드
```bash
npm run start -- upload-to-database -f examples/meeting-notes.md -d 26d48583746080d68428d0656175b5b8
```
**결과**: ✅ 성공 (61개 블록 생성)
- **페이지 ID**: `27848583-7460-819c-b38c-d692ef79eea4`
- **노션 URL**: https://www.notion.so/2024-9-24-278485837460819cb38cd692ef79eea4
- **블록 수**: 61개
- **특징**: 테이블, 체크박스, 이모지 포함

### 5. 대용량 문서 테스트 (기술 명세서)
```bash
npm run start -- upload-to-database -f examples/technical-specification.md -d 26d48583746080d68428d0656175b5b8 --dry-run
```
**결과**: ❌ 실패 (블록 제한 초과)
```
❌ Validation Errors:
  [examples/technical-specification.md] Content processing error: Too many blocks: 243 exceeds limit of 100
```
**교훈**: 100개 블록 제한이 있어 대용량 문서는 분할 필요

### 6. 제품 로드맵 테스트
```bash
npm run start -- upload-to-database -f examples/product-roadmap.md -d 26d48583746080d68428d0656175b5b8 --dry-run
```
**결과**: ❌ 실패 (블록 제한 초과)
```
❌ Validation Errors:
  [examples/product-roadmap.md] Content processing error: Too many blocks: 170 exceeds limit of 100
```

### 7. Dry-Run 기능 테스트
```bash
npm run start -- download-page -p 27848583-7460-819c-b38c-d692ef79eea4 --dry-run
```
**결과**: ✅ 성공 (내용 미리보기)
```
🔍 DRY RUN - Content that would be written:
────────────────────────────────────────────────────────────────────────────────
---
title: "Untitled"
notion_id: "27848583-7460-819c-b38c-d692ef79eea4"
downloaded_at: "2025-09-24T05:51:14.156Z"
url: "https://www.notion.so/2024-9-24-278485837460819cb38cd692ef79eea4"
last_edited: "2025-09-24T05:50:00.000Z"
---
[마크다운 내용 미리보기]
────────────────────────────────────────────────────────────────────────────────
✅ Dry run completed successfully
```

### 8. 파일로 다운로드
```bash
npm run start -- download-page -p 27848583-7460-8140-ad1a-cbedb2132109 -f examples/downloaded-proposal.md
```
**결과**: ✅ 성공
```
📥 Downloading page content from: 27848583-7460-8140-ad1a-cbedb2132109
📄 Page title: Untitled
📋 Found 57 blocks
✅ Content written to: examples/downloaded-proposal.md
✅ Page downloaded successfully to: examples/downloaded-proposal.md
```

## 핵심 명령어 모음

### 데이터베이스 업로드 명령어
```bash
# 기본 업로드
npm run start -- upload-to-database -f [파일경로] -d [데이터베이스ID]

# 상세 로그와 함께 업로드
npm run start -- upload-to-database -f [파일경로] -d [데이터베이스ID] --verbose

# 미리보기 (실제 업로드 없음)
npm run start -- upload-to-database -f [파일경로] -d [데이터베이스ID] --dry-run
```

### 페이지 다운로드 명령어
```bash
# 콘솔에 출력
npm run start -- download-page -p [페이지ID]

# 파일로 저장
npm run start -- download-page -p [페이지ID] -f [저장경로]

# 미리보기 (파일 생성 없음)
npm run start -- download-page -p [페이지ID] --dry-run
```

### 데이터베이스 정보 확인
```bash
# 기본 정보 확인
npm run start -- inspect-database -d [데이터베이스ID]

# 상세 속성까지 확인
npm run start -- inspect-database -d [데이터베이스ID] --show-properties --verbose
```

## 성공적으로 업로드된 페이지들

1. **프로젝트 제안서**
   - URL: https://www.notion.so/2784858374608140ad1acbedb2132109
   - 블록 수: 57개
   - 특징: 표, 다이어그램, 구조화된 제안서 형태

2. **회의록**
   - URL: https://www.notion.so/2024-9-24-278485837460819cb38cd692ef79eea4
   - 블록 수: 61개
   - 특징: 체크리스트, 테이블, 액션 아이템

## Dry-Run 기능의 중요성

**업로드 dry-run**:
- 실제 업로드 전에 생성될 블록 수 확인
- 블록 제한 초과 여부 미리 검증
- 프론트매터 속성 매핑 확인

**다운로드 dry-run**:
- 파일 생성 없이 내용 미리보기
- 다운로드할 내용의 구조 확인
- 메타데이터 포함 여부 확인

## 발견된 제한사항과 해결방안

### 1. 블록 제한 (100개)
**문제**: 대용량 문서는 업로드 실패
**해결방안**:
- 문서를 여러 섹션으로 분할
- 요약본과 상세본 분리
- 중요도에 따른 우선순위 적용

### 2. 프론트매터 속성 자동 생성 제한
**문제**: 레거시 데이터베이스는 동적 속성 생성 불가
**해결방안**: 노션에서 미리 필요한 속성들 수동 생성

### 3. 복잡한 마크다운 요소
**문제**: 일부 고급 마크다운 문법은 변환 제한
**해결방안**: 노션 블록으로 지원되는 형태로 문서 작성

## 결론

실용적인 마크다운 파일들로 테스트한 결과:

✅ **성공한 시나리오**:
- 프로젝트 제안서, 회의록 등 일반적인 문서 업로드
- Dry-run을 통한 미리보기 기능
- 노션 페이지를 마크다운으로 다운로드

❌ **제한사항**:
- 100개 블록을 초과하는 대용량 문서
- 레거시 데이터베이스의 동적 속성 생성

🎯 **권장 사용 패턴**:
- 먼저 `--dry-run`으로 미리보기
- 적절한 길이의 문서로 분할
- 프론트매터 속성은 미리 데이터베이스에 생성

이 CLI 도구는 일반적인 업무 문서들을 노션에 효율적으로 업로드하고 관리하는 데 매우 유용합니다.