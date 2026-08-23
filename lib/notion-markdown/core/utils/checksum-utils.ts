/**
 * Checksum Utilities
 *
 * Advanced checksum generation and verification utilities for data integrity
 * validation in backup and sync operations
 */

import { createHash, createHmac } from "crypto";

export type ChecksumAlgorithm = "md5" | "sha1" | "sha256" | "sha512";

export interface ChecksumOptions {
	algorithm?: ChecksumAlgorithm;
	encoding?: "hex" | "base64" | "base64url";
	truncate?: number;
	salt?: string;
	includeMetadata?: boolean;
}

export interface ChecksumResult {
	checksum: string;
	algorithm: ChecksumAlgorithm;
	encoding: string;
	length: number;
	metadata?: {
		timestamp: string;
		dataSize: number;
		version: string;
	};
}

export interface VerificationResult {
	isValid: boolean;
	expected: string;
	actual: string;
	algorithm: ChecksumAlgorithm;
	details?: {
		matchType: "exact" | "truncated" | "different_encoding";
		confidence: number;
	};
}

const SUPPORTED_ALGORITHMS = new Set<ChecksumAlgorithm>([
	"md5",
	"sha1",
	"sha256",
	"sha512",
]);
const SUPPORTED_ENCODINGS = new Set<NonNullable<ChecksumOptions["encoding"]>>([
	"hex",
	"base64",
	"base64url",
]);

function normalizeOptions(
	options: ChecksumOptions,
): Required<
	Pick<ChecksumOptions, "algorithm" | "encoding" | "includeMetadata">
> &
	Pick<ChecksumOptions, "truncate" | "salt"> {
	return {
		algorithm: SUPPORTED_ALGORITHMS.has(options.algorithm as ChecksumAlgorithm)
			? (options.algorithm as ChecksumAlgorithm)
			: "sha256",
		encoding: SUPPORTED_ENCODINGS.has(
			options.encoding as NonNullable<ChecksumOptions["encoding"]>,
		)
			? (options.encoding as NonNullable<ChecksumOptions["encoding"]>)
			: "hex",
		includeMetadata: options.includeMetadata ?? false,
		truncate: options.truncate,
		salt: options.salt,
	};
}

function serializeData(data: string | Buffer | object): string {
	if (Buffer.isBuffer(data)) {
		return data.toString();
	}

	if (typeof data !== "object" || data === null) {
		return String(data);
	}

	const seen = new WeakSet<object>();
	return JSON.stringify(data, (_key, value) => {
		if (typeof value === "object" && value !== null) {
			if (seen.has(value)) {
				return "[Circular]";
			}
			seen.add(value);
		}
		return value;
	});
}

/**
 * Generate a checksum for any data
 */
export function generateChecksum(
	data: string | Buffer | object,
	options: ChecksumOptions = {},
): ChecksumResult {
	const { algorithm, encoding, truncate, salt, includeMetadata } =
		normalizeOptions(options);
	let dataString = serializeData(data);

	// Add salt if provided
	if (salt) {
		dataString = salt + dataString;
	}

	// Create hash
	const hash = createHash(algorithm);
	hash.update(dataString);

	let checksum = hash.digest(encoding);

	// Truncate if requested
	if (truncate !== undefined && truncate >= 0) {
		checksum = checksum.substring(0, truncate);
	}

	const result: ChecksumResult = {
		checksum,
		algorithm,
		encoding,
		length: checksum.length,
	};

	// Add metadata if requested
	if (includeMetadata) {
		result.metadata = {
			timestamp: new Date().toISOString(),
			dataSize: dataString.length,
			version: "1.0",
		};
	}

	return result;
}

/**
 * Generate a quick 8-character checksum for identifiers
 */
export function generateQuickChecksum(data: string | object): string {
	return generateChecksum(data, {
		algorithm: "md5",
		truncate: 8,
	}).checksum;
}

/**
 * Generate a secure checksum with salt
 */
export function generateSecureChecksum(
	data: string | Buffer | object,
	salt: string,
	options: Omit<ChecksumOptions, "salt"> = {},
): ChecksumResult {
	return generateChecksum(data, {
		...options,
		algorithm: options.algorithm || "sha256",
		salt,
	});
}

/**
 * Generate HMAC-based checksum for authentication
 */
export function generateHMACChecksum(
	data: string | Buffer | object,
	secret: string,
	options: ChecksumOptions = {},
): ChecksumResult {
	const { algorithm, encoding, truncate } = normalizeOptions(options);
	const dataString = serializeData(data);

	// Create HMAC
	const hmac = createHmac(algorithm, secret);
	hmac.update(dataString);

	let checksum = hmac.digest(encoding);

	// Truncate if requested
	if (truncate !== undefined && truncate >= 0) {
		checksum = checksum.substring(0, truncate);
	}

	return {
		checksum,
		algorithm,
		encoding,
		length: checksum.length,
	};
}

/**
 * Verify a checksum against data
 */
export function verifyChecksum(
	data: string | Buffer | object,
	expectedChecksum: string | ChecksumResult,
	options: ChecksumOptions = {},
): VerificationResult {
	// Handle ChecksumResult input
	let expected: string;
	let algorithm: ChecksumAlgorithm;
	let encoding: string;

	if (typeof expectedChecksum === "string") {
		expected = expectedChecksum;
		algorithm = options.algorithm || "sha256";
		encoding = options.encoding || "hex";
	} else {
		expected = expectedChecksum.checksum;
		algorithm = expectedChecksum.algorithm;
		encoding = expectedChecksum.encoding;
	}

	// Generate actual checksum using the same parameters
	const actualResult = generateChecksum(data, {
		...options,
		algorithm,
		encoding: encoding as any,
		truncate: expected.length < 64 ? expected.length : undefined,
	});

	const isValid = actualResult.checksum === expected;

	return {
		isValid,
		expected,
		actual: actualResult.checksum,
		algorithm,
		details: {
			matchType: isValid ? "exact" : "different_encoding",
			confidence: isValid ? 1.0 : 0.0,
		},
	};
}

/**
 * Generate a checksum for database schema data
 */
export function generateSchemaChecksum(schemaData: any): ChecksumResult {
	// Normalize schema data for consistent checksums
	const normalizedData = normalizeSchemaData(schemaData);

	return generateChecksum(normalizedData, {
		algorithm: "sha256",
		includeMetadata: true,
	});
}

/**
 * Generate a checksum for backup data
 */
export function generateBackupChecksum(
	backupData: any,
	includeTimestamp = false,
): ChecksumResult {
	// Create a copy without timestamp if needed
	const dataForChecksum = includeTimestamp
		? backupData
		: {
				...backupData,
				metadata: backupData.metadata
					? {
							...backupData.metadata,
							createdAt: undefined,
							updatedAt: undefined,
						}
					: undefined,
			};

	return generateChecksum(dataForChecksum, {
		algorithm: "sha256",
		includeMetadata: true,
	});
}

/**
 * Verify backup data integrity
 */
export function verifyBackupIntegrity(
	backupData: any,
	expectedChecksum?: string,
): {
	isValid: boolean;
	checksumMatch?: boolean;
	dataIntegrity: boolean;
	details: string[];
} {
	const details: string[] = [];
	let checksumMatch: boolean | undefined = undefined;

	// Basic structure validation
	let dataIntegrity = true;

	if (!backupData || typeof backupData !== "object") {
		dataIntegrity = false;
		details.push("Backup data is not a valid object");
		return { isValid: false, dataIntegrity, details };
	}

	if (!backupData.schemaData) {
		dataIntegrity = false;
		details.push("Missing schema data");
	}

	if (!backupData.metadata) {
		dataIntegrity = false;
		details.push("Missing metadata");
	}

	// Checksum validation if provided
	if (expectedChecksum && dataIntegrity) {
		const actualChecksum = generateBackupChecksum(backupData, false);
		checksumMatch = actualChecksum.checksum === expectedChecksum;
		if (!checksumMatch) {
			details.push(
				`Checksum mismatch: expected ${expectedChecksum}, got ${actualChecksum.checksum}`,
			);
		}
	}

	const isValid = dataIntegrity && checksumMatch !== false;

	return {
		isValid,
		checksumMatch,
		dataIntegrity,
		details,
	};
}

/**
 * Generate multiple checksums for redundancy
 */
export function generateMultipleChecksums(
	data: string | Buffer | object,
	algorithms: ChecksumAlgorithm[] = ["md5", "sha1", "sha256"],
): Record<ChecksumAlgorithm, ChecksumResult> {
	const results: Record<string, ChecksumResult> = {};

	for (const algorithm of algorithms) {
		results[algorithm] = generateChecksum(data, { algorithm });
	}

	return results as Record<ChecksumAlgorithm, ChecksumResult>;
}

/**
 * Compare two sets of checksums
 */
export function compareChecksums(
	checksums1: Record<string, ChecksumResult | string>,
	checksums2: Record<string, ChecksumResult | string>,
): {
	matches: string[];
	mismatches: string[];
	missing: string[];
	overall: boolean;
} {
	const matches: string[] = [];
	const mismatches: string[] = [];
	const missing: string[] = [];

	// Check all algorithms in first set
	for (const algorithm of Object.keys(checksums1)) {
		if (!(algorithm in checksums2)) {
			missing.push(algorithm);
			continue;
		}

		const checksum1 =
			typeof checksums1[algorithm] === "string"
				? checksums1[algorithm]
				: (checksums1[algorithm] as ChecksumResult).checksum;

		const checksum2 =
			typeof checksums2[algorithm] === "string"
				? checksums2[algorithm]
				: (checksums2[algorithm] as ChecksumResult).checksum;

		if (checksum1 === checksum2) {
			matches.push(algorithm);
		} else {
			mismatches.push(algorithm);
		}
	}

	return {
		matches,
		mismatches,
		missing,
		overall: mismatches.length === 0 && missing.length === 0,
	};
}

/**
 * Normalize schema data for consistent checksums
 */
function normalizeSchemaData(schemaData: any): any {
	if (!schemaData || typeof schemaData !== "object") {
		return schemaData;
	}

	// Sort properties by name for consistent ordering
	if (schemaData.properties && typeof schemaData.properties === "object") {
		const sortedProperties: any = {};
		const propertyNames = Object.keys(schemaData.properties).sort();

		for (const name of propertyNames) {
			sortedProperties[name] = schemaData.properties[name];
		}

		return {
			...schemaData,
			properties: sortedProperties,
			// Remove timestamps that might change
			retrieved_at: undefined,
			last_modified: undefined,
		};
	}

	return schemaData;
}

/**
 * Create a file integrity manifest
 */
export function createIntegrityManifest(
	files: Record<string, string | Buffer | object>,
): Record<string, ChecksumResult> {
	const manifest: Record<string, ChecksumResult> = {};

	for (const [filename, content] of Object.entries(files)) {
		manifest[filename] = generateChecksum(content, {
			algorithm: "sha256",
			includeMetadata: true,
		});
	}

	return manifest;
}

/**
 * Verify files against an integrity manifest
 */
export function verifyIntegrityManifest(
	files: Record<string, string | Buffer | object>,
	manifest: Record<string, ChecksumResult>,
): {
	valid: string[];
	invalid: string[];
	missing: string[];
	extra: string[];
	overall: boolean;
} {
	const valid: string[] = [];
	const invalid: string[] = [];
	const missing: string[] = [];
	const extra: string[] = [];

	// Check files against manifest
	for (const [filename, expectedResult] of Object.entries(manifest)) {
		if (!(filename in files)) {
			missing.push(filename);
			continue;
		}

		const verification = verifyChecksum(files[filename], expectedResult);
		if (verification.isValid) {
			valid.push(filename);
		} else {
			invalid.push(filename);
		}
	}

	// Check for extra files
	for (const filename of Object.keys(files)) {
		if (!(filename in manifest)) {
			extra.push(filename);
		}
	}

	return {
		valid,
		invalid,
		missing,
		extra,
		overall: invalid.length === 0 && missing.length === 0,
	};
}
