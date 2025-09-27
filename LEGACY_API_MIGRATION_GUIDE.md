# Legacy API Migration Guide

## Overview

This guide provides step-by-step instructions for migrating from legacy API functions to the current API in the notion-markdown library.

## Breaking Changes Summary

The following legacy functions have been removed or replaced:

### 1. Upload Functions

#### Legacy (REMOVED)
```typescript
// ❌ REMOVED
import { uploadToDatabaseLegacy } from '@context-action/notion-markdown';

const result = await uploadToDatabaseLegacy(
  apiKey,
  databaseId,
  markdownFile,
  options
);
```

#### Current (RECOMMENDED)
```typescript
// ✅ CURRENT
import { uploadToDatabase } from '@context-action/notion-markdown';

const result = await uploadToDatabase({
  apiKey,
  databaseId,
  markdownFile,
  ...options
});
```

### 2. Type Definitions Migration

#### Legacy Types (REMOVED)
```typescript
// ❌ REMOVED - these types no longer exist
import type {
  SyncOptionsLegacy,
  SyncResultLegacy,
  ValidationResultLegacy
} from '@context-action/notion-markdown';
```

#### Current Types (RECOMMENDED)
```typescript
// ✅ CURRENT - use these types instead
import type {
  SyncOptions,
  SyncResult,
  ValidationResult
} from '@context-action/notion-markdown';
```

## Step-by-Step Migration

### Step 1: Update Imports

Replace legacy imports with current ones:

```diff
- import { uploadToDatabaseLegacy, SyncOptionsLegacy } from '@context-action/notion-markdown';
+ import { uploadToDatabase, SyncOptions } from '@context-action/notion-markdown';
```

### Step 2: Update Function Calls

#### uploadToDatabaseLegacy → uploadToDatabase

**Before:**
```typescript
const result = await uploadToDatabaseLegacy(
  process.env.NOTION_API_KEY,
  'database-id-here',
  markdownFile,
  {
    validateBeforeUpload: true,
    propertyMapping: {...}
  }
);
```

**After:**
```typescript
const result = await uploadToDatabase({
  apiKey: process.env.NOTION_API_KEY,
  databaseId: 'database-id-here',
  markdownFile,
  options: {
    validateBeforeUpload: true,
    propertyMapping: {...}
  }
});
```

### Step 3: Update Type Annotations

Replace legacy type annotations:

```diff
- function processResults(result: SyncResultLegacy): void {
+ function processResults(result: SyncResult): void {
    // Implementation remains the same
    console.log(result.success, result.errors);
  }
```

### Step 4: Update Configuration Objects

The new API uses object-based parameters instead of positional arguments:

```diff
- // Legacy: positional arguments
- await uploadToDatabaseLegacy(apiKey, databaseId, file, options);

+ // Current: object-based parameters
+ await uploadToDatabase({
+   apiKey,
+   databaseId,
+   markdownFile: file,
+   options
+ });
```

## API Compatibility

### Type Aliases (Temporary Backward Compatibility)

For a limited transition period, type aliases are available:

```typescript
// These aliases exist temporarily but will be removed in v1.0
export type SyncOptionsLegacy = SyncOptions;
export type SyncResultLegacy = SyncResult;
export type ValidationResultLegacy = ValidationResult;
```

**⚠️ Warning:** These aliases will be removed in the next major version. Migrate to the current types immediately.

## Migration Checklist

- [ ] **Replace Legacy Functions**
  - [ ] Replace `uploadToDatabaseLegacy` with `uploadToDatabase`
  - [ ] Update function call signatures to use object parameters

- [ ] **Update Type Imports**
  - [ ] Replace `SyncOptionsLegacy` with `SyncOptions`
  - [ ] Replace `SyncResultLegacy` with `SyncResult`
  - [ ] Replace `ValidationResultLegacy` with `ValidationResult`

- [ ] **Update Documentation**
  - [ ] Update code comments referencing legacy functions
  - [ ] Update README and documentation files
  - [ ] Update example code and tutorials

- [ ] **Test Migration**
  - [ ] Run existing tests to ensure functionality is preserved
  - [ ] Update test code to use new API
  - [ ] Verify error handling works correctly

## Common Migration Issues

### Issue 1: Parameter Order Changed

**Problem:** Legacy functions used positional parameters, new API uses object parameters.

**Solution:** Wrap parameters in an object as shown in Step 4 above.

### Issue 2: Missing Type Definitions

**Problem:** TypeScript errors about missing legacy types.

**Solution:** Update import statements to use current types (see Step 3).

### Issue 3: Async/Await Behavior

**Problem:** Different promise handling or error structures.

**Solution:** The API behavior remains the same, only the function signatures changed.

## Getting Help

If you encounter issues during migration:

1. **Check the Examples:** Review the current examples in the repository
2. **Run Tests:** Ensure your migration doesn't break existing functionality
3. **Review Type Definitions:** Use TypeScript's intellisense to explore available options
4. **Read Documentation:** Check the latest API documentation

## Timeline

- **v0.2.0**: Legacy APIs marked as deprecated (current)
- **v0.3.0**: Legacy function implementations removed (planned)
- **v1.0.0**: Legacy type aliases removed (planned)

## Support

For migration support, please:
- Review this guide thoroughly
- Check existing issues in the GitHub repository
- Create a new issue if you encounter migration problems not covered here

---

*Last updated: September 2025*
*Library version: 0.2.0*