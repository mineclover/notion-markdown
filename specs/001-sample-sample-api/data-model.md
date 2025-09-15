# Data Model: Notion Markdown Upload

**Feature**: Simplify Project to Notion Markdown Upload Only  
**Date**: 2025-09-13

## Core Entities

### 1. MarkdownFile
Represents a markdown file to be synchronized with Notion.

**Fields**:
- `path: string` - Absolute file path to the markdown file
- `content: string` - Raw markdown content
- `size: number` - File size in bytes
- `lastModified: Date` - File modification timestamp
- `encoding: string` - File encoding (default: 'utf-8')

**Validation Rules**:
- Path must be absolute and point to an existing file
- Content must be valid UTF-8 text
- Size must not exceed 10MB (practical limit for Notion blocks)
- File extension should be .md or .markdown

**State Transitions**:
- `created` → `validated` → `parsed` → `converted` → `uploaded`

### 2. NotionPage
Represents a Notion page that receives markdown content.

**Fields**:
- `pageId: string` - Notion page UUID
- `title: string` - Page title
- `url: string` - Notion page URL
- `lastSynced: Date` - Last synchronization timestamp
- `blockCount: number` - Number of blocks in the page

**Validation Rules**:
- PageId must be valid UUID format
- Page must be accessible with provided API key
- Page must allow write permissions
- Block count should not exceed 200 for optimal performance

**State Transitions**:
- `identified` → `validated` → `accessible` → `updated`

### 3. NotionBlock
Represents a Notion block converted from markdown elements.

**Fields**:
- `type: BlockType` - Type of Notion block (paragraph, heading_1, heading_2, heading_3, bulleted_list_item, numbered_list_item, code, quote, divider, table, table_row)
- `content: string` - Text content of the block
- `formatting: RichText[]` - Rich text formatting information
- `children: NotionBlock[]` - Nested blocks (for lists, tables)
- `metadata: Record<string, any>` - Block-specific metadata

**Block Types**:
- `paragraph` - Regular text paragraphs
- `heading_1` - H1 headers
- `heading_2` - H2 headers  
- `heading_3` - H3 headers
- `bulleted_list_item` - Bullet list items
- `numbered_list_item` - Numbered list items
- `code` - Code blocks with optional language
- `quote` - Quote blocks
- `divider` - Horizontal rules
- `table` - Table blocks
- `table_row` - Table row blocks

**Validation Rules**:
- Type must be supported by Notion API
- Content must not exceed 2000 characters per block
- Rich text formatting must be valid
- Nested children must be compatible with parent type

### 4. ConversionMapping
Rules for converting markdown elements to Notion blocks.

**Fields**:
- `markdownPattern: string` - Markdown pattern to match
- `notionBlockType: BlockType` - Target Notion block type
- `transformer: Function` - Conversion function
- `priority: number` - Conversion priority for conflicts

**Mapping Rules**:
- `# Text` → `heading_1`
- `## Text` → `heading_2`
- `### Text` → `heading_3`
- Regular paragraphs → `paragraph`
- `- Item` or `* Item` → `bulleted_list_item`
- `1. Item` → `numbered_list_item`
- `` `code` `` → inline code formatting
- ` ```language\ncode\n``` ` → `code` block
- `> Quote` → `quote`
- `---` → `divider`
- `| Table | Header |` → `table` with `table_row`

### 5. APIConfiguration
Configuration for Notion API access.

**Fields**:
- `apiKey: string` - Notion API integration key
- `baseUrl: string` - Notion API base URL (default: 'https://api.notion.com/v1')
- `version: string` - API version (default: '2022-06-28')
- `timeout: number` - Request timeout in milliseconds (default: 30000)
- `rateLimitDelay: number` - Delay between requests in milliseconds (default: 350)

**Validation Rules**:
- API key must be valid Notion integration token
- API key must have write permissions for target pages
- Timeout must be between 5000 and 60000 milliseconds
- Rate limit delay must be at least 100 milliseconds

**Security Considerations**:
- API key must never be logged or exposed
- Should be loaded from environment variables
- Must be validated before first API call

## Relationships

### MarkdownFile → NotionBlock
- One-to-many: One markdown file produces multiple Notion blocks
- Conversion process: File content → Markdown tokens → Notion blocks
- Each markdown element maps to one or more blocks

### NotionPage ← NotionBlock
- One-to-many: One page contains multiple blocks
- Upload process: Blocks replace existing page content
- Page serves as container for all converted blocks

### ConversionMapping → NotionBlock
- Many-to-one: Multiple mappings can produce same block types
- Rules applied in priority order
- Default mappings for standard markdown elements

### APIConfiguration → NotionPage
- One-to-many: One API config can access multiple pages
- Configuration validates access permissions
- Shared across all API operations

## Error Handling Entities

### SyncError
Represents errors during synchronization process.

**Fields**:
- `type: ErrorType` - Category of error
- `message: string` - Human-readable error description
- `code: string` - Machine-readable error code
- `context: Record<string, any>` - Additional error context
- `timestamp: Date` - When the error occurred
- `recoverable: boolean` - Whether the error can be retried

**Error Types**:
- `FILE_NOT_FOUND` - Markdown file doesn't exist
- `INVALID_PAGE_ID` - Notion page ID is invalid
- `UNAUTHORIZED` - API key lacks permissions
- `RATE_LIMITED` - API rate limit exceeded
- `CONTENT_TOO_LARGE` - Content exceeds Notion limits
- `NETWORK_ERROR` - Network connectivity issues
- `CONVERSION_ERROR` - Markdown conversion failed

### SyncResult
Represents the outcome of a synchronization operation.

**Fields**:
- `success: boolean` - Whether sync completed successfully  
- `pageId: string` - Target Notion page ID
- `blocksCreated: number` - Number of blocks created
- `duration: number` - Sync duration in milliseconds
- `errors: SyncError[]` - Any errors encountered
- `metadata: Record<string, any>` - Additional result metadata

## Data Flow

1. **Input**: MarkdownFile + NotionPage target
2. **Validation**: File exists, page accessible
3. **Parsing**: Markdown → tokens → NotionBlock[]
4. **Conversion**: Apply ConversionMapping rules
5. **Upload**: NotionBlock[] → Notion API
6. **Result**: SyncResult with success/error status

This model provides type safety, clear validation rules, and comprehensive error handling for the simplified markdown upload functionality.