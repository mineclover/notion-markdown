/**
 * Test Utilities
 *
 * Common utilities for testing CLI commands, API responses, and file operations
 */

import { spawn, ChildProcess } from 'child_process';
import { join } from 'path';
import { mkdirSync, rmSync, existsSync } from 'fs';

export interface CLIResult {
  code: number | null;
  stdout: string;
  stderr: string;
  signal: string | null;
}

/**
 * Run CLI command with improved error handling and timeout
 */
export async function runCLI(args: string[], options: {
  timeout?: number;
  cwd?: string;
  env?: Record<string, string>;
} = {}): Promise<CLIResult> {
  const { timeout = 30000, cwd = process.cwd(), env = {} } = options;

  return new Promise((resolve, reject) => {
    const cliPath = join(cwd, 'dist/lib/notion-markdown/cli/index.js');
    const child: ChildProcess = spawn('node', [cliPath, ...args], {
      cwd,
      env: { ...process.env, ...env },
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';
    let timeoutId: NodeJS.Timeout;

    // Set up timeout
    if (timeout > 0) {
      timeoutId = setTimeout(() => {
        child.kill('SIGTERM');
        reject(new Error(`CLI command timed out after ${timeout}ms`));
      }, timeout);
    }

    // Collect output
    if (child.stdout) {
      child.stdout.on('data', (data) => {
        stdout += data.toString();
      });
    }

    if (child.stderr) {
      child.stderr.on('data', (data) => {
        stderr += data.toString();
      });
    }

    // Handle process completion
    child.on('close', (code, signal) => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }

      resolve({
        code,
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        signal
      });
    });

    child.on('error', (error) => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      reject(error);
    });
  });
}

/**
 * Create temporary test directory with cleanup
 */
export class TempDirectory {
  public readonly path: string;

  constructor(prefix: string = 'test-temp') {
    this.path = join(process.cwd(), `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
    mkdirSync(this.path, { recursive: true });
  }

  cleanup(): void {
    if (existsSync(this.path)) {
      try {
        rmSync(this.path, { recursive: true, force: true });
      } catch (err) {
        console.warn(`Failed to cleanup temp directory: ${this.path}`, err);
      }
    }
  }
}

/**
 * Enhanced error assertions for API responses
 */
export function expectValidationError(result: CLIResult, expectedMessage?: string): void {
  expect(result.code).not.toBe(0);

  const errorOutput = result.stderr || result.stdout;
  expect(errorOutput).toBeTruthy();

  if (expectedMessage) {
    expect(errorOutput).toMatch(new RegExp(expectedMessage, 'i'));
  }
}

/**
 * Retry utility for flaky API tests
 */
export async function retryAsync<T>(
  fn: () => Promise<T>,
  maxAttempts: number = 3,
  delay: number = 1000
): Promise<T> {
  let lastError: Error;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      if (attempt === maxAttempts) {
        break;
      }

      // Wait before retry
      await new Promise(resolve => setTimeout(resolve, delay * attempt));
    }
  }

  throw new Error(`Failed after ${maxAttempts} attempts. Last error: ${lastError.message}`);
}

/**
 * Mock environment variables for tests
 */
export class MockEnvironment {
  private originalEnv: Record<string, string | undefined> = {};

  set(key: string, value: string): void {
    if (!(key in this.originalEnv)) {
      this.originalEnv[key] = process.env[key];
    }
    process.env[key] = value;
  }

  unset(key: string): void {
    if (!(key in this.originalEnv)) {
      this.originalEnv[key] = process.env[key];
    }
    delete process.env[key];
  }

  restore(): void {
    for (const [key, value] of Object.entries(this.originalEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    this.originalEnv = {};
  }
}

/**
 * Database ID validation utility
 */
export function isValidDatabaseId(id: string): boolean {
  // Notion database IDs are 32 characters long, alphanumeric
  return /^[a-f0-9]{32}$/i.test(id.replace(/-/g, ''));
}

/**
 * JSON output parser with error handling
 */
export function parseJSONOutput(output: string): any {
  try {
    // Extract JSON from output that might contain other text
    const jsonMatch = output.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(output);
  } catch (error) {
    throw new Error(`Failed to parse JSON output: ${output}`);
  }
}