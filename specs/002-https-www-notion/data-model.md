# Data Model: Database Page Creation and Synchronization

## Core Entities

### DatabasePage
Extends the existing NotionPage entity with database-specific properties.

**Fields**:
- `id: string` - Notion page ID (inherited)
- `title: string` - Page title (inherited)
- `content: NotionBlock[]` - Page content blocks (inherited)
- `databaseId: string` - Parent database ID
- `properties: DatabaseProperties` - Database-specific properties from frontmatter
- `frontmatter: FrontmatterData` - Raw frontmatter data
- `propertyMappings: PropertyMapping[]` - Mapping between frontmatter and Notion properties

**Relationships**:
- Belongs to one Database
- Contains multiple PropertyValues
- Extends NotionPage entity

**State Transitions**:
- Draft → Validated → Uploading → Published → Error
- Published → Updating → Published
- Error → Draft (retry)

### FrontmatterProperties
Metadata extracted from markdown frontmatter that maps to database properties.

**Fields**:
- `raw: Record<string, any>` - Raw YAML frontmatter data
- `parsed: PropertyValue[]` - Parsed and typed property values
- `validationErrors: ValidationError[]` - Property validation errors
- `mappings: Record<string, NotionPropertyType>` - Property type mappings

**Validation Rules**:
- Property names must match database schema
- Property values must be compatible with Notion property types
- Required properties must be present

### PropertyValue
Individual property value with type information.

**Fields**:
- `name: string` - Property name from frontmatter
- `value: any` - Property value (typed based on property type)
- `type: NotionPropertyType` - Mapped Notion property type
- `isValid: boolean` - Validation status
- `errors: string[]` - Validation error messages

**Property Type Mappings**:
```typescript
enum NotionPropertyType {
  TITLE = 'title',
  RICH_TEXT = 'rich_text',
  NUMBER = 'number',
  SELECT = 'select',
  MULTI_SELECT = 'multi_select',
  DATE = 'date',
  CHECKBOX = 'checkbox',
  URL = 'url',
  EMAIL = 'email',
  PHONE_NUMBER = 'phone_number',
  PEOPLE = 'people',
  FILES = 'files',
  RELATION = 'relation',
  ROLLUP = 'rollup',
  CREATED_TIME = 'created_time',
  CREATED_BY = 'created_by',
  LAST_EDITED_TIME = 'last_edited_time',
  LAST_EDITED_BY = 'last_edited_by'
}
```

### DatabaseSchema
Schema information for target database.

**Fields**:
- `databaseId: string` - Database ID
- `title: string` - Database title
- `properties: DatabaseProperty[]` - Available properties and their types
- `requiredProperties: string[]` - Required property names
- `lastSynced: Date` - When schema was last fetched

**Validation Rules**:
- Schema must be fetched before upload
- Required properties must be validated
- Property types must match frontmatter values

### TestMarkdownFile
Extends MarkdownFile for test data generation.

**Fields**:
- `filePath: string` - File path (inherited)
- `content: string` - Markdown content (inherited)
- `frontmatter: FrontmatterProperties` - Test frontmatter data
- `expectedDatabaseId: string` - Expected target database
- `testScenario: TestScenario` - Test scenario type
- `validationExpectation: 'success' | 'failure'` - Expected validation outcome

**Test Scenarios**:
```typescript
enum TestScenario {
  VALID_PROPERTIES = 'valid_properties',
  MISSING_REQUIRED = 'missing_required',
  INVALID_TYPES = 'invalid_types',
  UNKNOWN_PROPERTIES = 'unknown_properties',
  COMPLEX_CONTENT = 'complex_content'
}
```

## Database Operations

### DatabaseUploadRequest
Request object for database page upload.

**Fields**:
- `markdownFile: MarkdownFile` - Source markdown file
- `targetDatabaseId: string` - Target database ID
- `options: DatabaseUploadOptions` - Upload configuration
- `dryRun: boolean` - Preview mode flag

### DatabaseUploadOptions
Configuration options for database uploads.

**Fields**:
- `validateProperties: boolean` - Enable property validation (default: true)
- `createMissingProperties: boolean` - Auto-create missing properties (default: false)
- `overwriteExisting: boolean` - Overwrite existing pages (default: false)
- `propertyMappings: Record<string, string>` - Custom property name mappings

### DatabaseUploadResult
Result of database upload operation.

**Fields**:
- `success: boolean` - Upload success status
- `pageId?: string` - Created page ID (if successful)
- `databaseId: string` - Target database ID
- `errors: ValidationError[]` - Validation or upload errors
- `warnings: string[]` - Non-fatal warnings
- `uploadedProperties: PropertyValue[]` - Successfully uploaded properties
- `skippedProperties: string[]` - Properties that were skipped

## Error Handling

### DatabaseValidationError
Database-specific validation errors.

**Fields**:
- `type: 'PROPERTY_MISSING' | 'PROPERTY_TYPE_MISMATCH' | 'PROPERTY_UNKNOWN' | 'DATABASE_ACCESS' | 'SCHEMA_MISMATCH'`
- `propertyName?: string` - Related property name
- `expectedType?: NotionPropertyType` - Expected property type
- `actualValue?: any` - Actual value provided
- `message: string` - Human-readable error message
- `context?: Record<string, any>` - Additional error context

### DatabaseUploadError
Upload operation errors.

**Fields**:
- `type: 'NETWORK_ERROR' | 'PERMISSION_ERROR' | 'QUOTA_EXCEEDED' | 'INVALID_DATABASE' | 'UPLOAD_FAILED'`
- `statusCode?: number` - HTTP status code (if applicable)
- `notionErrorCode?: string` - Notion API error code
- `retryable: boolean` - Whether operation can be retried
- `details: Record<string, any>` - Error details for debugging

## Data Flow

### Upload Process
1. **Parse**: MarkdownFile → extract frontmatter → FrontmatterProperties
2. **Validate**: FrontmatterProperties + DatabaseSchema → PropertyValue[]
3. **Transform**: PropertyValue[] → Notion API format
4. **Upload**: Notion API call → DatabaseUploadResult
5. **Verify**: Check created page properties match expected values

### Validation Process
1. **Schema Check**: Fetch DatabaseSchema for target database
2. **Property Validation**: Validate each PropertyValue against schema
3. **Required Check**: Ensure all required properties are present
4. **Type Check**: Verify property values match expected types
5. **Error Collection**: Collect and format validation errors

This data model extends the existing clean architecture while maintaining compatibility with current patterns.