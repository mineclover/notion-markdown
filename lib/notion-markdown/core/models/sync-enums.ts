/**
 * Supporting enums for sync and backup system
 */

// Import and re-export enums from types
import { SyncStatusEnum, DependencyCategoryEnum } from '../types/index.js';
export { SyncStatusEnum, DependencyCategoryEnum };

// Additional enums specific to sync operations

export enum BackupStatusEnum {
  CREATING = 'creating',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CORRUPTED = 'corrupted',
  EXPIRED = 'expired'
}

export enum SyncTriggerEnum {
  MANUAL = 'manual',
  AUTOMATIC = 'automatic',
  SCHEDULED = 'scheduled',
  API = 'api',
  CLI = 'cli'
}

export enum ValidationSeverityEnum {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  CRITICAL = 'critical'
}

export enum OperationTypeEnum {
  BACKUP_CREATE = 'backup_create',
  BACKUP_RESTORE = 'backup_restore',
  BACKUP_DELETE = 'backup_delete',
  BACKUP_VERIFY = 'backup_verify',
  SYNC_INITIATE = 'sync_initiate',
  SYNC_UPDATE = 'sync_update',
  SYNC_CANCEL = 'sync_cancel',
  SCHEMA_VALIDATE = 'schema_validate',
  PROPERTY_MAP = 'property_map'
}

export enum RetryStrategyEnum {
  NONE = 'none',
  LINEAR = 'linear',
  EXPONENTIAL = 'exponential',
  CUSTOM = 'custom'
}

export enum CompressionTypeEnum {
  NONE = 'none',
  GZIP = 'gzip',
  BROTLI = 'brotli'
}

export enum EncryptionAlgorithmEnum {
  NONE = 'none',
  AES256 = 'aes-256-gcm',
  CHACHA20 = 'chacha20-poly1305'
}

// Type guards for enum validation
export const isValidSyncStatus = (status: string): status is SyncStatusEnum => {
  return Object.values(SyncStatusEnum).includes(status as SyncStatusEnum);
};

export const isValidDependencyCategory = (category: string): category is DependencyCategoryEnum => {
  return Object.values(DependencyCategoryEnum).includes(category as DependencyCategoryEnum);
};

export const isValidBackupStatus = (status: string): status is BackupStatusEnum => {
  return Object.values(BackupStatusEnum).includes(status as BackupStatusEnum);
};

export const isValidSyncTrigger = (trigger: string): trigger is SyncTriggerEnum => {
  return Object.values(SyncTriggerEnum).includes(trigger as SyncTriggerEnum);
};

export const isValidValidationSeverity = (severity: string): severity is ValidationSeverityEnum => {
  return Object.values(ValidationSeverityEnum).includes(severity as ValidationSeverityEnum);
};

export const isValidOperationType = (type: string): type is OperationTypeEnum => {
  return Object.values(OperationTypeEnum).includes(type as OperationTypeEnum);
};

// Utility functions for enum handling
export const getSyncStatusDisplayName = (status: SyncStatusEnum): string => {
  const displayNames = {
    [SyncStatusEnum.PENDING]: 'Pending',
    [SyncStatusEnum.IN_PROGRESS]: 'In Progress',
    [SyncStatusEnum.COMPLETED]: 'Completed',
    [SyncStatusEnum.FAILED]: 'Failed'
  };
  return displayNames[status] || status;
};

export const getDependencyCategoryDisplayName = (category: DependencyCategoryEnum): string => {
  const displayNames = {
    [DependencyCategoryEnum.INDEPENDENT]: 'Independent',
    [DependencyCategoryEnum.DEPENDENT]: 'Dependent',
    [DependencyCategoryEnum.CIRCULAR]: 'Circular Dependency'
  };
  return displayNames[category] || category;
};

export const getValidationSeverityColor = (severity: ValidationSeverityEnum): string => {
  const colors = {
    [ValidationSeverityEnum.INFO]: 'blue',
    [ValidationSeverityEnum.WARNING]: 'yellow',
    [ValidationSeverityEnum.ERROR]: 'red',
    [ValidationSeverityEnum.CRITICAL]: 'magenta'
  };
  return colors[severity] || 'white';
};

// Constants for default values
export const DEFAULT_SYNC_TIMEOUT = 300000; // 5 minutes
export const DEFAULT_BACKUP_RETENTION_DAYS = 30;
export const DEFAULT_MAX_RETRIES = 3;
export const DEFAULT_RETRY_DELAY = 1000; // 1 second

// Property type validation constants
export const SUPPORTED_PROPERTY_TYPES = [
  'title',
  'rich_text',
  'number',
  'select',
  'multi_select',
  'date',
  'people',
  'checkbox',
  'url',
  'email',
  'phone_number',
  'relation',
  'rollup',
  'formula',
  'created_time',
  'created_by',
  'last_edited_time',
  'last_edited_by',
  'unique_id'
] as const;

export type SupportedPropertyType = typeof SUPPORTED_PROPERTY_TYPES[number];

export const isValidPropertyType = (type: string): type is SupportedPropertyType => {
  return SUPPORTED_PROPERTY_TYPES.includes(type as SupportedPropertyType);
};

// Dependency-aware property types (properties that can have dependencies)
export const DEPENDENCY_AWARE_PROPERTY_TYPES = [
  'rollup',
  'formula',
  'relation'
] as const;

export type DependencyAwarePropertyType = typeof DEPENDENCY_AWARE_PROPERTY_TYPES[number];

export const isDependencyAwarePropertyType = (type: string): type is DependencyAwarePropertyType => {
  return DEPENDENCY_AWARE_PROPERTY_TYPES.includes(type as DependencyAwarePropertyType);
};

// Read-only property types (managed by Notion)
export const READ_ONLY_PROPERTY_TYPES = [
  'created_time',
  'created_by',
  'last_edited_time',
  'last_edited_by'
] as const;

export type ReadOnlyPropertyType = typeof READ_ONLY_PROPERTY_TYPES[number];

export const isReadOnlyPropertyType = (type: string): type is ReadOnlyPropertyType => {
  return READ_ONLY_PROPERTY_TYPES.includes(type as ReadOnlyPropertyType);
};

export default {
  SyncStatusEnum,
  DependencyCategoryEnum,
  BackupStatusEnum,
  SyncTriggerEnum,
  ValidationSeverityEnum,
  OperationTypeEnum,
  RetryStrategyEnum,
  CompressionTypeEnum,
  EncryptionAlgorithmEnum
};