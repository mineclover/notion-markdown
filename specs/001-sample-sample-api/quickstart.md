# Quickstart: Notion Markdown Upload

**Feature**: Simplify Project to Notion Markdown Upload Only  
**Date**: 2025-09-13

## Overview

This quickstart guide validates the core user scenarios for synchronizing markdown files with Notion pages. Each scenario represents a critical path that must work correctly.

## Prerequisites

### Environment Setup
```bash
# 1. Set Notion API key (required)
export NOTION_API_KEY="secret_your_api_key_here"

# 2. Optional: Set default parent page ID
export NOTION_PARENT_PAGE_ID="12345678-1234-1234-1234-123456789abc"
```

### Test Files
```bash
# Create test directory
mkdir -p test-docs

# Create sample markdown file
cat > test-docs/sample.md << 'EOF'
# Sample Document

This is a test document for Notion sync.

## Features

- **Bold text** formatting
- *Italic text* formatting
- `Code snippets` inline

### Code Blocks

```typescript
function hello() {
  return "Hello, Notion!";
}
```

### Lists

1. First item
2. Second item
3. Third item

- Bullet point A
- Bullet point B
- Bullet point C

### Table

| Feature | Status | Notes |
|---------|--------|-------|
| Upload  | ✅ Ready | Core functionality |
| Sync    | ⏳ Planned | Future enhancement |

> This is a quote block for testing purposes.

---

*End of test document*
EOF
```

## Core Scenarios

### Scenario 1: Basic File Upload
**User Story**: As a developer, I want to upload a simple markdown file to a Notion page.

**Steps**:
```bash
# 1. Verify file exists
ls -la test-docs/sample.md

# 2. Execute sync command
npx notion-markdown sync test-docs/sample.md --page-id "your-page-id"

# Expected output:
# ✅ File validated: test-docs/sample.md (1.2KB)
# ✅ Page accessible: "Sample Document" 
# 📤 Converting markdown to Notion blocks...
# ✅ Upload complete: 12 blocks created in 1.2s
# 🔗 View page: https://notion.so/your-page-id
```

**Validation**:
- [ ] File is read without errors
- [ ] Page is accessible and writable
- [ ] Markdown converts to appropriate Notion blocks
- [ ] All formatting (bold, italic, code) is preserved
- [ ] Lists and tables render correctly
- [ ] Code blocks maintain syntax highlighting

### Scenario 2: File Validation Error Handling
**User Story**: As a developer, I want clear error messages when files don't exist.

**Steps**:
```bash
# 1. Try to sync non-existent file
npx notion-markdown sync nonexistent.md --page-id "your-page-id"

# Expected output:
# ❌ Error: FILE_NOT_FOUND
# ❌ The file 'nonexistent.md' does not exist or is not accessible
# 💡 Suggestion: Check the file path and permissions
```

**Validation**:
- [ ] Error is caught gracefully
- [ ] Error message is clear and actionable
- [ ] Process exits with non-zero code
- [ ] No partial uploads occur

### Scenario 3: Notion Page Validation
**User Story**: As a developer, I want to validate Notion page access before uploading.

**Steps**:
```bash
# 1. Test with invalid page ID
npx notion-markdown validate test-docs/sample.md --page-id "invalid-page-id"

# Expected output:
# ✅ File validation: test-docs/sample.md (readable, 1.2KB)
# ❌ Page validation: invalid-page-id (not accessible)
# ❌ Error: INVALID_PAGE_ID or UNAUTHORIZED
# 💡 Suggestion: Check page ID format and API key permissions

# 2. Test with valid parameters
npx notion-markdown validate test-docs/sample.md --page-id "your-page-id"

# Expected output:
# ✅ File validation: test-docs/sample.md (readable, 1.2KB)
# ✅ Page validation: "Sample Document" (accessible, writable)
# ✅ All parameters valid - ready for sync
```

**Validation**:
- [ ] File existence is checked
- [ ] File readability is verified
- [ ] Page ID format is validated
- [ ] Page accessibility is confirmed
- [ ] Write permissions are verified
- [ ] Validation completes without performing sync

### Scenario 4: Complex Markdown Elements
**User Story**: As a developer, I want complex markdown elements to convert correctly.

**Preparation**:
```bash
# Create complex markdown file
cat > test-docs/complex.md << 'EOF'
# Complex Document Test

## Nested Lists

1. First level
   - Nested bullet
   - Another nested bullet
     1. Deep nested number
     2. Another deep item
2. Back to first level

## Code with Language

```javascript
// This is a JavaScript example
const data = {
  name: "test",
  values: [1, 2, 3]
};

function process(input) {
  return input.map(x => x * 2);
}
```

## Multiple Tables

| Column A | Column B | Column C |
|----------|----------|----------|
| Value 1  | Value 2  | Value 3  |
| Data X   | Data Y   | Data Z   |

| Simple | Table |
|--------|--------|
| Row 1  | Content |
| Row 2  | More    |

## Mixed Content

This paragraph contains **bold**, *italic*, and `code` formatting.

> Quotes can contain **formatting** too.
> Multiple line quotes should work.

---

Final horizontal rule before end.
EOF
```

**Steps**:
```bash
# Sync complex file
npx notion-markdown sync test-docs/complex.md --page-id "your-page-id"

# Expected output should show successful block creation for all elements
```

**Validation**:
- [ ] Nested lists maintain hierarchy
- [ ] Code blocks preserve language highlighting
- [ ] Multiple tables render separately
- [ ] Mixed formatting in paragraphs works
- [ ] Quote blocks handle multi-line content
- [ ] Horizontal rules appear as dividers

### Scenario 5: Large File Handling
**User Story**: As a developer, I want to upload large markdown files efficiently.

**Preparation**:
```bash
# Create large test file (simulate real documentation)
cat > test-docs/large.md << 'EOF'
# Large Document Test

This file tests handling of larger markdown documents that might approach Notion's limits.

EOF

# Add multiple sections programmatically
for i in {1..20}; do
  cat >> test-docs/large.md << EOF

## Section $i

This is section number $i with some content.

### Subsection $i.1

- Item 1 for section $i
- Item 2 for section $i
- Item 3 for section $i

\`\`\`bash
echo "Code block in section $i"
ls -la /tmp/
\`\`\`

| Table | In Section $i |
|-------|---------------|
| Row 1 | Data $i.1     |
| Row 2 | Data $i.2     |

Regular paragraph with **formatting** in section $i.

EOF
done
```

**Steps**:
```bash
# Check file size
ls -lh test-docs/large.md

# Sync large file
npx notion-markdown sync test-docs/large.md --page-id "your-page-id" --verbose

# Expected output:
# ✅ File validated: test-docs/large.md (15.2KB)
# 📤 Processing 200+ blocks...
# ⏳ Upload progress: 50/200 blocks...
# ⏳ Upload progress: 100/200 blocks...
# ⏳ Upload progress: 150/200 blocks...
# ✅ Upload complete: 200 blocks created in 8.5s
```

**Validation**:
- [ ] Large files are processed without memory issues
- [ ] Progress is reported for long operations
- [ ] All sections and content are uploaded
- [ ] Performance remains acceptable (<10s for typical docs)
- [ ] No content truncation occurs

### Scenario 6: API Error Recovery
**User Story**: As a developer, I want the tool to handle API errors gracefully.

**Steps**:
```bash
# Test with invalid API key
NOTION_API_KEY="invalid_key" npx notion-markdown sync test-docs/sample.md --page-id "your-page-id"

# Expected output:
# ❌ Error: UNAUTHORIZED
# ❌ Invalid Notion API key
# 💡 Suggestion: Check NOTION_API_KEY environment variable

# Test rate limiting (if possible)
# This would require multiple rapid requests
```

**Validation**:
- [ ] Unauthorized errors are caught and explained
- [ ] Rate limiting is handled with retries
- [ ] Network errors provide helpful guidance
- [ ] API response errors include context
- [ ] No data corruption occurs on failure

## Success Criteria

### Functional Requirements
- ✅ All 6 scenarios complete successfully
- ✅ Error messages are clear and actionable
- ✅ File validation works correctly
- ✅ Page accessibility is verified
- ✅ Complex markdown elements convert properly
- ✅ Large files are handled efficiently
- ✅ API errors are handled gracefully

### Performance Requirements
- ✅ Small files (< 1KB): Upload in < 2 seconds
- ✅ Medium files (1-10KB): Upload in < 5 seconds
- ✅ Large files (10-100KB): Upload in < 15 seconds
- ✅ Validation operations: Complete in < 1 second

### User Experience Requirements
- ✅ Commands are intuitive and discoverable
- ✅ Progress is visible for long operations
- ✅ Success feedback includes useful links
- ✅ Error messages suggest next steps
- ✅ Help documentation is accessible

## Cleanup

```bash
# Clean up test files
rm -rf test-docs/

# Clean up any test pages in Notion manually
```

## Integration with Existing Tests

This quickstart leverages patterns from existing integration tests:
- File creation patterns from `markdownUploadDownload.test.ts`
- API error handling from `real-api-integration.test.ts`  
- Content validation from `notion-roundtrip.test.ts`

The scenarios above can be automated as integration tests following the TDD approach outlined in tasks.md.