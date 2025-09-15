# Tasks: Database Page Creation and Synchronization

**Input**: Design documents from `/specs/002-https-www-notion/`
**Prerequisites**: plan.md (required), research.md, data-model.md, contracts/

## Execution Flow (main)
```
1. Load plan.md from feature directory ✅
   → Tech stack: TypeScript/JavaScript, @notionhq/client, vitest
   → Structure: Single project extending existing library
2. Load optional design documents: ✅
   → data-model.md: 6 entities → model tasks
   → contracts/: 2 files → contract test tasks
   → quickstart.md: 8 scenarios → integration tests
3. Generate tasks by category:
   → Setup: TypeScript, dependencies, linting
   → Tests: contract tests, integration tests
   → Core: models, services, CLI commands
   → Integration: validation, error handling
   → Polish: unit tests, performance, docs
4. Apply task rules:
   → Different files = mark [P] for parallel
   → Same file = sequential (no [P])
   → Tests before implementation (TDD)
5. Number tasks sequentially (T001, T002...)
6. Generate dependency graph
7. Create parallel execution examples
8. Validate task completeness ✅
   → All contracts have tests ✅
   → All entities have models ✅
   → All CLI commands implemented ✅
9. Return: SUCCESS (tasks ready for execution)
```

## Format: `[ID] [P?] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- Include exact file paths in descriptions

## Path Conventions
- **Single project**: `lib/`, `tests/` at repository root
- Extending existing notion-markdown library structure

## Phase 3.1: Setup

- [ ] T001 Create database upload extension structure in lib/notion-markdown/
- [ ] T002 Add frontmatter parsing dependencies (js-yaml) to package.json
- [ ] T003 [P] Configure TypeScript types for database entities in lib/notion-markdown/models/

## Phase 3.2: Tests First (TDD) ⚠️ MUST COMPLETE BEFORE 3.3
**CRITICAL: These tests MUST be written and MUST FAIL before ANY implementation**

### Contract Tests
- [ ] T004 [P] Contract test POST /database/upload in tests/contract/database-upload-api.test.js
- [ ] T005 [P] Contract test GET /database/{databaseId}/schema in tests/contract/database-schema-api.test.js
- [ ] T006 [P] Contract test POST /database/validate in tests/contract/database-validate-api.test.js
- [ ] T007 [P] CLI contract test upload-to-database command in tests/contract/cli-upload-database.test.js
- [ ] T008 [P] CLI contract test validate-database command in tests/contract/cli-validate-database.test.js
- [ ] T009 [P] CLI contract test inspect-database command in tests/contract/cli-inspect-database.test.js
- [ ] T010 [P] CLI contract test generate-test-data command in tests/contract/cli-generate-test-data.test.js

### Integration Tests (from quickstart scenarios)
- [ ] T011 [P] Integration test database schema inspection in tests/integration/database-schema-inspection.test.js
- [ ] T012 [P] Integration test test file generation in tests/integration/test-file-generation.test.js
- [ ] T013 [P] Integration test frontmatter validation success in tests/integration/frontmatter-validation-success.test.js
- [ ] T014 [P] Integration test frontmatter validation failure in tests/integration/frontmatter-validation-failure.test.js
- [ ] T015 [P] Integration test dry run upload preview in tests/integration/dry-run-upload.test.js
- [ ] T016 [P] Integration test successful database upload in tests/integration/database-upload-success.test.js
- [ ] T017 [P] Integration test error handling scenarios in tests/integration/database-upload-errors.test.js
- [ ] T018 [P] Integration test JSON output format in tests/integration/json-output-format.test.js

## Phase 3.3: Core Implementation (ONLY after tests are failing)

### Data Models
- [ ] T019 [P] DatabasePage model in lib/notion-markdown/models/DatabasePage.js
- [ ] T020 [P] FrontmatterProperties model in lib/notion-markdown/models/FrontmatterProperties.js
- [ ] T021 [P] PropertyValue model in lib/notion-markdown/models/PropertyValue.js
- [ ] T022 [P] DatabaseSchema model in lib/notion-markdown/models/DatabaseSchema.js
- [ ] T023 [P] TestMarkdownFile model in lib/notion-markdown/models/TestMarkdownFile.js
- [ ] T024 [P] DatabaseValidationError model in lib/notion-markdown/models/DatabaseValidationError.js

### Services
- [ ] T025 DatabaseService extending NotionClientService in lib/notion-markdown/services/DatabaseService.js
- [ ] T026 FrontmatterParser extending MarkdownParserService in lib/notion-markdown/services/FrontmatterParser.js
- [ ] T027 DatabaseValidator extending existing Validator in lib/notion-markdown/services/DatabaseValidator.js
- [ ] T028 [P] PropertyTypeMapper service in lib/notion-markdown/services/PropertyTypeMapper.js
- [ ] T029 [P] SchemaIntrospectionService in lib/notion-markdown/services/SchemaIntrospectionService.js

### CLI Commands
- [ ] T030 upload-to-database CLI command in lib/notion-markdown/cli/UploadToDatabaseCommand.js
- [ ] T031 validate-database CLI command in lib/notion-markdown/cli/ValidateDatabaseCommand.js
- [ ] T032 inspect-database CLI command in lib/notion-markdown/cli/InspectDatabaseCommand.js
- [ ] T033 generate-test-data CLI command in lib/notion-markdown/cli/GenerateTestDataCommand.js

### Core Upload Logic
- [ ] T034 Database upload request handling in DatabaseService
- [ ] T035 Property type mapping and validation in PropertyTypeMapper
- [ ] T036 Frontmatter parsing and extraction in FrontmatterParser
- [ ] T037 Error handling and user feedback in DatabaseValidator

## Phase 3.4: Integration

- [ ] T038 Connect DatabaseService to existing NotionClient infrastructure
- [ ] T039 Integrate FrontmatterParser with existing MarkdownParser
- [ ] T040 Add database validation to existing CLI error handling
- [ ] T041 Update main CLI entry point to include database commands
- [ ] T042 Add database operation logging and monitoring

## Phase 3.5: Polish

- [ ] T043 [P] Unit tests for PropertyTypeMapper in tests/unit/PropertyTypeMapper.test.js
- [ ] T044 [P] Unit tests for DatabaseValidator in tests/unit/DatabaseValidator.test.js
- [ ] T045 [P] Unit tests for FrontmatterParser in tests/unit/FrontmatterParser.test.js
- [ ] T046 [P] Unit tests for SchemaIntrospectionService in tests/unit/SchemaIntrospectionService.test.js
- [ ] T047 Performance tests for database operations (<2s for upload)
- [ ] T048 [P] Update README.md with database upload documentation
- [ ] T049 [P] Update CLAUDE.md with implementation details
- [ ] T050 Code cleanup and refactoring for consistency
- [ ] T051 Run quickstart.md validation scenarios

## Dependencies

### Critical Path
- Setup (T001-T003) before all tests
- Contract tests (T004-T010) before any implementation
- Integration tests (T011-T018) before any implementation
- Models (T019-T024) before Services (T025-T029)
- Services before CLI commands (T030-T033)
- Core implementation (T034-T037) before integration (T038-T042)
- Integration before polish (T043-T051)

### Specific Dependencies
- T019-T024 block T025-T029 (models before services)
- T025-T027 block T030-T033 (services before CLI)
- T025 blocks T034, T038 (DatabaseService needed for upload logic)
- T026 blocks T036 (FrontmatterParser needed)
- T027 blocks T035, T040 (DatabaseValidator needed)
- T041 blocks T042 (CLI integration before logging)

## Parallel Example

### Phase 3.2 Contract Tests (can run together):
```
Task: "Contract test POST /database/upload in tests/contract/database-upload-api.test.js"
Task: "Contract test GET /database/{databaseId}/schema in tests/contract/database-schema-api.test.js"
Task: "Contract test POST /database/validate in tests/contract/database-validate-api.test.js"
Task: "CLI contract test upload-to-database command in tests/contract/cli-upload-database.test.js"
```

### Phase 3.2 Integration Tests (can run together):
```
Task: "Integration test database schema inspection in tests/integration/database-schema-inspection.test.js"
Task: "Integration test test file generation in tests/integration/test-file-generation.test.js"
Task: "Integration test frontmatter validation success in tests/integration/frontmatter-validation-success.test.js"
Task: "Integration test dry run upload preview in tests/integration/dry-run-upload.test.js"
```

### Phase 3.3 Data Models (can run together):
```
Task: "DatabasePage model in lib/notion-markdown/models/DatabasePage.js"
Task: "FrontmatterProperties model in lib/notion-markdown/models/FrontmatterProperties.js"
Task: "PropertyValue model in lib/notion-markdown/models/PropertyValue.js"
Task: "DatabaseSchema model in lib/notion-markdown/models/DatabaseSchema.js"
```

## Notes

- [P] tasks = different files, no dependencies
- Verify all tests fail before implementing (RED phase of TDD)
- Commit after each task completion
- Maintain compatibility with existing library architecture
- Follow existing TypeScript patterns and error handling
- Use existing test fixtures and patterns where possible

## Task Generation Rules
*Applied during execution*

1. **From Contracts**:
   - database-upload-api.yaml → 3 contract tests [P]
   - cli-commands.md → 4 CLI contract tests [P]

2. **From Data Model**:
   - 6 entities → 6 model creation tasks [P]
   - Services → 5 service implementation tasks

3. **From Quickstart Scenarios**:
   - 8 user workflows → 8 integration tests [P]
   - CLI scenarios → CLI command implementation

4. **Ordering**:
   - Setup → Tests → Models → Services → CLI → Integration → Polish
   - TDD enforced: All tests before any implementation

## Validation Checklist
*GATE: Checked before execution*

- [x] All contracts have corresponding tests (7 contract tests for API + CLI)
- [x] All entities have model tasks (6 models from data-model.md)
- [x] All tests come before implementation (Phase 3.2 before 3.3)
- [x] Parallel tasks truly independent (different files, marked [P])
- [x] Each task specifies exact file path
- [x] No task modifies same file as another [P] task
- [x] All quickstart scenarios covered in integration tests
- [x] CLI commands match contract specifications