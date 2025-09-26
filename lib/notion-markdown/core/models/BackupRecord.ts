/**
 * BackupRecord model for tracking schema backups
 */

import { CompositeKey, BackupMetadata } from '../types/index.js';

export interface BackupContent {
  schemaData: Record<string, any>;
  metadata: BackupMetadata;
  validationResults?: {
    valid: boolean;
    errors: string[];
    warnings: string[];
  };
}

export interface BackupStorageInfo {
  location: string;
  size: number;
  format: 'json' | 'compressed';
  encryption?: {
    algorithm: string;
    keyId: string;
  };
}

export class BackupRecord {
  public readonly backupId: string;
  public readonly compositeKey: CompositeKey;
  public readonly content: BackupContent;
  public readonly storageInfo: BackupStorageInfo;
  public readonly createdAt: Date;
  public readonly expiresAt?: Date;
  public readonly tags: string[];

  constructor(
    backupId: string,
    compositeKey: CompositeKey,
    schemaData: Record<string, any>,
    options: {
      metadata?: Partial<BackupMetadata>;
      storageLocation?: string;
      expiresAt?: Date;
      tags?: string[];
      validationResults?: BackupContent['validationResults'];
    } = {}
  ) {
    this.validateInputs(backupId, compositeKey, schemaData);

    this.backupId = backupId;
    this.compositeKey = compositeKey;
    this.createdAt = new Date();
    this.expiresAt = options.expiresAt;
    this.tags = options.tags || [];

    // Create content with metadata
    this.content = {
      schemaData,
      metadata: this.createMetadata(schemaData, options.metadata),
      validationResults: options.validationResults
    };

    // Create storage info
    this.storageInfo = this.createStorageInfo(options.storageLocation);
  }

  /**
   * Get unique identifier for this backup
   */
  public getId(): string {
    return this.backupId;
  }

  /**
   * Get composite key for the backed up schema
   */
  public getCompositeKey(): CompositeKey {
    return { ...this.compositeKey };
  }

  /**
   * Check if backup has expired
   */
  public isExpired(): boolean {
    if (!this.expiresAt) {
      return false;
    }
    return new Date() > this.expiresAt;
  }

  /**
   * Check if backup is valid (not corrupted)
   */
  public isValid(): boolean {
    // Verify checksum matches content
    const currentChecksum = this.calculateChecksum();
    return currentChecksum === this.content.metadata.checksum;
  }

  /**
   * Get backup age in milliseconds
   */
  public getAge(): number {
    return Date.now() - this.createdAt.getTime();
  }

  /**
   * Get backup age in human-readable format
   */
  public getAgeString(): string {
    const age = this.getAge();
    const seconds = Math.floor(age / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days} day${days === 1 ? '' : 's'} ago`;
    } else if (hours > 0) {
      return `${hours} hour${hours === 1 ? '' : 's'} ago`;
    } else if (minutes > 0) {
      return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
    } else {
      return `${seconds} second${seconds === 1 ? '' : 's'} ago`;
    }
  }

  /**
   * Check if backup has a specific tag
   */
  public hasTag(tag: string): boolean {
    return this.tags.includes(tag);
  }

  /**
   * Add tags to backup
   */
  public withTags(newTags: string[]): BackupRecord {
    const updatedTags = [...new Set([...this.tags, ...newTags])];
    return this.cloneWithUpdates({ tags: updatedTags });
  }

  /**
   * Remove tags from backup
   */
  public withoutTags(tagsToRemove: string[]): BackupRecord {
    const updatedTags = this.tags.filter(tag => !tagsToRemove.includes(tag));
    return this.cloneWithUpdates({ tags: updatedTags });
  }

  /**
   * Update expiration date
   */
  public withExpiration(expiresAt: Date | undefined): BackupRecord {
    return this.cloneWithUpdates({ expiresAt });
  }

  /**
   * Compare with another backup for differences
   */
  public compareWith(other: BackupRecord): {
    identical: boolean;
    differences: {
      schemaData: boolean;
      metadata: boolean;
      checksumMismatch: boolean;
    };
  } {
    const differences = {
      schemaData: JSON.stringify(this.content.schemaData) !== JSON.stringify(other.content.schemaData),
      metadata: this.content.metadata.checksum !== other.content.metadata.checksum,
      checksumMismatch: !this.isValid() || !other.isValid()
    };

    const identical = !Object.values(differences).some(diff => diff);

    return { identical, differences };
  }

  /**
   * Verify backup integrity
   */
  public verifyIntegrity(): {
    valid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check checksum
    if (!this.isValid()) {
      errors.push('Checksum mismatch - backup may be corrupted');
    }

    // Check expiration
    if (this.isExpired()) {
      warnings.push('Backup has expired');
    }

    // Check required fields
    if (!this.content.schemaData) {
      errors.push('Missing schema data');
    }

    if (!this.content.metadata.createdAt) {
      errors.push('Missing creation timestamp');
    }

    if (!this.compositeKey.schemaId || !this.compositeKey.dataSourceId) {
      errors.push('Invalid composite key');
    }

    // Check storage info
    if (this.storageInfo.size <= 0) {
      warnings.push('Invalid storage size information');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Get backup summary for display
   */
  public getSummary(): {
    id: string;
    compositeKey: CompositeKey;
    createdAt: Date;
    age: string;
    size: number;
    valid: boolean;
    expired: boolean;
    tags: string[];
  } {
    return {
      id: this.backupId,
      compositeKey: this.compositeKey,
      createdAt: this.createdAt,
      age: this.getAgeString(),
      size: this.storageInfo.size,
      valid: this.isValid(),
      expired: this.isExpired(),
      tags: [...this.tags]
    };
  }

  /**
   * Serialize backup record to JSON
   */
  public toJSON(): Record<string, any> {
    return {
      backupId: this.backupId,
      compositeKey: this.compositeKey,
      content: {
        ...this.content,
        metadata: {
          ...this.content.metadata,
          createdAt: this.content.metadata.createdAt.toISOString()
        }
      },
      storageInfo: this.storageInfo,
      createdAt: this.createdAt.toISOString(),
      expiresAt: this.expiresAt?.toISOString(),
      tags: [...this.tags]
    };
  }

  /**
   * Create backup record from JSON
   */
  public static fromJSON(data: Record<string, any>): BackupRecord {
    const record = new BackupRecord(
      data.backupId,
      data.compositeKey,
      data.content.schemaData,
      {
        metadata: {
          ...data.content.metadata,
          createdAt: new Date(data.content.metadata.createdAt)
        },
        storageLocation: data.storageInfo.location,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : undefined,
        tags: data.tags,
        validationResults: data.content.validationResults
      }
    );

    // Restore creation timestamp
    (record as any).createdAt = new Date(data.createdAt);

    return record;
  }

  private validateInputs(
    backupId: string,
    compositeKey: CompositeKey,
    schemaData: Record<string, any>
  ): void {
    if (!backupId || backupId.trim() === '') {
      throw new Error('Backup ID cannot be empty');
    }

    if (!backupId.match(/^backup-[a-f0-9-]+$/)) {
      throw new Error('Backup ID must match format: backup-[uuid]');
    }

    if (!compositeKey.schemaId || compositeKey.schemaId.trim() === '') {
      throw new Error('Invalid composite key: schemaId cannot be empty');
    }

    if (!compositeKey.dataSourceId || compositeKey.dataSourceId.trim() === '') {
      throw new Error('Invalid composite key: dataSourceId cannot be empty');
    }

    if (!schemaData) {
      throw new Error('Schema data cannot be null or undefined');
    }
  }

  private createMetadata(
    schemaData: Record<string, any>,
    providedMetadata?: Partial<BackupMetadata>
  ): BackupMetadata {
    const serializedData = JSON.stringify(schemaData);

    return {
      createdAt: new Date(),
      schemaVersion: '1.0.0',
      checksum: this.calculateChecksum(serializedData),
      backupSize: Buffer.byteLength(serializedData, 'utf8'),
      ...providedMetadata
    };
  }

  private createStorageInfo(location?: string): BackupStorageInfo {
    const serializedData = JSON.stringify(this.content);

    return {
      location: location || `backup://${this.backupId}`,
      size: Buffer.byteLength(serializedData, 'utf8'),
      format: 'json'
    };
  }

  private calculateChecksum(data?: string): string {
    const content = data || JSON.stringify(this.content.schemaData);

    // Simple checksum implementation (in production, use crypto.createHash)
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    return Math.abs(hash).toString(16).padStart(16, '0');
  }

  private cloneWithUpdates(updates: Partial<{
    tags: string[];
    expiresAt: Date | undefined;
  }>): BackupRecord {
    const record = new BackupRecord(
      this.backupId,
      this.compositeKey,
      this.content.schemaData,
      {
        metadata: this.content.metadata,
        storageLocation: this.storageInfo.location,
        expiresAt: updates.expiresAt !== undefined ? updates.expiresAt : this.expiresAt,
        tags: updates.tags || this.tags,
        validationResults: this.content.validationResults
      }
    );

    // Preserve original creation time
    (record as any).createdAt = this.createdAt;

    return record;
  }
}

export default BackupRecord;