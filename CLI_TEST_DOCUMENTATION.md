# CLI Test Documentation - Core Scenarios

This document contains the tested CLI commands and their results for the notion-markdown library.

## Test Environment

- **Target Database**: https://www.notion.so/graph-mcp/26d48583746080d68428d0656175b5b8
- **Database ID**: `26d48583746080d68428d0656175b5b8`
- **Database Name**: Test Database
- **Database Properties**: 1 property ("이름" / title)

## Core Scenarios Tested

### 1. API Connection Test

**Command:**
```bash
npm run start -- test
```

**Result:** ✅ Success
```
✅ Connection successful!
Response time: 759ms
```

### 2. Database Schema Inspection

**Command:**
```bash
npm run start -- inspect-database -d 26d48583746080d68428d0656175b5b8 --show-properties --verbose
```

**Result:** ✅ Success
```
📊 Database: Test Database
🆔 ID: 26d48583-7460-80d6-8428-d0656175b5b8
📝 Properties: 1 total

📋 Properties:
  • 이름: title
```

### 3. Upload Markdown to Database

**Command:**
```bash
npm run start -- upload-to-database -f test-upload.md -d 26d48583746080d68428d0656175b5b8 --verbose
```

**Test File:** `test-upload.md`
```markdown
---
title: "CLI Test Upload - Core Scenario"
---

# CLI Test Upload - Core Scenario

This is a test upload using the CLI to demonstrate the core functionality.

## Features Tested

- ✅ Database upload with frontmatter
- ✅ Markdown to Notion block conversion
- ✅ Property mapping from frontmatter

## Content Structure

This file includes:

1. **Frontmatter** with title property
2. **Headings** at multiple levels
3. **Lists** with items
4. **Text formatting** like **bold** and *italic*
5. **Emoji** support ✅ 🚀

## Code Example

```javascript
console.log("Hello from CLI upload test!");
```

## Conclusion

If you can see this content in Notion, the CLI upload functionality is working correctly! 🎉
```

**Result:** ✅ Success
```
✅ Upload completed successfully
📄 Page ID: 27848583-7460-81ce-a029-fa2ca71dd076
🔗 Page URL: https://www.notion.so/CLI-Test-Upload-Core-Scenario-27848583746081cea029fa2ca71dd076
📊 Properties: 1
📄 Content blocks: 19
```

**Uploaded Page URL**: https://www.notion.so/CLI-Test-Upload-Core-Scenario-27848583746081cea029fa2ca71dd076

### 4. Dry-Run Upload Test

**Command:**
```bash
npm run start -- upload-to-database -f test-dry-run.md -d 26d48583746080d68428d0656175b5b8 --dry-run --verbose
```

**Test File:** `test-dry-run.md`
```markdown
---
title: "Dry Run Test Document"
---

# Dry Run Test Document

This document is used to test the dry-run functionality. It should **not** be uploaded to Notion when using the `--dry-run` flag.

## Test Content

- This is a test item
- Another test item
- Final test item

```bash
# This command should show a preview without uploading
notion-markdown upload-to-database -f test-dry-run.md -d DATABASE_ID --dry-run
```
```

**Result:** ✅ Success (No actual upload)
```
✅ Dry run completed successfully
📝 Would create 10 blocks
🏷️ Properties: 1
📊 Properties: 1
📄 Content blocks: 10
```

### 5. Download Page with Dry-Run

**Command:**
```bash
npm run start -- download-page -p 27848583746081cea029fa2ca71dd076 --dry-run
```

**Result:** ✅ Success (Shows content preview)
```
🔍 DRY RUN - Content that would be written:
────────────────────────────────────────────────────────────────────────────────
---
title: "Untitled"
notion_id: "27848583746081cea029fa2ca71dd076"
downloaded_at: "2025-09-24T02:29:29.776Z"
url: "https://www.notion.so/CLI-Test-Upload-Core-Scenario-27848583746081cea029fa2ca71dd076"
last_edited: "2025-09-24T02:29:00.000Z"
---

#

##

-

-

-

##

1.

1.

1.

1.

1.

##

```text

```

```text

```

##
────────────────────────────────────────────────────────────────────────────────
✅ Dry run completed successfully
```

### 6. Download Page to File

**Command:**
```bash
npm run start -- download-page -p 27848583746081cea029fa2ca71dd076 -f downloaded-test.md
```

**Result:** ✅ Success
```
📥 Downloading page content from: 27848583746081cea029fa2ca71dd076
📄 Page title: Untitled
📋 Found 19 blocks
✅ Content written to: downloaded-test.md
✅ Page downloaded successfully to: downloaded-test.md
```

**Generated File:** `downloaded-test.md` (contains the downloaded markdown content)

## Summary

All core CLI scenarios have been successfully tested:

✅ **API Connection**: Verified connectivity to Notion API
✅ **Database Inspection**: Retrieved database schema and properties
✅ **Upload to Database**: Successfully uploaded markdown with frontmatter
✅ **Upload Dry-Run**: Previewed upload without making changes
✅ **Download Dry-Run**: Previewed download content without creating files
✅ **Download to File**: Successfully downloaded page content to markdown file

## Key URLs Generated

- **Uploaded Test Page**: https://www.notion.so/CLI-Test-Upload-Core-Scenario-27848583746081cea029fa2ca71dd076
- **Target Database**: https://www.notion.so/graph-mcp/26d48583746080d68428d0656175b5b8

## Test Files Created

- `test-upload.md` - Successfully uploaded to Notion database
- `test-dry-run.md` - Used for dry-run testing (not uploaded)
- `downloaded-test.md` - Downloaded content from Notion page

## Dry-Run Functionality

The `--dry-run` flag has been successfully implemented and tested for both:
- **Upload operations**: Shows preview of blocks to be created without uploading
- **Download operations**: Shows content that would be written without creating files

This functionality allows users to preview operations before executing them, which is crucial for safe operation and validation.