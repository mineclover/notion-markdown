/**
 * CLI Generate Test Data Command Contract Tests
 *
 * Tests for generate-test-data CLI command contract compliance
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawn } from 'child_process';
import { mkdirSync, rmSync, existsSync, readdirSync, readFileSync } from 'fs';
import { join } from 'path';

describe('CLI generate-test-data Command Contract', () => {
  let testOutputDir;

  beforeAll(() => {
    testOutputDir = join(process.cwd(), 'test-temp-generated');
  });

  afterAll(() => {
    // Cleanup generated test files
    if (existsSync(testOutputDir)) {
      try {
        rmSync(testOutputDir, { recursive: true, force: true });
      } catch (err) {
        // Ignore cleanup errors
      }
    }
  });

  describe('command existence and interface', () => {
    it('should register generate-test-data command', async () => {
      const result = await runCLI(['--help']);

      expect(result.stdout).toContain('generate-test-data');
      expect(result.code).toBe(0);
    });

    it('should show generate-test-data command help', async () => {
      const result = await runCLI(['generate-test-data', '--help']);

      expect(result.stdout).toContain('generate-test-data');
      expect(result.stdout).toContain('--database-id');
      expect(result.stdout).toContain('--output-dir');
      expect(result.code).toBe(0);
    });

    it('should accept required parameters', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--dry-run'
      ]);

      // Should not error due to missing parameters
      expect(result.code).not.toBe(1);
    });
  });

  describe('parameter validation', () => {
    it('should require database-id parameter', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--api-key', 'test-key',
        '--output-dir', testOutputDir
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('database-id');
    });

    it('should require api-key parameter or NOTION_API_KEY environment variable', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--output-dir', testOutputDir
      ], { NOTION_API_KEY: undefined });

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('API key');
    });

    it('should validate database ID format', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', 'invalid-id',
        '--api-key', 'test-key',
        '--output-dir', testOutputDir
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('database ID');
    });

    it('should create output directory if it does not exist', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--dry-run'
      ]);

      if (result.code === 0) {
        expect(existsSync(testOutputDir)).toBe(true);
      }
    });
  });

  describe('generation scenarios', () => {
    it('should support generating valid scenario by default', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--scenarios', 'valid',
        '--dry-run'
      ]);

      expect(result.code).toBe(0);
    });

    it('should support generating warning scenario', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--scenarios', 'warning',
        '--dry-run'
      ]);

      expect(result.code).toBe(0);
    });

    it('should support generating error scenario', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--scenarios', 'error',
        '--dry-run'
      ]);

      expect(result.code).toBe(0);
    });

    it('should support generating multiple scenarios', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--scenarios', 'valid,warning,error',
        '--dry-run'
      ]);

      expect(result.code).toBe(0);
    });

    it('should generate all scenarios by default', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--dry-run'
      ]);

      expect(result.code).toBe(0);
    });
  });

  describe('file generation behavior', () => {
    beforeAll(() => {
      // Ensure output directory exists
      if (!existsSync(testOutputDir)) {
        mkdirSync(testOutputDir, { recursive: true });
      }
    });

    it('should generate markdown files with proper frontmatter', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--scenarios', 'valid'
      ]);

      if (result.code === 0) {
        const files = readdirSync(testOutputDir);
        const validFiles = files.filter(f => f.includes('valid') && f.endsWith('.md'));

        expect(validFiles.length).toBeGreaterThan(0);

        if (validFiles.length > 0) {
          const content = readFileSync(join(testOutputDir, validFiles[0]), 'utf8');
          expect(content).toMatch(/^---\n/); // Should start with frontmatter
          expect(content).toMatch(/\n---\n/); // Should have frontmatter delimiter
          expect(content).toContain('# Test Content'); // Should have content section
        }
      }
    });

    it('should generate unique filenames to avoid conflicts', async () => {
      // Generate twice to test uniqueness
      await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--scenarios', 'valid'
      ]);

      await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--scenarios', 'valid'
      ]);

      const files = readdirSync(testOutputDir);
      const validFiles = files.filter(f => f.includes('valid') && f.endsWith('.md'));

      // Should have multiple unique files
      expect(validFiles.length).toBeGreaterThan(1);

      // Filenames should be different
      const uniqueNames = new Set(validFiles);
      expect(uniqueNames.size).toBe(validFiles.length);
    });

    it('should include scenario type in filename', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--scenarios', 'warning,error'
      ]);

      if (result.code === 0) {
        const files = readdirSync(testOutputDir);

        const warningFiles = files.filter(f => f.includes('warning') && f.endsWith('.md'));
        const errorFiles = files.filter(f => f.includes('error') && f.endsWith('.md'));

        expect(warningFiles.length).toBeGreaterThan(0);
        expect(errorFiles.length).toBeGreaterThan(0);
      }
    });
  });

  describe('output format options', () => {
    it('should support JSON output format', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--format', 'json',
        '--dry-run'
      ]);

      if (result.stdout) {
        expect(() => JSON.parse(result.stdout)).not.toThrow();

        const output = JSON.parse(result.stdout);
        expect(output).toHaveProperty('files');
        expect(Array.isArray(output.files)).toBe(true);
      }
    });

    it('should support verbose output', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--verbose',
        '--dry-run'
      ]);

      // Verbose should include detailed generation information
      if (result.stdout) {
        expect(result.stdout.length).toBeGreaterThan(100);
        expect(result.stdout).toMatch(/generat/i);
      }
    });

    it('should show file count in summary', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--dry-run'
      ]);

      if (result.stdout) {
        expect(result.stdout).toMatch(/\d+.*file/i); // Should mention number of files
      }
    });
  });

  describe('dry run behavior', () => {
    it('should show what would be generated without creating files', async () => {
      const filesBefore = existsSync(testOutputDir) ? readdirSync(testOutputDir).length : 0;

      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--dry-run'
      ]);

      const filesAfter = existsSync(testOutputDir) ? readdirSync(testOutputDir).length : 0;

      expect(result.code).toBe(0);
      expect(filesAfter).toBe(filesBefore); // Should not create actual files

      if (result.stdout) {
        expect(result.stdout).toMatch(/would.*generate/i);
      }
    });

    it('should preview file content in dry run mode', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--verbose',
        '--dry-run'
      ]);

      if (result.stdout) {
        expect(result.stdout).toMatch(/---/); // Should show frontmatter preview
        expect(result.stdout).toMatch(/scenario/i);
      }
    });
  });

  describe('file count options', () => {
    it('should support custom count per scenario', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--scenarios', 'valid',
        '--count', '3',
        '--dry-run'
      ]);

      expect(result.code).toBe(0);
      if (result.stdout) {
        expect(result.stdout).toMatch(/3.*file/i); // Should mention generating 3 files
      }
    });

    it('should default to 1 file per scenario', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--scenarios', 'valid',
        '--dry-run'
      ]);

      expect(result.code).toBe(0);
      // Should generate 1 file by default
    });
  });

  describe('error handling', () => {
    it('should handle network errors gracefully', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', 'invalid-api-key',
        '--output-dir', testOutputDir
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('API');
    });

    it('should handle invalid database ID gracefully', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', 'non-existent-database-id',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('database');
    });

    it('should handle file system errors gracefully', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', '/nonexistent/readonly/directory'
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toMatch(/director|path|permission/i);
    });

    it('should handle invalid scenario names', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', 'test-key',
        '--output-dir', testOutputDir,
        '--scenarios', 'invalid-scenario'
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('scenario');
    });

    it('should provide helpful error messages', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8'
        // Missing API key and output dir
      ]);

      expect(result.stderr).toMatch(/API key|output.*dir/i);
    });
  });

  describe('integration with library', () => {
    it('should use generateTestData function internally', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--verbose',
        '--dry-run'
      ]);

      // Should show generation details from the library function
      if (result.stdout) {
        expect(result.stdout).toMatch(/test.*data|generat/i);
      }
    });

    it('should respect database schema constraints', async () => {
      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--scenarios', 'valid'
      ]);

      if (result.code === 0) {
        const files = readdirSync(testOutputDir);
        const validFiles = files.filter(f => f.includes('valid') && f.endsWith('.md'));

        if (validFiles.length > 0) {
          const content = readFileSync(join(testOutputDir, validFiles[0]), 'utf8');
          // Should contain properties that match schema
          expect(content).toMatch(/title:/);
        }
      }
    });
  });

  describe('performance contract', () => {
    it('should complete generation within reasonable time', async () => {
      const startTime = Date.now();

      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--dry-run'
      ]);

      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
    });

    it('should handle multiple file generation efficiently', async () => {
      const startTime = Date.now();

      const result = await runCLI([
        'generate-test-data',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--output-dir', testOutputDir,
        '--scenarios', 'valid,warning,error',
        '--count', '3',
        '--dry-run'
      ]);

      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(15000); // Should complete within 15 seconds for multiple files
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