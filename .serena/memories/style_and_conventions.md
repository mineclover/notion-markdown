# Style and Conventions

## Code Style
- **TypeScript**: ES modules with strict typing
- **Naming**: camelCase for variables/functions, PascalCase for classes/types
- **Architecture**: Clean architecture with separation of concerns
- **Error Handling**: Typed error objects with context and actionable suggestions

## ESLint Configuration
- Uses @typescript-eslint parser and plugin
- Allows explicit `any` during development
- Disables unused variable warnings (too many false positives)
- Enforces `prefer-const` and `no-var`
- Console logging allowed

## File Organization
- Models in `core/models/` - Data structures and types
- Services in `services/` - Business logic organized by domain
- CLI commands in `cli/` - Command implementations
- Adapters in `adapters/` - External API integrations
- Tests mirror source structure in separate directories

## Development Patterns
- **TDD**: Tests before implementation
- **Extend existing patterns** rather than creating new ones
- **Maintain backward compatibility** with existing functionality
- **Validate early** with comprehensive error checking
- **Provide clear feedback** with actionable error messages