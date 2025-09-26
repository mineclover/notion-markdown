# Data Model: Database Schema Synchronization & Backup System

## Core Entities

### Schema
Represents a database schema with unique identification and metadata.

**Fields**:
- `schemaId: string` - The unique identifier within a data source
- `dataSourceId: string` - The data source container identifier
- `databaseId: string` - Parent database identifier
- `properties: Record<string, NotionPropertySchema>` - Property definitions using direct Notion API types
- `version: string` - Schema version for change tracking
- `createdAt: Date` - Schema creation timestamp
- `updatedAt: Date` - Last modification timestamp
- `title: string` - Human-readable schema name

**Relationships**:
- Belongs to DataSource (many-to-one)
- Has many BackupRecord instances
- Referenced by SyncStatus entries

**Validation Rules**:
- schemaId + dataSourceId must be unique across system
- properties must contain at least one title property
- version follows semantic versioning pattern
- title cannot be empty

**State Transitions**:
- NEW → VALIDATED → BACKED_UP → SYNCED
- Can transition back to VALIDATED when changes detected

### DataSource
Represents a data source container that holds multiple schemas.

**Fields**:
- `dataSourceId: string` - Unique identifier (maps to Notion collection ID)
- `databaseId: string` - Parent database identifier
- `name: string` - Human-readable data source name
- `url: string` - Notion data source URL
- `schemaCount: number` - Number of schemas in this data source
- `lastSyncAt: Date | null` - Last successful synchronization timestamp
- `isActive: boolean` - Whether data source is currently accessible

**Relationships**:
- Contains many Schema instances (one-to-many)
- Belongs to Database (many-to-one via databaseId)

**Validation Rules**:
- dataSourceId must be valid UUID format
- url must be valid Notion collection URL format
- name cannot be empty
- schemaCount must be non-negative

### BackupRecord
Stores complete property values in object format for schema restoration.

**Fields**:
- `backupId: string` - Unique backup identifier (UUID)
- `schemaId: string` - Reference to backed up schema
- `dataSourceId: string` - Embedded data source identifier
- `compositeKey: string` - Computed from schemaId + dataSourceId for fast lookups
- `propertyValues: Record<string, any>` - Complete property data in object format
- `metadata: BackupMetadata` - Additional backup information
- `createdAt: Date` - Backup creation timestamp
- `checksum: string` - Data integrity verification hash

**Relationships**:
- References Schema via compositeKey
- Contains BackupMetadata

**Validation Rules**:
- compositeKey must match pattern: `${schemaId}:${dataSourceId}`
- propertyValues cannot be empty
- checksum must be valid SHA-256 hash
- Prevents duplication within same composite key

### SyncStatus
Tracks synchronization state between schemas across data sources.

**Fields**:
- `syncId: string` - Unique synchronization operation identifier
- `schemaId: string` - Target schema identifier
- `dataSourceId: string` - Target data source identifier
- `status: SyncStatusEnum` - Current synchronization status
- `lastSyncAt: Date | null` - Last successful sync timestamp
- `userInitiatedAt: Date` - User-initiated check timestamp
- `errorMessage: string | null` - Error details if sync failed
- `retryCount: number` - Number of retry attempts
- `nextRetryAt: Date | null` - Scheduled retry timestamp

**Relationships**:
- References Schema via schemaId + dataSourceId

**Validation Rules**:
- status must be valid SyncStatusEnum value
- retryCount must be non-negative and ≤ max retry limit
- userInitiatedAt required for all sync operations
- errorMessage required when status is FAILED

### PropertyMapping
Maps schema properties directly to Notion API interface without conversion layers.

**Fields**:
- `mappingId: string` - Unique mapping identifier
- `schemaId: string` - Source schema identifier
- `dataSourceId: string` - Source data source identifier
- `propertyName: string` - Property name in schema
- `notionPropertyType: string` - Direct Notion API property type
- `apiConfiguration: Record<string, any>` - Raw Notion API configuration object
- `isRequired: boolean` - Whether property is required
- `dependencyCategory: DependencyCategoryEnum` - Categorization for specialized handling

**Relationships**:
- References Schema via schemaId + dataSourceId
- Uses DependencyCategoryEnum

**Validation Rules**:
- propertyName cannot be empty or duplicate within schema
- notionPropertyType must be valid Notion API property type
- apiConfiguration must be valid JSON object
- dependencyCategory must be valid enum value

## Supporting Types

### BackupMetadata
Additional backup information for audit and recovery purposes.

**Fields**:
- `source: string` - Backup initiation source (user, system, schedule)
- `reason: string` - Reason for backup creation
- `schemaVersion: string` - Version of schema at backup time
- `apiVersion: string` - Notion API version used
- `backupSize: number` - Size of backup data in bytes
- `compressionUsed: boolean` - Whether data was compressed

### Enums

#### SyncStatusEnum
- `PENDING` - Sync operation queued
- `IN_PROGRESS` - Sync currently running
- `COMPLETED` - Sync finished successfully
- `FAILED` - Sync failed with error
- `CANCELLED` - Sync cancelled by user
- `RETRYING` - Sync retrying after failure

#### DependencyCategoryEnum
Categorizes data types for specialized handling:
- `FILE_PATH` - File system path dependencies
- `TODO_COUNT` - Task counting and tracking data
- `INTERNAL_DEPS` - Internal system dependencies
- `LIBRARY_DEPS` - External library dependencies
- `PATH_SPECIFIC` - Path-specific configuration data

## Data Relationships Diagram

```
Database (1) ←→ (n) DataSource
    ↓
DataSource (1) ←→ (n) Schema
    ↓
Schema (1) ←→ (n) BackupRecord
Schema (1) ←→ (n) PropertyMapping
Schema (1) ←→ (n) SyncStatus
```

## Key Constraints

### Uniqueness Constraints
- (schemaId + dataSourceId) must be unique across all Schema instances
- backupId must be unique across all BackupRecord instances
- syncId must be unique across all SyncStatus instances
- (schemaId + dataSourceId + propertyName) must be unique across PropertyMapping instances

### Referential Integrity
- All schemaId references must exist in Schema table
- All dataSourceId references must exist in DataSource table
- BackupRecord.compositeKey must match existing Schema combination
- PropertyMapping must reference valid Schema instances

### Business Rules
- Cannot create BackupRecord without corresponding Schema
- SyncStatus.lastSyncAt cannot be future date
- Schema.version must increment on property changes
- DataSource.schemaCount must match actual Schema count
- PropertyMapping.dependencyCategory must align with property type

## Storage Considerations

### In-Memory Caching Strategy
- Schema instances cached by compositeKey for O(1) lookup
- DataSource instances cached by dataSourceId
- BackupRecord instances indexed by compositeKey and createdAt
- SyncStatus instances indexed by syncId and (schemaId + dataSourceId)

### Persistence Strategy (Future Consideration)
- Current implementation uses in-memory storage only
- Future versions may add optional persistence layer
- Data model designed to support both approaches without changes

---

**Data Model Status**: Complete - All entities and relationships defined
**Next Step**: Generate API contracts from functional requirements