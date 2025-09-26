import { describe, it, expect } from 'vitest';
import {
  generateChecksum,
  generateQuickChecksum,
  generateSecureChecksum,
  generateHMACChecksum,
  verifyChecksum,
  generateSchemaChecksum,
  generateBackupChecksum,
  verifyBackupIntegrity,
  generateMultipleChecksums,
  compareChecksums,
  createIntegrityManifest,
  verifyIntegrityManifest,
  ChecksumOptions,
  ChecksumAlgorithm,
  ChecksumResult,
  VerificationResult
} from '../../../lib/notion-markdown/core/utils/checksum-utils.js';

/**
 * Unit Tests for Checksum Utilities
 *
 * Tests checksum generation, verification and data integrity utilities
 */

describe('Checksum Utilities', () => {
  const testData = 'Hello, World!';
  const testObject = { name: 'test', value: 42, nested: { flag: true } };
  const testBuffer = Buffer.from('test buffer data', 'utf8');

  describe('generateChecksum', () => {
    it('should generate consistent checksums for same data', () => {
      const checksum1 = generateChecksum(testData);
      const checksum2 = generateChecksum(testData);

      expect(checksum1.checksum).toBe(checksum2.checksum);
      expect(checksum1.algorithm).toBe('sha256');
      expect(checksum1.encoding).toBe('hex');
    });

    it('should generate different checksums for different data', () => {
      const checksum1 = generateChecksum('data1');
      const checksum2 = generateChecksum('data2');

      expect(checksum1.checksum).not.toBe(checksum2.checksum);
    });

    it('should handle different algorithms', () => {
      const algorithms = ['md5', 'sha1', 'sha256', 'sha512'] as const;

      algorithms.forEach(algorithm => {
        const result = generateChecksum(testData, { algorithm });
        expect(result.algorithm).toBe(algorithm);
        expect(result.checksum).toBeTruthy();
      });
    });

    it('should handle different encodings', () => {
      const encodings = ['hex', 'base64', 'base64url'] as const;

      encodings.forEach(encoding => {
        const result = generateChecksum(testData, { encoding });
        expect(result.encoding).toBe(encoding);
        expect(result.checksum).toBeTruthy();
      });
    });

    it('should truncate when requested', () => {
      const options: ChecksumOptions = { truncate: 16 };
      const result = generateChecksum(testData, options);

      expect(result.checksum).toHaveLength(16);
      expect(result.length).toBe(16);
    });

    it('should handle salt', () => {
      const withoutSalt = generateChecksum(testData);
      const withSalt = generateChecksum(testData, { salt: 'test-salt' });

      expect(withSalt.checksum).not.toBe(withoutSalt.checksum);
    });

    it('should include metadata when requested', () => {
      const options: ChecksumOptions = { includeMetadata: true };
      const result = generateChecksum(testData, options);

      expect(result.metadata).toBeDefined();
      expect(result.metadata!.timestamp).toBeDefined();
      expect(result.metadata!.dataSize).toBe(testData.length);
      expect(result.metadata!.version).toBe('1.0');
    });

    it('should handle object inputs', () => {
      const result = generateChecksum(testObject);

      expect(result.checksum).toBeTruthy();
      expect(result.length).toBeGreaterThan(0);

      // Should be consistent
      const result2 = generateChecksum(testObject);
      expect(result.checksum).toBe(result2.checksum);
    });

    it('should handle Buffer inputs', () => {
      const result = generateChecksum(testBuffer);

      expect(result.checksum).toBeTruthy();

      // Should match string equivalent
      const stringResult = generateChecksum(testBuffer.toString());
      expect(result.checksum).toBe(stringResult.checksum);
    });

    it('should handle empty data', () => {
      const result = generateChecksum('');

      expect(result.checksum).toBeTruthy();
      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe('generateQuickChecksum', () => {
    it('should generate 8-character MD5 checksum', () => {
      const checksum = generateQuickChecksum(testData);

      expect(checksum).toHaveLength(8);
      expect(checksum).toMatch(/^[a-f0-9]{8}$/i);
    });

    it('should be consistent', () => {
      const checksum1 = generateQuickChecksum(testData);
      const checksum2 = generateQuickChecksum(testData);

      expect(checksum1).toBe(checksum2);
    });

    it('should work with objects', () => {
      const checksum = generateQuickChecksum(testObject);

      expect(checksum).toHaveLength(8);
      expect(checksum).toMatch(/^[a-f0-9]{8}$/i);
    });
  });

  describe('generateSecureChecksum', () => {
    it('should generate secure checksum with salt', () => {
      const salt = 'secure-salt-123';
      const result = generateSecureChecksum(testData, salt);

      expect(result.checksum).toBeTruthy();
      expect(result.algorithm).toBe('sha256'); // Default

      // Should be different from non-salted
      const unsalted = generateChecksum(testData);
      expect(result.checksum).not.toBe(unsalted.checksum);
    });

    it('should use custom algorithm', () => {
      const salt = 'test-salt';
      const result = generateSecureChecksum(testData, salt, { algorithm: 'sha512' });

      expect(result.algorithm).toBe('sha512');
    });

    it('should handle different data types', () => {
      const salt = 'test-salt';

      const stringResult = generateSecureChecksum(testData, salt);
      const objectResult = generateSecureChecksum(testObject, salt);
      const bufferResult = generateSecureChecksum(testBuffer, salt);

      expect(stringResult.checksum).toBeTruthy();
      expect(objectResult.checksum).toBeTruthy();
      expect(bufferResult.checksum).toBeTruthy();

      // All should be different
      expect(stringResult.checksum).not.toBe(objectResult.checksum);
      expect(stringResult.checksum).not.toBe(bufferResult.checksum);
      expect(objectResult.checksum).not.toBe(bufferResult.checksum);
    });
  });

  describe('generateHMACChecksum', () => {
    const secret = 'my-secret-key';

    it('should generate HMAC checksum', () => {
      const result = generateHMACChecksum(testData, secret);

      expect(result.checksum).toBeTruthy();
      expect(result.algorithm).toBe('sha256');
      expect(result.encoding).toBe('hex');
    });

    it('should use custom algorithm and encoding', () => {
      const options: ChecksumOptions = {
        algorithm: 'sha1',
        encoding: 'base64'
      };
      const result = generateHMACChecksum(testData, secret, options);

      expect(result.algorithm).toBe('sha1');
      expect(result.encoding).toBe('base64');
    });

    it('should truncate when requested', () => {
      const result = generateHMACChecksum(testData, secret, { truncate: 20 });

      expect(result.checksum).toHaveLength(20);
      expect(result.length).toBe(20);
    });

    it('should be different from regular hash', () => {
      const hmacResult = generateHMACChecksum(testData, secret);
      const hashResult = generateChecksum(testData);

      expect(hmacResult.checksum).not.toBe(hashResult.checksum);
    });

    it('should be sensitive to secret', () => {
      const result1 = generateHMACChecksum(testData, 'secret1');
      const result2 = generateHMACChecksum(testData, 'secret2');

      expect(result1.checksum).not.toBe(result2.checksum);
    });

    it('should handle different data types', () => {
      const stringResult = generateHMACChecksum(testData, secret);
      const objectResult = generateHMACChecksum(testObject, secret);
      const bufferResult = generateHMACChecksum(testBuffer, secret);

      expect(stringResult.checksum).toBeTruthy();
      expect(objectResult.checksum).toBeTruthy();
      expect(bufferResult.checksum).toBeTruthy();
    });
  });

  describe('verifyChecksum', () => {
    it('should verify valid checksum string', () => {
      const original = generateChecksum(testData);
      const verification = verifyChecksum(testData, original.checksum);

      expect(verification.isValid).toBe(true);
      expect(verification.expected).toBe(original.checksum);
      expect(verification.actual).toBe(original.checksum);
      expect(verification.details?.confidence).toBe(1.0);
    });

    it('should verify valid ChecksumResult object', () => {
      const original = generateChecksum(testData);
      const verification = verifyChecksum(testData, original);

      expect(verification.isValid).toBe(true);
      expect(verification.expected).toBe(original.checksum);
      expect(verification.algorithm).toBe(original.algorithm);
    });

    it('should reject invalid checksum', () => {
      const verification = verifyChecksum(testData, 'invalid-checksum');

      expect(verification.isValid).toBe(false);
      expect(verification.details?.confidence).toBe(0.0);
    });

    it('should handle different algorithms', () => {
      const md5Result = generateChecksum(testData, { algorithm: 'md5' });
      const verification = verifyChecksum(testData, md5Result);

      expect(verification.isValid).toBe(true);
      expect(verification.algorithm).toBe('md5');
    });

    it('should handle truncated checksums', () => {
      const original = generateChecksum(testData, { truncate: 16 });
      const verification = verifyChecksum(testData, original);

      expect(verification.isValid).toBe(true);
    });

    it('should detect data tampering', () => {
      const original = generateChecksum(testData);
      const verification = verifyChecksum('tampered data', original);

      expect(verification.isValid).toBe(false);
      expect(verification.actual).not.toBe(verification.expected);
    });

    it('should handle options correctly', () => {
      const original = generateChecksum(testData, { algorithm: 'sha1', salt: 'test' });
      const verification = verifyChecksum(testData, original.checksum, {
        algorithm: 'sha1',
        salt: 'test'
      });

      expect(verification.isValid).toBe(true);
    });
  });

  describe('generateSchemaChecksum', () => {
    const schemaData = {
      properties: {
        'Title': { type: 'title', id: 'title-id' },
        'Status': { type: 'select', id: 'status-id' }
      },
      retrieved_at: '2024-01-01T00:00:00Z',
      last_modified: '2024-01-01T00:00:00Z'
    };

    it('should generate schema checksum', () => {
      const result = generateSchemaChecksum(schemaData);

      expect(result.checksum).toBeTruthy();
      expect(result.algorithm).toBe('sha256');
      expect(result.metadata).toBeDefined();
    });

    it('should normalize schema data', () => {
      // Test with properties in different order
      const schema1 = {
        properties: {
          'A': { type: 'title' },
          'B': { type: 'select' }
        }
      };

      const schema2 = {
        properties: {
          'B': { type: 'select' },
          'A': { type: 'title' }
        }
      };

      const checksum1 = generateSchemaChecksum(schema1);
      const checksum2 = generateSchemaChecksum(schema2);

      expect(checksum1.checksum).toBe(checksum2.checksum);
    });

    it('should ignore timestamp fields', () => {
      const schemaWithTimestamp = { ...schemaData };
      const schemaWithoutTimestamp = {
        properties: schemaData.properties
      };

      const checksum1 = generateSchemaChecksum(schemaWithTimestamp);
      const checksum2 = generateSchemaChecksum(schemaWithoutTimestamp);

      expect(checksum1.checksum).toBe(checksum2.checksum);
    });

    it('should handle null or invalid data', () => {
      const result1 = generateSchemaChecksum(null);
      const result2 = generateSchemaChecksum({});

      expect(result1.checksum).toBeTruthy();
      expect(result2.checksum).toBeTruthy();
      expect(result1.checksum).not.toBe(result2.checksum);
    });
  });

  describe('generateBackupChecksum', () => {
    const backupData = {
      schemaData: { properties: {} },
      metadata: {
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T01:00:00Z',
        version: '1.0'
      }
    };

    it('should generate backup checksum excluding timestamps', () => {
      const result = generateBackupChecksum(backupData, false);

      expect(result.checksum).toBeTruthy();
      expect(result.algorithm).toBe('sha256');
      expect(result.metadata).toBeDefined();
    });

    it('should generate backup checksum including timestamps', () => {
      const result = generateBackupChecksum(backupData, true);

      expect(result.checksum).toBeTruthy();
      expect(result.algorithm).toBe('sha256');
    });

    it('should generate different checksums based on timestamp inclusion', () => {
      const withTimestamp = generateBackupChecksum(backupData, true);
      const withoutTimestamp = generateBackupChecksum(backupData, false);

      expect(withTimestamp.checksum).not.toBe(withoutTimestamp.checksum);
    });

    it('should handle backup without metadata', () => {
      const simpleBackup = { schemaData: { properties: {} } };
      const result = generateBackupChecksum(simpleBackup);

      expect(result.checksum).toBeTruthy();
    });
  });

  describe('verifyBackupIntegrity', () => {
    const validBackup = {
      schemaData: { properties: { title: { type: 'title' } } },
      metadata: { version: '1.0', createdAt: '2024-01-01T00:00:00Z' }
    };

    it('should verify valid backup structure', () => {
      const result = verifyBackupIntegrity(validBackup);

      expect(result.isValid).toBe(true);
      expect(result.dataIntegrity).toBe(true);
      expect(result.details).toHaveLength(0);
    });

    it('should verify backup with checksum', () => {
      const checksum = generateBackupChecksum(validBackup).checksum;
      const result = verifyBackupIntegrity(validBackup, checksum);

      expect(result.isValid).toBe(true);
      expect(result.checksumMatch).toBe(true);
      expect(result.dataIntegrity).toBe(true);
    });

    it('should detect missing schema data', () => {
      const invalidBackup = { metadata: { version: '1.0' } };
      const result = verifyBackupIntegrity(invalidBackup);

      expect(result.isValid).toBe(false);
      expect(result.dataIntegrity).toBe(false);
      expect(result.details.some(d => d.includes('Missing schema data'))).toBe(true);
    });

    it('should detect missing metadata', () => {
      const invalidBackup = { schemaData: { properties: {} } };
      const result = verifyBackupIntegrity(invalidBackup);

      expect(result.isValid).toBe(false);
      expect(result.dataIntegrity).toBe(false);
      expect(result.details.some(d => d.includes('Missing metadata'))).toBe(true);
    });

    it('should detect checksum mismatch', () => {
      const wrongChecksum = 'wrong-checksum';
      const result = verifyBackupIntegrity(validBackup, wrongChecksum);

      expect(result.isValid).toBe(false);
      expect(result.checksumMatch).toBe(false);
      expect(result.dataIntegrity).toBe(true);
      expect(result.details.some(d => d.includes('Checksum mismatch'))).toBe(true);
    });

    it('should handle null or invalid backup data', () => {
      const result1 = verifyBackupIntegrity(null);
      const result2 = verifyBackupIntegrity('not an object' as any);

      expect(result1.isValid).toBe(false);
      expect(result2.isValid).toBe(false);
    });
  });

  describe('generateMultipleChecksums', () => {
    it('should generate checksums with default algorithms', () => {
      const results = generateMultipleChecksums(testData);

      expect(Object.keys(results)).toEqual(['md5', 'sha1', 'sha256']);
      expect(results.md5.algorithm).toBe('md5');
      expect(results.sha1.algorithm).toBe('sha1');
      expect(results.sha256.algorithm).toBe('sha256');
    });

    it('should generate checksums with custom algorithms', () => {
      const algorithms: ChecksumAlgorithm[] = ['sha256', 'sha512'];
      const results = generateMultipleChecksums(testData, algorithms);

      expect(Object.keys(results)).toEqual(['sha256', 'sha512']);
      expect(results.sha256.algorithm).toBe('sha256');
      expect(results.sha512.algorithm).toBe('sha512');
    });

    it('should handle different data types', () => {
      const objectResults = generateMultipleChecksums(testObject);
      const bufferResults = generateMultipleChecksums(testBuffer);

      expect(Object.keys(objectResults)).toEqual(['md5', 'sha1', 'sha256']);
      expect(Object.keys(bufferResults)).toEqual(['md5', 'sha1', 'sha256']);
    });
  });

  describe('compareChecksums', () => {
    const checksums1 = generateMultipleChecksums(testData);
    const checksums2 = generateMultipleChecksums(testData); // Same data
    const checksums3 = generateMultipleChecksums('different data');

    it('should find all matches for identical data', () => {
      const comparison = compareChecksums(checksums1, checksums2);

      expect(comparison.overall).toBe(true);
      expect(comparison.matches).toEqual(['md5', 'sha1', 'sha256']);
      expect(comparison.mismatches).toHaveLength(0);
      expect(comparison.missing).toHaveLength(0);
    });

    it('should find all mismatches for different data', () => {
      const comparison = compareChecksums(checksums1, checksums3);

      expect(comparison.overall).toBe(false);
      expect(comparison.matches).toHaveLength(0);
      expect(comparison.mismatches).toEqual(['md5', 'sha1', 'sha256']);
      expect(comparison.missing).toHaveLength(0);
    });

    it('should detect missing algorithms', () => {
      const partial = { md5: checksums1.md5 };
      const comparison = compareChecksums(checksums1, partial);

      expect(comparison.overall).toBe(false);
      expect(comparison.matches).toEqual(['md5']);
      expect(comparison.missing).toEqual(['sha1', 'sha256']);
    });

    it('should handle string checksums', () => {
      const stringChecksums = {
        md5: checksums1.md5.checksum,
        sha1: checksums1.sha1.checksum
      };

      const comparison = compareChecksums(stringChecksums, checksums1);

      expect(comparison.matches).toContain('md5');
      expect(comparison.matches).toContain('sha1');
    });

    it('should handle mixed ChecksumResult and string types', () => {
      const mixed1 = {
        md5: checksums1.md5, // ChecksumResult
        sha1: checksums1.sha1.checksum // string
      };

      const mixed2 = {
        md5: checksums2.md5.checksum, // string
        sha1: checksums2.sha1 // ChecksumResult
      };

      const comparison = compareChecksums(mixed1, mixed2);

      expect(comparison.matches).toEqual(['md5', 'sha1']);
      expect(comparison.overall).toBe(true);
    });
  });

  describe('createIntegrityManifest', () => {
    const testFiles = {
      'file1.txt': 'Content of file 1',
      'file2.json': { key: 'value' },
      'file3.bin': Buffer.from('binary data')
    };

    it('should create integrity manifest for all files', () => {
      const manifest = createIntegrityManifest(testFiles);

      expect(Object.keys(manifest)).toEqual(['file1.txt', 'file2.json', 'file3.bin']);

      Object.values(manifest).forEach(result => {
        expect(result.algorithm).toBe('sha256');
        expect(result.checksum).toBeTruthy();
        expect(result.metadata).toBeDefined();
      });
    });

    it('should generate consistent checksums', () => {
      const manifest1 = createIntegrityManifest(testFiles);
      const manifest2 = createIntegrityManifest(testFiles);

      Object.keys(manifest1).forEach(filename => {
        expect(manifest1[filename].checksum).toBe(manifest2[filename].checksum);
      });
    });

    it('should handle empty file list', () => {
      const manifest = createIntegrityManifest({});

      expect(Object.keys(manifest)).toHaveLength(0);
    });
  });

  describe('verifyIntegrityManifest', () => {
    const testFiles = {
      'file1.txt': 'Content of file 1',
      'file2.json': { key: 'value' }
    };
    const manifest = createIntegrityManifest(testFiles);

    it('should verify valid files against manifest', () => {
      const verification = verifyIntegrityManifest(testFiles, manifest);

      expect(verification.overall).toBe(true);
      expect(verification.valid).toEqual(['file1.txt', 'file2.json']);
      expect(verification.invalid).toHaveLength(0);
      expect(verification.missing).toHaveLength(0);
      expect(verification.extra).toHaveLength(0);
    });

    it('should detect invalid files', () => {
      const tamperedFiles = {
        'file1.txt': 'Tampered content',
        'file2.json': { key: 'value' }
      };

      const verification = verifyIntegrityManifest(tamperedFiles, manifest);

      expect(verification.overall).toBe(false);
      expect(verification.valid).toEqual(['file2.json']);
      expect(verification.invalid).toEqual(['file1.txt']);
    });

    it('should detect missing files', () => {
      const incompleteFiles = {
        'file1.txt': 'Content of file 1'
        // file2.json is missing
      };

      const verification = verifyIntegrityManifest(incompleteFiles, manifest);

      expect(verification.overall).toBe(false);
      expect(verification.valid).toEqual(['file1.txt']);
      expect(verification.missing).toEqual(['file2.json']);
    });

    it('should detect extra files', () => {
      const filesWithExtra = {
        ...testFiles,
        'extra.txt': 'Extra file content'
      };

      const verification = verifyIntegrityManifest(filesWithExtra, manifest);

      expect(verification.overall).toBe(true); // Extra files don't make it invalid
      expect(verification.valid).toEqual(['file1.txt', 'file2.json']);
      expect(verification.extra).toEqual(['extra.txt']);
    });

    it('should handle empty manifest', () => {
      const verification = verifyIntegrityManifest(testFiles, {});

      expect(verification.overall).toBe(true); // No requirements to violate
      expect(verification.extra).toEqual(['file1.txt', 'file2.json']);
    });

    it('should handle empty file list', () => {
      const verification = verifyIntegrityManifest({}, manifest);

      expect(verification.overall).toBe(false);
      expect(verification.missing).toEqual(['file1.txt', 'file2.json']);
    });
  });

  describe('edge cases and error handling', () => {
    it('should handle very large data', () => {
      const largeData = 'x'.repeat(100000);
      const result = generateChecksum(largeData);

      expect(result.checksum).toBeTruthy();
      expect(result.metadata?.dataSize).toBe(100000);
    });

    it('should handle binary data', () => {
      const binaryData = Buffer.from([0x00, 0x01, 0x02, 0xFF, 0xFE, 0xFD]);
      const result = generateChecksum(binaryData);

      expect(result.checksum).toBeTruthy();
    });

    it('should handle complex nested objects', () => {
      const complexObject = {
        level1: {
          level2: {
            level3: {
              array: [1, 2, { nested: true }],
              null_value: null,
              undefined_value: undefined
            }
          }
        }
      };

      const result = generateChecksum(complexObject);

      expect(result.checksum).toBeTruthy();

      // Should be consistent
      const result2 = generateChecksum(complexObject);
      expect(result.checksum).toBe(result2.checksum);
    });

    it('should handle circular references in objects', () => {
      const circularObj: any = { name: 'test' };
      circularObj.self = circularObj;

      // Should handle gracefully (JSON.stringify will throw, but should be caught)
      expect(() => generateChecksum(circularObj)).not.toThrow();
    });

    it('should validate checksum options', () => {
      const invalidOptions = {
        algorithm: 'invalid-algorithm' as any,
        encoding: 'invalid-encoding' as any
      };

      // Should either use default or handle gracefully
      expect(() => generateChecksum(testData, invalidOptions)).not.toThrow();
    });

    it('should handle zero-length truncation', () => {
      const result = generateChecksum(testData, { truncate: 0 });

      expect(result.checksum).toBe('');
      expect(result.length).toBe(0);
    });

    it('should handle negative truncation', () => {
      const result = generateChecksum(testData, { truncate: -5 });

      // Should either ignore or handle gracefully
      expect(result.checksum).toBeTruthy();
    });
  });
});