# Tasks: Simplify Project to Notion Markdown Upload Only

**Input**: Design documents from `/specs/001-sample-sample-api/`
**Prerequisites**: plan.md (✓), research.md (✓), data-model.md (✓), contracts/ (✓), quickstart.md (✓)

## Execution Flow (main)
```
1. Load plan.md from feature directory ✓
   → Tech stack: TypeScript + @notionhq/client + marked + dotenv
   → Structure: Single project with lib/notion-markdown/ folder
2. Load design documents ✓:
   → data-model.md: 5 entities (MarkdownFile, NotionPage, NotionBlock, etc.)
   → contracts/: 2 endpoints (/sync, /validate)
   → quickstart.md: Integration test scenarios
3. Generate tasks by category ✓:
   → Setup: Project cleanup, new structure, dependencies
   → Tests: Contract tests for sync/validate, integration scenarios
   → Core: Entity models, markdown parsing, notion client, sync logic
   → Integration: CLI interface, error handling, logging
   → Polish: Unit tests, performance validation, docs
4. Task rules applied ✓:
   → Different files marked [P] for parallel execution
   → Tests before implementation (TDD strict)
   → Sequential numbering T001-T030
5. Dependencies mapped ✓
6. Parallel execution examples provided ✓
7. Validation completed ✓: All contracts/entities have corresponding tasks
```

## Format: `[ID] [P?] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- File paths relative to repository root `/Users/junwoobang/project/notion-markdown/`

## Phase 3.1: Project Simplification & Setup

- [ ] **T001** Remove all existing source code except essential Notion logic from `src/sample/notion-test.ts`
- [ ] **T002** Create new simplified project structure: `lib/notion-markdown/` with subdirectories
- [ ] **T003** [P] Update `package.json` dependencies - remove unused packages, keep core: @notionhq/client, marked, dotenv, vitest
- [ ] **T004** [P] Configure TypeScript for simplified structure in `tsconfig.json`
- [ ] **T005** [P] Create test structure: `tests/contract/`, `tests/integration/`, `tests/unit/`, `tests/fixtures/`

## Phase 3.2: Tests First (TDD) ⚠️ MUST COMPLETE BEFORE 3.3
**CRITICAL: These tests MUST be written and MUST FAIL before ANY implementation**

### Contract Tests
- [ ] **T006** [P] Contract test for sync endpoint in `tests/contract/sync-endpoint.test.ts`
- [ ] **T007** [P] Contract test for validate endpoint in `tests/contract/validate-endpoint.test.ts`

### Integration Tests  
- [ ] **T008** [P] Integration test: valid file + valid page → successful upload in `tests/integration/happy-path.test.ts`
- [ ] **T009** [P] Integration test: file validation errors in `tests/integration/file-errors.test.ts`
- [ ] **T010** [P] Integration test: Notion API errors in `tests/integration/notion-errors.test.ts`
- [ ] **T011** [P] Integration test: markdown conversion scenarios in `tests/integration/markdown-conversion.test.ts`

### Test Fixtures
- [ ] **T012** [P] Create test markdown files in `tests/fixtures/`: simple.md, complex.md, large.md, invalid.md, empty.md

## Phase 3.3: Core Implementation (ONLY after tests are failing)

### Entity Models
- [ ] **T013** [P] MarkdownFile entity model in `lib/notion-markdown/models/markdown-file.ts`
- [ ] **T014** [P] NotionPage entity model in `lib/notion-markdown/models/notion-page.ts`
- [ ] **T015** [P] NotionBlock entity model in `lib/notion-markdown/models/notion-block.ts`
- [ ] **T016** [P] ConversionMapping rules in `lib/notion-markdown/models/conversion-mapping.ts`
- [ ] **T017** [P] APIConfiguration model in `lib/notion-markdown/models/api-config.ts`

### Core Services
- [ ] **T018** File reader service in `lib/notion-markdown/services/file-reader.ts`
- [ ] **T019** Markdown parser service in `lib/notion-markdown/services/markdown-parser.ts`
- [ ] **T020** Notion client service in `lib/notion-markdown/services/notion-client.ts`
- [ ] **T021** Block converter service in `lib/notion-markdown/services/block-converter.ts`

### Main Sync Logic
- [ ] **T022** Core sync function in `lib/notion-markdown/sync/sync-engine.ts`
- [ ] **T023** Validation function in `lib/notion-markdown/sync/validator.ts`
- [ ] **T024** Main library entry point in `lib/notion-markdown/index.ts`

## Phase 3.4: CLI & Integration

- [ ] **T025** Simple CLI interface in `lib/notion-markdown/cli/index.ts`
- [ ] **T026** Error handling and user feedback in `lib/notion-markdown/utils/error-handler.ts`
- [ ] **T027** Configuration loading (.env) in `lib/notion-markdown/utils/config-loader.ts`
- [ ] **T028** Structured logging in `lib/notion-markdown/utils/logger.ts`

## Phase 3.5: Polish

- [ ] **T029** [P] Unit tests for all services in `tests/unit/services/`
- [ ] **T030** [P] Performance tests (<1s for typical files) in `tests/integration/performance.test.ts`
- [ ] **T031** [P] Update `README.md` with new simplified usage
- [ ] **T032** [P] Create `lib/notion-markdown/llms.txt` for AI context
- [ ] **T033** Manual testing with real Notion pages using `tests/fixtures/` files

## Dependencies

### Critical Dependencies (Must Respect)
- **Setup Phase** (T001-T005) → **Tests Phase** (T006-T012) → **Implementation Phase** (T013-T028) → **Polish Phase** (T029-T033)
- **T006-T012** MUST be completed and failing before ANY T013+ task
- **T013-T017** (models) before T018-T021 (services)  
- **T018-T021** (services) before T022-T024 (sync logic)
- **T022-T024** (core) before T025-T028 (CLI/integration)

### Internal Dependencies
- T002 (structure) blocks T003-T005 (config)
- T013-T017 (models) used by T018-T021 (services)
- T020 (notion-client) + T021 (converter) needed for T022 (sync-engine)
- T024 (index.ts) aggregates all previous core components

## Parallel Execution Examples

### Phase 3.2: All Tests Together
```bash
# Launch T006-T011 together (different test files):
Task: "Contract test for sync endpoint in tests/contract/sync-endpoint.test.ts"
Task: "Contract test for validate endpoint in tests/contract/validate-endpoint.test.ts"  
Task: "Integration test: happy path in tests/integration/happy-path.test.ts"
Task: "Integration test: file errors in tests/integration/file-errors.test.ts"
Task: "Integration test: Notion errors in tests/integration/notion-errors.test.ts"
Task: "Integration test: markdown conversion in tests/integration/markdown-conversion.test.ts"
```

### Phase 3.3: Model Creation
```bash
# Launch T013-T017 together (different model files):
Task: "MarkdownFile entity model in lib/notion-markdown/models/markdown-file.ts"
Task: "NotionPage entity model in lib/notion-markdown/models/notion-page.ts"
Task: "NotionBlock entity model in lib/notion-markdown/models/notion-block.ts"
Task: "ConversionMapping rules in lib/notion-markdown/models/conversion-mapping.ts"
Task: "APIConfiguration model in lib/notion-markdown/models/api-config.ts"
```

### Phase 3.5: Polish Tasks
```bash
# Launch T029, T030, T031, T032 together (different files):
Task: "Unit tests for services in tests/unit/services/"
Task: "Performance tests in tests/integration/performance.test.ts"
Task: "Update README.md with simplified usage"
Task: "Create lib/notion-markdown/llms.txt for AI context"
```

## File Structure After Completion

```
lib/notion-markdown/
├── index.ts                    # Main export (T024)
├── models/                     # Entity definitions (T013-T017)
│   ├── markdown-file.ts
│   ├── notion-page.ts
│   ├── notion-block.ts
│   ├── conversion-mapping.ts
│   └── api-config.ts
├── services/                   # Core services (T018-T021)
│   ├── file-reader.ts
│   ├── markdown-parser.ts
│   ├── notion-client.ts
│   └── block-converter.ts
├── sync/                       # Main logic (T022-T023)
│   ├── sync-engine.ts
│   └── validator.ts
├── cli/                        # CLI interface (T025)
│   └── index.ts
└── utils/                      # Utilities (T026-T028)
    ├── error-handler.ts
    ├── config-loader.ts
    └── logger.ts

tests/
├── contract/                   # API contract tests (T006-T007)
├── integration/                # End-to-end tests (T008-T011, T030)
├── unit/                       # Unit tests (T029)
└── fixtures/                   # Test data (T012)
```

## Notes
- **[P] tasks** = different files, can run in parallel
- **TDD ENFORCED**: T006-T012 must be written and failing before T013+
- **Commit after each task** to track progress
- **Real Notion API** required for integration tests (T008-T011)
- **Remove complexity**: This simplification removes 95% of existing codebase

## Task Generation Rules Applied

1. **From Contracts**: 2 endpoints → 2 contract tests (T006-T007)
2. **From Data Model**: 5 entities → 5 model tasks (T013-T017)  
3. **From Quickstart**: 4 scenarios → 4 integration tests (T008-T011)
4. **From Research**: Simplification strategy → cleanup tasks (T001-T002)

## Validation Checklist ✓

- ✅ All contracts have corresponding tests (T006-T007)
- ✅ All entities have model tasks (T013-T017)
- ✅ All tests come before implementation (T006-T012 before T013+)
- ✅ Parallel tasks truly independent ([P] markers verified)
- ✅ Each task specifies exact file path
- ✅ No [P] task modifies same file as another [P] task