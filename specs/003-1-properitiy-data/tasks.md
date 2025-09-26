# Tasks: Database Schema Synchronization & Backup System

**Input**: Design documents from `/specs/003-1-properitiy-data/`
**Prerequisites**: plan.md ✅, research.md ✅, data-model.md ✅, contracts/ ✅

## Execution Flow Summary
1. ✅ Loaded plan.md - TypeScript 5.0+, extending existing library structure
2. ✅ Loaded data-model.md - 5 core entities (Schema, DataSource, BackupRecord, SyncStatus, PropertyMapping)
3. ✅ Loaded contracts/ - 2 services (backup-service.yaml, sync-service.yaml)
4. ✅ Generated tasks by category: Setup, Tests First (TDD), Core Implementation, Integration, Polish

## Path Convention
Following single project structure from plan.md:
- **Models**: `lib/notion-markdown/core/models/`
- **Services**: `lib/notion-markdown/services/sync/` and `lib/notion-markdown/services/backup/`
- **CLI**: `lib/notion-markdown/cli/`
- **Tests**: `tests/contract/`, `tests/integration/`, `tests/unit/`

## Phase 3.1: Setup
- [ ] T001 Create backup service directory structure at `lib/notion-markdown/services/backup/`
- [ ] T002 Create sync service directory structure at `lib/notion-markdown/services/sync/`
- [ ] T003 [P] Configure TypeScript types for Notion API property mapping

## Phase 3.2: Tests First (TDD) ⚠️ MUST COMPLETE BEFORE 3.3
**CRITICAL: These tests MUST be written and MUST FAIL before ANY implementation**

### Contract Tests [P] - All Parallel
- [ ] T004 [P] Contract test POST /backup/schema in `tests/contract/backup-service-create.test.ts`
- [ ] T005 [P] Contract test GET /backup/schema/{compositeKey} in `tests/contract/backup-service-get.test.ts`
- [ ] T006 [P] Contract test DELETE /backup/schema/{compositeKey} in `tests/contract/backup-service-delete.test.ts`
- [ ] T007 [P] Contract test POST /backup/verify/{compositeKey} in `tests/contract/backup-service-verify.test.ts`
- [ ] T008 [P] Contract test POST /sync/initiate in `tests/contract/sync-service-initiate.test.ts`
- [ ] T009 [P] Contract test GET /sync/status/{syncId} in `tests/contract/sync-service-status.test.ts`
- [ ] T010 [P] Contract test POST /sync/schemas/exists in `tests/contract/sync-service-exists.test.ts`
- [ ] T011 [P] Contract test PUT /sync/schemas/{compositeKey} in `tests/contract/sync-service-update.test.ts`
- [ ] T012 [P] Contract test GET /sync/operations in `tests/contract/sync-service-list.test.ts`

### Integration Tests [P] - All Parallel
- [ ] T013 [P] Integration test basic schema backup & sync flow in `tests/integration/basic-backup-sync.test.ts`
- [ ] T014 [P] Integration test multi-data source schema management in `tests/integration/multi-datasource.test.ts`
- [ ] T015 [P] Integration test user-initiated sync with auto-backup in `tests/integration/user-sync-autobackup.test.ts`
- [ ] T016 [P] Integration test property type mapping validation in `tests/integration/property-mapping.test.ts`
- [ ] T017 [P] Integration test error handling edge cases in `tests/integration/error-handling.test.ts`
- [ ] T018 [P] Integration test CLI command execution in `tests/integration/cli-commands.test.ts`

## Phase 3.3: Core Implementation (ONLY after tests are failing)

### Data Models [P] - All Parallel
- [ ] T019 [P] Schema model in `lib/notion-markdown/core/models/Schema.ts`
- [ ] T020 [P] DataSource model in `lib/notion-markdown/core/models/DataSource.ts`
- [ ] T021 [P] BackupRecord model in `lib/notion-markdown/core/models/BackupRecord.ts`
- [ ] T022 [P] SyncStatus model in `lib/notion-markdown/core/models/SyncStatus.ts`
- [ ] T023 [P] PropertyMapping model in `lib/notion-markdown/core/models/PropertyMapping.ts`
- [ ] T024 [P] Supporting enums (SyncStatusEnum, DependencyCategoryEnum) in `lib/notion-markdown/core/models/sync-enums.ts`
- [ ] T025 [P] BackupMetadata interface in `lib/notion-markdown/core/models/BackupMetadata.ts`

### Core Services - Sequential within service, parallel between services
- [ ] T026 [P] BackupManager service in `lib/notion-markdown/services/backup/BackupManager.ts`
- [ ] T027 BackupManager.createBackup method implementation
- [ ] T028 BackupManager.getBackup method implementation
- [ ] T029 BackupManager.deleteBackup method implementation
- [ ] T030 BackupManager.verifyIntegrity method implementation
- [ ] T031 BackupManager.checkExists method implementation

- [ ] T032 [P] SyncStatusTracker service in `lib/notion-markdown/services/sync/SyncStatusTracker.ts`
- [ ] T033 SyncStatusTracker.initiate method implementation
- [ ] T034 SyncStatusTracker.getStatus method implementation
- [ ] T035 SyncStatusTracker.updateStatus method implementation
- [ ] T036 SyncStatusTracker.listOperations method implementation
- [ ] T037 SyncStatusTracker.checkSchemaExists method implementation

- [ ] T038 [P] PropertyMapper service in `lib/notion-markdown/services/backup/PropertyMapper.ts`
- [ ] T039 PropertyMapper.mapProperties method implementation
- [ ] T040 PropertyMapper direct Notion API property handling
- [ ] T041 PropertyMapper dependency categorization logic

### CLI Commands [P] - All Parallel
- [ ] T042 [P] CLI backup-schema command in `lib/notion-markdown/cli/BackupSchemaCommand.ts`
- [ ] T043 [P] CLI check-schema-exists command in `lib/notion-markdown/cli/CheckSchemaExistsCommand.ts`
- [ ] T044 [P] CLI sync-check command in `lib/notion-markdown/cli/SyncCheckCommand.ts`
- [ ] T045 [P] CLI list-sync-operations command in `lib/notion-markdown/cli/ListSyncOperationsCommand.ts`
- [ ] T046 [P] CLI verify-backup command in `lib/notion-markdown/cli/VerifyBackupCommand.ts`

### Core Implementation Integration
- [ ] T047 Integrate BackupManager with existing DatabaseService
- [ ] T048 Integrate SyncStatusTracker with existing validation system
- [ ] T049 Add composite key generation utilities
- [ ] T050 Add checksum generation and verification utilities
- [ ] T051 Integrate CLI commands with main CLI index

## Phase 3.4: Integration
- [ ] T052 Connect services to existing SmartRetryManager for reliability
- [ ] T053 Integrate with existing error handling patterns
- [ ] T054 Add structured logging for backup and sync operations
- [ ] T055 Memory cache management for large schema sets
- [ ] T056 Rate limiting integration with Notion API calls

## Phase 3.5: Polish

### Unit Tests [P] - All Parallel
- [ ] T057 [P] Unit tests for composite key generation in `tests/unit/utils/composite-key.test.ts`
- [ ] T058 [P] Unit tests for checksum validation in `tests/unit/utils/checksum.test.ts`
- [ ] T059 [P] Unit tests for Schema model validation in `tests/unit/models/Schema.test.ts`
- [ ] T060 [P] Unit tests for BackupManager core logic in `tests/unit/services/BackupManager.test.ts`
- [ ] T061 [P] Unit tests for SyncStatusTracker core logic in `tests/unit/services/SyncStatusTracker.test.ts`
- [ ] T062 [P] Unit tests for PropertyMapper logic in `tests/unit/services/PropertyMapper.test.ts`

### Performance & Documentation [P] - All Parallel
- [ ] T063 [P] Performance tests - backup creation <2s for typical schema
- [ ] T064 [P] Performance tests - memory usage <50MB for 1000 schemas
- [ ] T065 [P] Update library exports in `lib/notion-markdown/index.ts`
- [ ] T066 [P] Update CLI help documentation
- [ ] T067 [P] Execute quickstart.md validation scenarios

### Final Validation
- [ ] T068 Run full test suite (contract + integration + unit)
- [ ] T069 Verify backward compatibility with existing features
- [ ] T070 Execute comprehensive error handling validation

## Dependencies

### Setup Dependencies
- T001, T002, T003 must complete before any tests

### Test Dependencies (TDD Critical)
- All T004-T018 (Tests First) MUST complete and FAIL before T019-T051 (Implementation)
- Tests verify failure with clear error messages about missing implementation

### Implementation Dependencies
- **Models first**: T019-T025 before any service implementation
- **Service core**: T026, T032, T038 before their respective method implementations
- **Method sequences**:
  - T026 → T027-T031 (BackupManager methods)
  - T032 → T033-T037 (SyncStatusTracker methods)
  - T038 → T039-T041 (PropertyMapper methods)
- **Integration**: T047-T051 after all core services complete

### Polish Dependencies
- All implementation (T019-T056) before unit tests (T057-T062)
- Performance tests (T063-T064) after integration complete
- Final validation (T068-T070) after all other tasks

## Parallel Execution Examples

### Phase 3.2: Contract Tests (Launch Together)
```bash
# All contract tests can run in parallel - different files, no dependencies
Task: "Contract test POST /backup/schema in tests/contract/backup-service-create.test.ts"
Task: "Contract test GET /backup/schema/{compositeKey} in tests/contract/backup-service-get.test.ts"
Task: "Contract test DELETE /backup/schema/{compositeKey} in tests/contract/backup-service-delete.test.ts"
Task: "Contract test POST /backup/verify/{compositeKey} in tests/contract/backup-service-verify.test.ts"
Task: "Contract test POST /sync/initiate in tests/contract/sync-service-initiate.test.ts"
```

### Phase 3.2: Integration Tests (Launch Together)
```bash
# All integration tests can run in parallel - different files, test different scenarios
Task: "Integration test basic schema backup & sync flow in tests/integration/basic-backup-sync.test.ts"
Task: "Integration test multi-data source schema management in tests/integration/multi-datasource.test.ts"
Task: "Integration test user-initiated sync with auto-backup in tests/integration/user-sync-autobackup.test.ts"
Task: "Integration test property type mapping validation in tests/integration/property-mapping.test.ts"
Task: "Integration test error handling edge cases in tests/integration/error-handling.test.ts"
```

### Phase 3.3: Data Models (Launch Together)
```bash
# All model files can be created in parallel - independent TypeScript files
Task: "Schema model in lib/notion-markdown/core/models/Schema.ts"
Task: "DataSource model in lib/notion-markdown/core/models/DataSource.ts"
Task: "BackupRecord model in lib/notion-markdown/core/models/BackupRecord.ts"
Task: "SyncStatus model in lib/notion-markdown/core/models/SyncStatus.ts"
Task: "PropertyMapping model in lib/notion-markdown/core/models/PropertyMapping.ts"
```

### Phase 3.3: CLI Commands (Launch Together)
```bash
# All CLI command files can be created in parallel - independent command implementations
Task: "CLI backup-schema command in lib/notion-markdown/cli/BackupSchemaCommand.ts"
Task: "CLI check-schema-exists command in lib/notion-markdown/cli/CheckSchemaExistsCommand.ts"
Task: "CLI sync-check command in lib/notion-markdown/cli/SyncCheckCommand.ts"
Task: "CLI list-sync-operations command in lib/notion-markdown/cli/ListSyncOperationsCommand.ts"
Task: "CLI verify-backup command in lib/notion-markdown/cli/VerifyBackupCommand.ts"
```

## Notes
- **[P] tasks** = Different files, no dependencies, can run in parallel
- **TDD Critical**: All tests (T004-T018) must be written and FAIL before implementation starts
- **Verify test failures** with clear error messages about missing classes/methods
- **Commit after each task** for clean git history
- **File paths are exact** - no ambiguity about where code goes

## Task Generation Rules Applied
1. **From Contracts**: 9 contract tests (T004-T012) from 2 YAML files
2. **From Data Model**: 7 model tasks (T019-T025) from 5 entities + 2 supporting types
3. **From User Stories**: 6 integration tests (T013-T018) from quickstart scenarios
4. **Setup → Tests → Models → Services → CLI → Integration → Polish** ordering maintained
5. **Parallel marking**: Different files marked [P], same file sequential

## Validation Checklist ✅
- [x] All contracts have corresponding tests (T004-T012)
- [x] All entities have model tasks (T019-T025)
- [x] All tests come before implementation (T004-T018 before T019+)
- [x] Parallel tasks truly independent (verified file paths)
- [x] Each task specifies exact file path
- [x] No [P] task modifies same file as another [P] task

---

**Total Tasks**: 70
**Parallel-capable Tasks**: 43 (61%)
**Estimated Timeline**: 15-20 development days following TDD methodology