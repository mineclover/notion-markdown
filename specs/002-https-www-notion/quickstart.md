# Quickstart: Database Page Upload

This guide walks through the complete workflow of uploading markdown files to a Notion database with frontmatter properties.

## Prerequisites

1. **Notion Integration**: Create a Notion integration at https://www.notion.so/my-integrations
2. **Database Access**: Share your target database with the integration
3. **API Key**: Get your integration's API key
4. **Environment**: Set up your `.env` file with `NOTION_API_KEY=your_key`

## Step 1: Inspect Target Database

First, examine the database schema to understand available properties:

```bash
notion-markdown inspect-database 26d48583746080d68428d0656175b5b8
```

**Expected Output:**
```
Database: Test Database
ID: 26d48583746080d68428d0656175b5b8

Properties:
┌─────────────┬─────────────┬──────────┬─────────────────────┐
│ Name        │ Type        │ Required │ Options             │
├─────────────┼─────────────┼──────────┼─────────────────────┤
│ Name        │ title       │ Yes      │                     │
│ Status      │ select      │ Yes      │ Not Started, In Pr… │
│ Priority    │ select      │ No       │ Low, Medium, High   │
│ Due Date    │ date        │ No       │                     │
│ Tags        │ multi_select│ No       │ urgent, test, docs  │
│ Completed   │ checkbox    │ No       │                     │
└─────────────┴─────────────┴──────────┴─────────────────────┘
```

## Step 2: Create Test Markdown Files

Generate test files to validate the functionality:

```bash
notion-markdown generate-test-data 26d48583746080d68428d0656175b5b8 ./test-data
```

**Expected Output:**
```
✅ Generated 5 test files in ./test-data/
Files created:
  - valid-page-1.md (valid properties)
  - valid-page-2.md (valid properties)
  - missing-required.md (missing required properties)
  - invalid-types.md (invalid property types)
  - unknown-properties.md (unknown properties)
```

## Step 3: Examine Generated Test File

Look at a generated test file to understand the frontmatter format:

```bash
cat ./test-data/valid-page-1.md
```

**Expected Content:**
```markdown
---
title: "Test Page 1"
status: "In Progress"
priority: "High"
due_date: "2025-12-31"
tags: ["urgent", "test"]
completed: false
---

# Test Page 1

This is a test page created for database upload validation.

## Features to Test

- Frontmatter property mapping
- Database property type validation
- Content upload and formatting
- Error handling for invalid properties

## Test Checklist

- [ ] Properties are correctly parsed from frontmatter
- [ ] Page is created in the target database
- [ ] Content is properly formatted in Notion
- [ ] All property values are set correctly
```

## Step 4: Validate Before Upload

Validate the markdown file against the database schema:

```bash
notion-markdown validate-database ./test-data/valid-page-1.md 26d48583746080d68428d0656175b5b8
```

**Expected Output (Success):**
```
✅ Validation passed
Database: Test Database
Properties validated: 5
All required properties present
No type mismatches found
```

**Expected Output (Failure):**
```
❌ Validation failed
Errors:
  - Property 'status' is required but missing
  - Property 'priority' type mismatch (expected: select, got: string)
Warnings:
  - Unknown property 'extra_field' will be ignored
```

## Step 5: Dry Run Upload

Perform a dry run to preview the upload without making changes:

```bash
notion-markdown upload-to-database --dry-run ./test-data/valid-page-1.md 26d48583746080d68428d0656175b5b8
```

**Expected Output:**
```
🔍 Dry run - no changes will be made

✅ Validation passed
Database: Test Database

Properties to upload:
┌─────────────┬─────────────────┬─────────────┬────────────┐
│ Property    │ Value           │ Type        │ Status     │
├─────────────┼─────────────────┼─────────────┼────────────┤
│ title       │ Test Page 1     │ title       │ ✅ Valid   │
│ status      │ In Progress     │ select      │ ✅ Valid   │
│ priority    │ High            │ select      │ ✅ Valid   │
│ due_date    │ 2025-12-31      │ date        │ ✅ Valid   │
│ tags        │ urgent,test     │ multi_select│ ✅ Valid   │
│ completed   │ false           │ checkbox    │ ✅ Valid   │
└─────────────┴─────────────────┴─────────────┴────────────┘

Page would be created with 1,234 characters of content.
```

## Step 6: Actual Upload

Upload the validated file to the database:

```bash
notion-markdown upload-to-database ./test-data/valid-page-1.md 26d48583746080d68428d0656175b5b8
```

**Expected Output (Success):**
```
✅ Successfully uploaded to database
Database: Test Database
Page ID: 12345678-90ab-cdef-1234-567890abcdef
Properties uploaded: 5
Warnings: 0

View page: https://www.notion.so/12345678-90ab-cdef-1234-567890abcdef
```

## Step 7: Verify Upload

Check that the page was created correctly by visiting the Notion database or using the page URL from the output.

**Verification Checklist:**
- [ ] Page appears in the database
- [ ] All frontmatter properties are set correctly
- [ ] Markdown content is properly converted to Notion blocks
- [ ] Property types match the database schema
- [ ] Required properties are populated

## Step 8: Test Error Scenarios

Test error handling with invalid files:

```bash
notion-markdown upload-to-database ./test-data/missing-required.md 26d48583746080d68428d0656175b5b8
```

**Expected Output (Error):**
```
❌ Validation failed
Error: Property 'status' is required but missing
Error: Property 'Name' cannot be empty
Suggestion: Add missing properties to frontmatter

Upload cancelled due to validation errors.
```

## Step 9: Batch Upload (Advanced)

Upload multiple files using a simple script:

```bash
for file in ./test-data/valid-*.md; do
  echo "Uploading $file..."
  notion-markdown upload-to-database "$file" 26d48583746080d68428d0656175b5b8
done
```

## Common Issues and Solutions

### Issue: Permission Denied
```
❌ Permission denied to database 26d48583746080d68428d0656175b5b8
```
**Solution:** Share the database with your Notion integration in Notion settings.

### Issue: Invalid Property Type
```
❌ Property 'priority' type mismatch (expected: select, got: string)
```
**Solution:** Check available select options using `inspect-database` and use exact values.

### Issue: Network Timeout
```
❌ Network error connecting to Notion API
```
**Solution:** Check internet connection and Notion API status.

### Issue: Invalid Database ID
```
❌ Invalid database ID format
```
**Solution:** Use the full database ID (UUID) or complete Notion URL.

## JSON Output Format

For programmatic use, add `--format json` to any command:

```bash
notion-markdown upload-to-database --format json ./test-data/valid-page-1.md 26d48583746080d68428d0656175b5b8
```

**JSON Output:**
```json
{
  "success": true,
  "pageId": "12345678-90ab-cdef-1234-567890abcdef",
  "databaseId": "26d48583746080d68428d0656175b5b8",
  "uploadedProperties": [
    {
      "name": "title",
      "value": "Test Page 1",
      "type": "title",
      "isValid": true
    }
  ],
  "warnings": [],
  "pageUrl": "https://www.notion.so/12345678-90ab-cdef-1234-567890abcdef"
}
```

## Success Criteria

This quickstart is successful when:
1. Database schema can be inspected
2. Test files are generated correctly
3. Validation works for both valid and invalid files
4. Dry run shows expected upload preview
5. Actual upload creates page in database
6. Error scenarios are handled gracefully
7. JSON output format works for programmatic use

All commands should complete within 30 seconds and provide clear, actionable feedback.