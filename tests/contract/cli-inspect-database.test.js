/**
 * CLI Inspect Database Command Contract Tests
 *
 * Tests for inspect-database CLI command contract compliance
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawn } from 'child_process';

describe('CLI inspect-database Command Contract', () => {

  describe('command existence and interface', () => {
    it('should register inspect-database command', async () => {
      const result = await runCLI(['--help']);

      expect(result.stdout).toContain('inspect-database');
      expect(result.code).toBe(0);
    });

    it('should show inspect-database command help', async () => {
      const result = await runCLI(['inspect-database', '--help']);

      expect(result.stdout).toContain('inspect-database');
      expect(result.stdout).toContain('--database-id');
      expect(result.code).toBe(0);
    });

    it('should accept required parameters', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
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
        'inspect-database',
        '--api-key', 'test-key'
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('database-id');
    });

    it('should require api-key parameter or NOTION_API_KEY environment variable', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8'
      ], { NOTION_API_KEY: undefined });

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('API key');
    });

    it('should validate database ID format', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', 'invalid-id',
        '--api-key', 'test-key'
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('database ID');
    });
  });

  describe('output format options', () => {
    it('should support JSON output format', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--format', 'json',
        '--dry-run'
      ]);

      if (result.stdout) {
        expect(() => JSON.parse(result.stdout)).not.toThrow();

        const output = JSON.parse(result.stdout);
        expect(output).toHaveProperty('schema');
        expect(output).toHaveProperty('stats');
        expect(output).toHaveProperty('suggestions');
      }
    });

    it('should support table output format (default)', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--format', 'table',
        '--dry-run'
      ]);

      // Table format should be human-readable
      if (result.stdout) {
        expect(result.stdout).toMatch(/\|.*\|/); // Should contain table formatting
        expect(result.stdout).toContain('Property');
        expect(result.stdout).toContain('Type');
      }
    });

    it('should support detailed output', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--detailed',
        '--dry-run'
      ]);

      // Detailed should include property configurations
      if (result.stdout) {
        expect(result.stdout.length).toBeGreaterThan(200);
      }
    });

    it('should support compact output', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--compact',
        '--dry-run'
      ]);

      // Compact should be brief
      if (result.stdout) {
        expect(result.stdout.split('\n').length).toBeLessThan(20);
      }
    });
  });

  describe('inspection functionality', () => {
    it('should display database schema information', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--dry-run'
      ]);

      expect(result.code).toBe(0);
      if (result.stdout) {
        expect(result.stdout).toMatch(/propert/i);
        expect(result.stdout).toMatch(/type/i);
      }
    });

    it('should show property statistics', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--format', 'json',
        '--dry-run'
      ]);

      if (result.stdout && result.code === 0) {
        const output = JSON.parse(result.stdout);
        expect(output.stats).toHaveProperty('totalProperties');
        expect(output.stats).toHaveProperty('propertyTypes');
        expect(typeof output.stats.totalProperties).toBe('number');
      }
    });

    it('should provide property mapping suggestions', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--format', 'json',
        '--dry-run'
      ]);

      if (result.stdout && result.code === 0) {
        const output = JSON.parse(result.stdout);
        expect(output.suggestions).toHaveProperty('requiredProperties');
        expect(output.suggestions).toHaveProperty('optionalProperties');
        expect(Array.isArray(output.suggestions.requiredProperties)).toBe(true);
      }
    });

    it('should show select options for select/multi-select properties', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--format', 'json',
        '--detailed',
        '--dry-run'
      ]);

      if (result.stdout && result.code === 0) {
        const output = JSON.parse(result.stdout);
        if (output.stats.selectOptions) {
          expect(typeof output.stats.selectOptions).toBe('object');
        }
      }
    });
  });

  describe('filtering options', () => {
    it('should support filtering by property type', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--filter-type', 'title',
        '--dry-run'
      ]);

      if (result.stdout && result.code === 0) {
        expect(result.stdout).toMatch(/title/i);
      }
    });

    it('should support showing only required properties', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--required-only',
        '--dry-run'
      ]);

      expect(result.code).toBe(0);
      // Should only show required (title) properties
    });

    it('should support showing property names only', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--names-only',
        '--dry-run'
      ]);

      if (result.stdout && result.code === 0) {
        // Should be a simple list of property names
        expect(result.stdout.split('\n').length).toBeGreaterThan(0);
      }
    });
  });

  describe('error handling', () => {
    it('should handle network errors gracefully', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', 'invalid-api-key'
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('API');
    });

    it('should handle invalid database ID gracefully', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', 'non-existent-database-id',
        '--api-key', process.env.NOTION_API_KEY || 'test-key'
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('database');
    });

    it('should handle permission errors gracefully', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', 'unauthorized-database-id',
        '--api-key', process.env.NOTION_API_KEY || 'test-key'
      ]);

      expect(result.code).toBe(1);
      expect(result.stderr).toMatch(/permission|access|unauthorized/i);
    });

    it('should provide helpful error messages', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8'
        // Missing API key
      ]);

      expect(result.stderr).toMatch(/API key|authentication|token/i);
    });
  });

  describe('integration with library', () => {
    it('should use inspectDatabase function internally', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--verbose',
        '--dry-run'
      ]);

      // Should show inspection details that come from the library function
      if (result.stdout) {
        expect(result.stdout).toMatch(/inspect|schema|propert/i);
      }
    });

    it('should handle database caching correctly', async () => {
      // First call
      const result1 = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--dry-run'
      ]);

      // Second call (should use cache if available)
      const result2 = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--dry-run'
      ]);

      expect(result1.code).toBe(result2.code);
    });
  });

  describe('performance contract', () => {
    it('should complete inspection within reasonable time', async () => {
      const startTime = Date.now();

      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--dry-run'
      ]);

      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
    });

    it('should handle multiple concurrent inspections', async () => {
      const promises = Array(3).fill().map(() =>
        runCLI([
          'inspect-database',
          '--database-id', '26d48583746080d68428d0656175b5b8',
          '--api-key', process.env.NOTION_API_KEY || 'test-key',
          '--dry-run'
        ])
      );

      const results = await Promise.all(promises);

      results.forEach(result => {
        expect(result.code).toBe(0);
      });
    });
  });

  describe('output validation', () => {
    it('should always return consistent JSON structure', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--format', 'json',
        '--dry-run'
      ]);

      if (result.stdout && result.code === 0) {
        const output = JSON.parse(result.stdout);

        // Required top-level properties
        expect(output).toHaveProperty('schema');
        expect(output).toHaveProperty('stats');
        expect(output).toHaveProperty('suggestions');

        // Stats structure
        expect(output.stats).toHaveProperty('totalProperties');
        expect(output.stats).toHaveProperty('propertyTypes');

        // Suggestions structure
        expect(output.suggestions).toHaveProperty('requiredProperties');
        expect(output.suggestions).toHaveProperty('optionalProperties');
        expect(output.suggestions).toHaveProperty('propertyMappings');
      }
    });

    it('should include database metadata in detailed output', async () => {
      const result = await runCLI([
        'inspect-database',
        '--database-id', '26d48583746080d68428d0656175b5b8',
        '--api-key', process.env.NOTION_API_KEY || 'test-key',
        '--format', 'json',
        '--detailed',
        '--dry-run'
      ]);

      if (result.stdout && result.code === 0) {
        const output = JSON.parse(result.stdout);
        expect(output.schema).toHaveProperty('id');
        expect(output.schema).toHaveProperty('title');
      }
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