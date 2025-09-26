/**
 * BackupMetadata interface and utilities
 */

// Re-export the interface from types
export type { BackupMetadata } from '../types/index.js';

import { BackupMetadata } from '../types/index.js';

/**
 * Extended backup metadata with additional information
 */
export interface ExtendedBackupMetadata extends BackupMetadata {
  backupId: string;
  location: string;
  tags: string[];
  retentionPolicy?: {
    expiresAt?: Date;
    deleteAfterDays?: number;
    autoCleanup?: boolean;
  };
  compression?: {
    algorithm: 'gzip' | 'brotli' | 'none';
    originalSize: number;
    compressedSize: number;
    compressionRatio: number;
  };
  encryption?: {
    algorithm: string;
    keyId: string;
    iv?: string;
  };
  validation?: {
    checksumAlgorithm: 'sha256' | 'md5' | 'crc32';
    structureValid: boolean;
    lastValidated: Date;
  };
}

/**
 * Backup metadata builder for creating metadata objects
 */
export class BackupMetadataBuilder {
  private metadata: Partial<ExtendedBackupMetadata> = {};

  public setBackupId(backupId: string): BackupMetadataBuilder {
    this.metadata.backupId = backupId;
    return this;
  }

  public setCreatedAt(createdAt: Date): BackupMetadataBuilder {
    this.metadata.createdAt = createdAt;
    return this;
  }

  public setSchemaVersion(version: string): BackupMetadataBuilder {
    this.metadata.schemaVersion = version;
    return this;
  }

  public setChecksum(checksum: string): BackupMetadataBuilder {
    this.metadata.checksum = checksum;
    return this;
  }

  public setBackupSize(size: number): BackupMetadataBuilder {
    this.metadata.backupSize = size;
    return this;
  }

  public setLocation(location: string): BackupMetadataBuilder {
    this.metadata.location = location;
    return this;
  }

  public addTags(tags: string[]): BackupMetadataBuilder {
    this.metadata.tags = [...(this.metadata.tags || []), ...tags];
    return this;
  }

  public setRetentionPolicy(policy: ExtendedBackupMetadata['retentionPolicy']): BackupMetadataBuilder {
    this.metadata.retentionPolicy = policy;
    return this;
  }

  public setCompression(compression: ExtendedBackupMetadata['compression']): BackupMetadataBuilder {
    this.metadata.compression = compression;
    return this;
  }

  public setEncryption(encryption: ExtendedBackupMetadata['encryption']): BackupMetadataBuilder {
    this.metadata.encryption = encryption;
    return this;
  }

  public setValidation(validation: ExtendedBackupMetadata['validation']): BackupMetadataBuilder {
    this.metadata.validation = validation;
    return this;
  }

  public build(): ExtendedBackupMetadata {
    // Validate required fields
    if (!this.metadata.backupId) {
      throw new Error('Backup ID is required');
    }

    if (!this.metadata.createdAt) {
      this.metadata.createdAt = new Date();
    }

    if (!this.metadata.schemaVersion) {
      this.metadata.schemaVersion = '1.0.0';
    }

    if (!this.metadata.checksum) {
      throw new Error('Checksum is required');
    }

    if (this.metadata.backupSize === undefined) {
      throw new Error('Backup size is required');
    }

    return this.metadata as ExtendedBackupMetadata;
  }
}

/**
 * Utility functions for backup metadata
 */
export class BackupMetadataUtils {
  /**
   * Create basic backup metadata
   */
  public static createBasic(
    backupId: string,
    checksum: string,
    backupSize: number
  ): BackupMetadata {
    return {
      createdAt: new Date(),
      schemaVersion: '1.0.0',
      checksum,
      backupSize
    };
  }

  /**
   * Create extended backup metadata with all fields
   */
  public static createExtended(
    backupId: string,
    checksum: string,
    backupSize: number,
    location: string,
    options: Partial<ExtendedBackupMetadata> = {}
  ): ExtendedBackupMetadata {
    return new BackupMetadataBuilder()
      .setBackupId(backupId)
      .setChecksum(checksum)
      .setBackupSize(backupSize)
      .setLocation(location)
      .setCreatedAt(options.createdAt || new Date())
      .setSchemaVersion(options.schemaVersion || '1.0.0')
      .addTags(options.tags || [])
      .setRetentionPolicy(options.retentionPolicy)
      .setCompression(options.compression)
      .setEncryption(options.encryption)
      .setValidation(options.validation)
      .build();
  }

  /**
   * Calculate compression ratio
   */
  public static calculateCompressionRatio(originalSize: number, compressedSize: number): number {
    if (originalSize === 0) return 0;
    return Math.round((1 - compressedSize / originalSize) * 100 * 100) / 100;
  }

  /**
   * Format backup size in human-readable format
   */
  public static formatSize(bytes: number): string {
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let size = bytes;
    let unitIndex = 0;

    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }

    return `${Math.round(size * 100) / 100} ${units[unitIndex]}`;
  }

  /**
   * Check if backup has expired based on retention policy
   */
  public static isExpired(metadata: ExtendedBackupMetadata): boolean {
    const now = new Date();

    // Check explicit expiration date
    if (metadata.retentionPolicy?.expiresAt) {
      return now > metadata.retentionPolicy.expiresAt;
    }

    // Check delete after days policy
    if (metadata.retentionPolicy?.deleteAfterDays) {
      const expiryDate = new Date(metadata.createdAt);
      expiryDate.setDate(expiryDate.getDate() + metadata.retentionPolicy.deleteAfterDays);
      return now > expiryDate;
    }

    return false;
  }

  /**
   * Validate backup metadata structure
   */
  public static validate(metadata: BackupMetadata | ExtendedBackupMetadata): {
    valid: boolean;
    errors: string[];
    warnings?: string[];
  } {
    const errors: string[] = [];

    // Basic validation
    if (!metadata.createdAt) {
      errors.push('Created date is required');
    } else if (!(metadata.createdAt instanceof Date)) {
      errors.push('Created date must be a Date object');
    }

    if (!metadata.schemaVersion || metadata.schemaVersion.trim() === '') {
      errors.push('Schema version is required');
    }

    if (!metadata.checksum || metadata.checksum.trim() === '') {
      errors.push('Checksum is required');
    }

    if (metadata.backupSize === undefined || metadata.backupSize < 0) {
      errors.push('Backup size must be a non-negative number');
    }

    // Extended validation for ExtendedBackupMetadata
    const extendedMetadata = metadata as ExtendedBackupMetadata;
    if (extendedMetadata.backupId) {
      if (!extendedMetadata.backupId.match(/^backup-[a-f0-9-]+$/)) {
        errors.push('Backup ID must match format: backup-[uuid]');
      }
    }

    if (extendedMetadata.compression) {
      const { originalSize, compressedSize } = extendedMetadata.compression;
      if (originalSize < 0 || compressedSize < 0) {
        errors.push('Compression sizes must be non-negative');
      }
      if (compressedSize > originalSize) {
        errors.push('Compressed size cannot be larger than original size');
      }
    }

    if (extendedMetadata.retentionPolicy?.deleteAfterDays !== undefined) {
      if (extendedMetadata.retentionPolicy.deleteAfterDays <= 0) {
        errors.push('Delete after days must be positive');
      }
    }

    const warnings: string[] = [];

    // Add any warnings
    if (extendedMetadata.retentionPolicy?.deleteAfterDays && extendedMetadata.retentionPolicy.deleteAfterDays > 365) {
      warnings.push('Long retention period - consider reviewing storage costs');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined
    };
  }

  /**
   * Serialize metadata to JSON with proper date handling
   */
  public static toJSON(metadata: BackupMetadata | ExtendedBackupMetadata): Record<string, any> {
    const json: any = { ...metadata };

    // Convert dates to ISO strings
    if (json.createdAt instanceof Date) {
      json.createdAt = json.createdAt.toISOString();
    }

    if (json.retentionPolicy?.expiresAt instanceof Date) {
      json.retentionPolicy.expiresAt = json.retentionPolicy.expiresAt.toISOString();
    }

    if (json.validation?.lastValidated instanceof Date) {
      json.validation.lastValidated = json.validation.lastValidated.toISOString();
    }

    return json;
  }

  /**
   * Deserialize metadata from JSON with proper date parsing
   */
  public static fromJSON(json: Record<string, any>): ExtendedBackupMetadata {
    const metadata = { ...json };

    // Parse dates from ISO strings
    if (typeof metadata.createdAt === 'string') {
      metadata.createdAt = new Date(metadata.createdAt);
    }

    if (metadata.retentionPolicy?.expiresAt && typeof metadata.retentionPolicy.expiresAt === 'string') {
      metadata.retentionPolicy.expiresAt = new Date(metadata.retentionPolicy.expiresAt);
    }

    if (metadata.validation?.lastValidated && typeof metadata.validation.lastValidated === 'string') {
      metadata.validation.lastValidated = new Date(metadata.validation.lastValidated);
    }

    return metadata as ExtendedBackupMetadata;
  }
}

export default BackupMetadataUtils;