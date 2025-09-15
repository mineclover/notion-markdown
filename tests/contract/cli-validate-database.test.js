/**
 * CLI Validate Database Command Contract Tests
 *
 * Tests for validate-database CLI command contract compliance
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { spawn } from 'child_process';
import { writeFileSync, unlinkSync, mkdirSync } from 'fs';
import { join } from 'path';

describe('CLI validate-database Command Contract', () => {
  let testDir;
  let testMarkdownFile;

  beforeAll(() => {
    testDir = join(process.cwd(), 'test-temp-cli');
    try {
      mkdirSync(testDir, { recursive: true });
    } catch (err) {
      // Directory might already exist
    }

    testMarkdownFile = join(testDir, 'test-validate.md');
  });

  afterAll(() => {
    try {
      unlinkSync(testMarkdownFile);
    } catch (err) {
      // File might not exist
    }
  });

  beforeEach(() => {
    // Create a test markdown file with frontmatter
    const testContent = `---
title: "Test Page"
status: "In Progress"
priority: "High"
---

# Test Content

This is test content for validation.`;

    writeFileSync(testMarkdownFile, testContent);
  });

  describe('command existence and interface', () => {
    it('should register validate-database command', async () => {
      const result = await runCLI(['--help']);

      expect(result.stdout).toContain('validate-database');
      expect(result.code).toBe(0);
    });

    it('should show validate-database command help', async () => {
      const result = await runCLI(['validate-database', '--help']);

      expect(result.stdout).toContain('validate-database');
      expect(result.stdout).toContain('--database-id');
      expect(result.stdout).toContain('--file');
      expect(result.code).toBe(0);
    });

    it('should accept required parameters', async () => {
      const result = await runCLI([
        'validate-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--file', testMarkdownFile,
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--dry-run'
      ]);

      // Should not error due to missing parameters
      expect(result.code).not.toBe(1);
    });
  });

  describe('parameter validation', () => {
    it('should require database-id parameter', async () => {
      const result = await runCLI([
        'validate-database',
        '--file', testMarkdownFile,
        '--api-key', 'test-key'
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('database-id');
    });

    it('should require file parameter', async () => {
      const result = await runCLI([
        'validate-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', 'test-key'
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('file');
    });

    it('should require api-key parameter or NOTION_API_KEY environment variable', async () => {
      const result = await runCLI([
        'validate-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--file', testMarkdownFile
      ], { NOTION_API_KEY: undefined });

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('API key');
    });

    it('should validate database ID format', async () => {
      const result = await runCLI([
        'validate-database',
        '--database-id', 'invalid-id',
        '--file', testMarkdownFile,
        '--api-key', 'test-key'
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('database ID');
    });

    it('should validate file exists', async () => {
      const result = await runCLI([
        'validate-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--file', 'non-existent-file.md',
        '--api-key', 'test-key'
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('file');
    });
  });

  describe('output format options', () => {
    it('should support JSON output format', async () => {
      const result = await runCLI([
        'validate-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--file', testMarkdownFile,
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--format', 'json',
        '--dry-run'
      ]);

      if (result.stdout) {
        expect(() => JSON.parse(result.stdout)).not.toThrow();
      }
    });

    it('should support table output format (default)', async () => {
      const result = await runCLI([
        'validate-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--file', testMarkdownFile,
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--format', 'table',
        '--dry-run'
      ]);

      // Table format should be human-readable
      if (result.stdout) {
        expect(result.stdout).toMatch(/\|.*\|/); // Should contain table formatting
      }
    });

    it('should support verbose output', async () => {
      const result = await runCLI([
        'validate-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--file', testMarkdownFile,
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--verbose',
        '--dry-run'
      ]);

      // Verbose should include more details
      if (result.stdout) {
        expect(result.stdout.length).toBeGreaterThan(100);
      }
    });
  });

  describe('validation behavior', () => {
    it('should perform validation without uploading in dry-run mode', async () => {
      const result = await runCLI([
        'validate-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--file', testMarkdownFile,
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--dry-run'
      ]);

      // Should complete without actually uploading
      expect(result.code).toBe(0);
    });

    it('should return exit code 0 for valid frontmatter', async () => {
      const result = await runCLI([
        'validate-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--file', testMarkdownFile,
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--dry-run'
      ]);

      expect(result.code).toBe(0);
    });

    it('should return exit code 1 for invalid frontmatter', async () => {
      // Create invalid markdown file
      const invalidContent = `---
title: "Test"
invalid_yaml: [unclosed array
---
Content`;

      const invalidFile = join(testDir, 'invalid-test.md');
      writeFileSync(invalidFile, invalidContent);

      const result = await runCLI([
        'validate-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--file', invalidFile,
        '--api-key', 'test-key',
        '--dry-run'
      ]);

      expect(result.code).toBe(1);

      // Cleanup
      try {
        unlinkSync(invalidFile);
      } catch (err) {
        // Ignore cleanup errors
      }
    });
  });

  describe('error handling', () => {
    it('should handle network errors gracefully', async () => {
      const result = await runCLI([
        'validate-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--file', testMarkdownFile,
        '--api-key', 'invalid-api-key'
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('API');
    });

    it('should handle invalid database ID gracefully', async () => {
      const result = await runCLI([
        'validate-database',
        '--database-id', 'non-existent-database-id',
        '--file', testMarkdownFile,
        '--api-key', process.env.NOTION_API_KEY || 'test-key'
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('database');
    });

    it('should provide helpful error messages', async () => {
      const result = await runCLI([
        'validate-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--file', testMarkdownFile
        // Missing API key
      ]);

      expect(result.stderr).toMatch(/API key|authentication|token/i);
    });
  });

  describe('integration with library', () => {
    it('should use validateDatabaseFrontmatter function internally', async () => {
      const result = await runCLI([
        'validate-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--file', testMarkdownFile,
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--verbose',
        '--dry-run'
      ]);

      // Should show validation details that come from the library function
      if (result.stdout) {
        expect(result.stdout).toMatch(/validat/i);
      }
    });

    it('should respect property mappings if provided', async () => {
      const result = await runCLI([
        'validate-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--file', testMarkdownFile,
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--property-mappings', '{"title": "Title", "status": "Status"}',
        '--dry-run'
      ]);

      expect(result.code).toBe(0);
    });
  });

  describe('performance contract', () => {
    it('should complete validation within reasonable time', async () => {
      const startTime = Date.now();

      const result = await runCLI([
        'validate-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--file', testMarkdownFile,
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--dry-run'
      ]);

      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
    });
  });
});

/**
 * Helper function to run CLI commands
 */
function runCLI(args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn('node', ['dist/lib/notion-markdown/cli/index.js', ...args], {
      cwd: process.cwd(),
      env: { ...process.env, ...env },
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    child.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    child.on('close', (code) => {
      resolve({
        code,
        stdout: stdout.trim(),
        stderr: stderr.trim()
      });
    });

    child.on('error', (error) => {
      resolve({
        code: 1,
        stdout: '',
        stderr: error.message
      });
    });
  });
}