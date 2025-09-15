# Implementation Plan: Simplify Project to Notion Markdown Upload Only

**Branch**: `001-sample-sample-api` | **Date**: 2025-09-13 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/001-sample-sample-api/spec.md`

## Execution Flow (/plan command scope)
```
1. Load feature spec from Input path
   → If not found: ERROR "No feature spec at {path}"
2. Fill Technical Context (scan for NEEDS CLARIFICATION)
   → Detect Project Type from context (web=frontend+backend, mobile=app+api)
   → Set Structure Decision based on project type
3. Evaluate Constitution Check section below
   → If violations exist: Document in Complexity Tracking
   → If no justification possible: ERROR "Simplify approach first"
   → Update Progress Tracking: Initial Constitution Check
4. Execute Phase 0 → research.md
   → If NEEDS CLARIFICATION remain: ERROR "Resolve unknowns"
5. Execute Phase 1 → contracts, data-model.md, quickstart.md, agent-specific template file (e.g., `CLAUDE.md` for Claude Code, `.github/copilot-instructions.md` for GitHub Copilot, or `GEMINI.md` for Gemini CLI).
6. Re-evaluate Constitution Check section
   → If new violations: Refactor design, return to Phase 1
   → Update Progress Tracking: Post-Design Constitution Check
7. Plan Phase 2 → Describe task generation approach (DO NOT create tasks.md)
8. STOP - Ready for /tasks command
```

**IMPORTANT**: The /plan command STOPS at step 7. Phases 2-4 are executed by other commands:
- Phase 2: /tasks command creates tasks.md
- Phase 3-4: Implementation execution (manual or via tools)

## Summary
Simplify the current project by retaining only the Notion markdown upload functionality. Remove all other features and reorganize the remaining logic into a focused `lib/notion-markdown/` structure. The goal is to synchronize a specified markdown file with a specified Notion page ID, leveraging existing upload/download test implementations as a foundation.

## Technical Context
**Language/Version**: TypeScript 5.0+ with Bun runtime  
**Primary Dependencies**: @notionhq/client (5.0.0), marked (16.2.1), dotenv (17.2.2)  
**Storage**: File system (markdown files), Notion API (remote storage)  
**Testing**: Vitest + Bun test (existing upload/download integration tests available)  
**Target Platform**: Node.js compatible environments, CLI tool  
**Project Type**: single (focused library with CLI interface)  
**Performance Goals**: <1s for typical markdown files, <3s for large files  
**Constraints**: Notion API rate limits, file size limitations, network dependent  
**Scale/Scope**: Individual markdown files, single-user CLI tool  
**User Approach**: 제안한 방식으로 문서 먼저 업데이트 - leverage existing upload/download tests as foundation

## Constitution Check
*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

**Simplicity**:
- Projects: 1 (notion-markdown library only) ✓
- Using framework directly? Yes (@notionhq/client, marked directly) ✓
- Single data model? Yes (MarkdownFile, NotionPage, simple entities) ✓
- Avoiding patterns? Yes (direct implementation, no unnecessary abstractions) ✓

**Architecture**:
- EVERY feature as library? Yes (lib/notion-markdown/ structure) ✓
- Libraries listed: notion-markdown (markdown ↔ Notion synchronization) ✓
- CLI per library: Yes (sync command with --help/--version/--format) ✓
- Library docs: Yes (llms.txt planned in lib/notion-markdown/) ✓

**Testing (NON-NEGOTIABLE)**:
- RED-GREEN-Refactor cycle enforced? Yes (tests must fail first) ✓
- Git commits show tests before implementation? Yes (commit after each task) ✓
- Order: Contract→Integration→E2E→Unit strictly followed? Yes (T006-T012 then T013+) ✓
- Real dependencies used? Yes (real Notion API, actual files) ✓
- Integration tests for: new libraries, contract changes, shared schemas? Yes ✓
- FORBIDDEN: Implementation before test, skipping RED phase ✓

**Observability**:
- Structured logging included? Yes (lib/notion-markdown/utils/logger.ts) ✓
- Frontend logs → backend? N/A (CLI tool) ✓
- Error context sufficient? Yes (comprehensive error handling) ✓

**Versioning**:
- Version number assigned? Yes (0.0.1 → 0.1.0) ✓
- BUILD increments on every change? Yes ✓
- Breaking changes handled? Yes (migration from current structure) ✓

## Project Structure

### Documentation (this feature)
```
specs/[###-feature]/
├── plan.md              # This file (/plan command output)
├── research.md          # Phase 0 output (/plan command)
├── data-model.md        # Phase 1 output (/plan command)
├── quickstart.md        # Phase 1 output (/plan command)
├── contracts/           # Phase 1 output (/plan command)
└── tasks.md             # Phase 2 output (/tasks command - NOT created by /plan)
```

### Source Code (repository root)
```
# Option 1: Single project (DEFAULT)
src/
├── models/
├── services/
├── cli/
└── lib/

tests/
├── contract/
├── integration/
└── unit/

# Option 2: Web application (when "frontend" + "backend" detected)
backend/
├── src/
│   ├── models/
│   ├── services/
│   └── api/
└── tests/

frontend/
├── src/
│   ├── components/
│   ├── pages/
│   └── services/
└── tests/

# Option 3: Mobile + API (when "iOS/Android" detected)
api/
└── [same as backend above]

ios/ or android/
└── [platform-specific structure]
```

**Structure Decision**: Option 1 (Single project) - CLI library tool focused on markdown ↔ Notion synchronization

## Phase 0: Outline & Research
1. **Extract unknowns from Technical Context** above:
   - For each NEEDS CLARIFICATION → research task
   - For each dependency → best practices task
   - For each integration → patterns task

2. **Generate and dispatch research agents**:
   ```
   For each unknown in Technical Context:
     Task: "Research {unknown} for {feature context}"
   For each technology choice:
     Task: "Find best practices for {tech} in {domain}"
   ```

3. **Consolidate findings** in `research.md` using format:
   - Decision: [what was chosen]
   - Rationale: [why chosen]
   - Alternatives considered: [what else evaluated]

**Output**: research.md with all NEEDS CLARIFICATION resolved

## Phase 1: Design & Contracts
*Prerequisites: research.md complete*

1. **Extract entities from feature spec** → `data-model.md`:
   - Entity name, fields, relationships
   - Validation rules from requirements
   - State transitions if applicable

2. **Generate API contracts** from functional requirements:
   - For each user action → endpoint
   - Use standard REST/GraphQL patterns
   - Output OpenAPI/GraphQL schema to `/contracts/`

3. **Generate contract tests** from contracts:
   - One test file per endpoint
   - Assert request/response schemas
   - Tests must fail (no implementation yet)

4. **Extract test scenarios** from user stories:
   - Each story → integration test scenario
   - Quickstart test = story validation steps

5. **Update agent file incrementally** (O(1) operation):
   - Run `/scripts/update-agent-context.sh [claude|gemini|copilot]` for your AI assistant
   - If exists: Add only NEW tech from current plan
   - Preserve manual additions between markers
   - Update recent changes (keep last 3)
   - Keep under 150 lines for token efficiency
   - Output to repository root

**Output**: data-model.md, /contracts/*, failing tests, quickstart.md, agent-specific file

## Phase 2: Task Planning Approach
*This section describes what the /tasks command will do - DO NOT execute during /plan*

**Task Generation Strategy**:
- Load existing `/specs/001-sample-sample-api/tasks.md` as template (already exists!)
- Generate tasks based on design artifacts created in Phase 1
- Leverage existing upload/download test patterns from analysis
- Each contract endpoint → contract test task [P]
- Each entity from data-model.md → model creation task [P] 
- Each quickstart scenario → integration test task
- Implementation tasks to make failing tests pass

**Specific Task Categories**:
1. **Setup Tasks** (T001-T005): Project cleanup, new lib/notion-markdown/ structure, dependencies
2. **Contract Tests** (T006-T007): /sync and /validate endpoint tests based on sync-api.yaml
3. **Integration Tests** (T008-T012): Based on quickstart.md scenarios + existing test patterns
4. **Entity Models** (T013-T017): Based on data-model.md entities
5. **Core Services** (T018-T021): File reader, markdown parser, Notion client, block converter
6. **Main Logic** (T022-T024): Sync engine, validator, library entry point
7. **CLI & Utils** (T025-T028): CLI interface, error handling, config, logging
8. **Polish** (T029-T033): Unit tests, performance tests, docs

**Ordering Strategy**:
- Strict TDD order: Tests (T006-T012) MUST be written and failing before implementation (T013+)
- Dependency order: Models (T013-T017) → Services (T018-T021) → Logic (T022-T024) → CLI (T025-T028)
- Mark [P] for parallel execution on independent files
- Sequential numbering T001-T033 with clear dependencies

**Leverage Existing Work**:
- Adapt `markdownUploadDownload.test.ts` patterns for new structure
- Extract `NotionMarkdownConverter` logic to new architecture
- Reuse API error handling from existing tests
- Apply simplification strategy from research.md

**Estimated Output**: 33 numbered, ordered tasks with clear TDD progression

**IMPORTANT**: This phase is executed by the /tasks command, NOT by /plan

## Phase 3+: Future Implementation
*These phases are beyond the scope of the /plan command*

**Phase 3**: Task execution (/tasks command creates tasks.md)  
**Phase 4**: Implementation (execute tasks.md following constitutional principles)  
**Phase 5**: Validation (run tests, execute quickstart.md, performance validation)

## Complexity Tracking
*Fill ONLY if Constitution Check has violations that must be justified*

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| [e.g., 4th project] | [current need] | [why 3 projects insufficient] |
| [e.g., Repository pattern] | [specific problem] | [why direct DB access insufficient] |


## Progress Tracking
*This checklist is updated during execution flow*

**Phase Status**:
- [x] Phase 0: Research complete (/plan command)
- [x] Phase 1: Design complete (/plan command)  
- [x] Phase 2: Task planning complete (/plan command - describe approach only)
- [ ] Phase 3: Tasks generated (/tasks command)
- [ ] Phase 4: Implementation complete
- [ ] Phase 5: Validation passed

**Gate Status**:
- [x] Initial Constitution Check: PASS
- [x] Post-Design Constitution Check: PASS
- [x] All NEEDS CLARIFICATION resolved
- [x] Complexity deviations documented (none required)

---
*Based on Constitution v2.1.1 - See `/memory/constitution.md`*