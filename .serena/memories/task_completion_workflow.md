# Task Completion Workflow

## Before Submitting Changes
1. **Type Check**: `npm run typecheck` - Ensure no TypeScript errors
2. **Lint**: `npm run lint` - Fix all linting issues with `npm run lint:fix`
3. **Test**: `npm run test:unit` - Ensure unit tests pass
4. **Quality Gate**: `npm run quality` - Run all quality checks together

## For Major Changes
1. **Integration Tests**: `npm run test:integration` - Test with real APIs
2. **Contract Tests**: `npm run test:contract` - Validate API contracts
3. **Build**: `npm run build` - Ensure build succeeds

## Git Workflow
- Check `git status` before committing
- Use clear, descriptive commit messages
- Follow conventional commit format when possible

## Common Issues
- **ESLint Errors**: Use `npm run lint:fix` for auto-fixable issues
- **Type Errors**: Check imports and type definitions
- **Test Failures**: Ensure environment variables are set for integration tests
- **Build Issues**: Check TypeScript configuration and dependencies