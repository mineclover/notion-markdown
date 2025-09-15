# Contract Tests

API contract tests that validate the public interface and behavior of the notion-markdown library.

These tests ensure:
- API endpoints maintain their expected contract
- Input/output validation works correctly
- Error handling follows the specified patterns
- Breaking changes are caught before release

## Test Files
- `sync-endpoint.test.ts` - Tests for markdown synchronization API
- `validate-endpoint.test.ts` - Tests for validation endpoint API (TDD - currently failing as expected)

## TDD Approach
Contract tests are designed to **FAIL INITIALLY** following Test-Driven Development principles. They define the expected API behavior and must be implemented to make them pass. This ensures that:

1. **Clear Requirements**: Tests document exactly what the API should do
2. **Interface Compliance**: Implementation must match the expected contract
3. **Error Handling**: Proper error structures and codes are defined
4. **Validation Logic**: All validation scenarios are specified before implementation

**Status**: `validate-endpoint.test.ts` currently has 10/17 tests failing, which is expected until the validation implementation is complete.