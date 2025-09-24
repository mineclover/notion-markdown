# Suggested Commands

## Development Commands
- `npm run build` - Build the project with Rollup
- `npm run dev` - Build in watch mode
- `npm run clean` - Clean dist directory
- `npm start` - Run the CLI

## Quality Commands
- `npm run typecheck` - Type check without emitting files
- `npm run lint` - Run ESLint on lib/ and tests/
- `npm run lint:fix` - Run ESLint with auto-fix
- `npm run quality` - Run typecheck + lint + unit tests

## Testing Commands
- `npm run test` - Run vitest in watch mode
- `npm run test:unit` - Run unit tests only
- `npm run test:integration` - Run integration tests
- `npm run test:contract` - Run contract tests
- `npm run test:models` - Run model tests specifically
- `npm run test:services` - Run service tests specifically

## CLI Commands (after build)
- `npm start upload-to-database` - Upload markdown to database
- `npm start validate-database` - Validate frontmatter against database schema
- `npm start inspect-database` - Display database schema information
- `npm start generate-test-data` - Generate test markdown files

## System Commands (Darwin)
- `find . -name "*.ts" -type f` - Find TypeScript files
- `grep -r "pattern" lib/` - Search for patterns in source
- `ls -la` - List files with permissions
- `cd path/to/directory` - Change directory