import { defineConfig } from 'vitest/config';
import { config } from 'dotenv';

// Load environment variables from .env file
config();

// Verify environment is loaded
console.log('Environment loaded. NOTION_API_KEY available:', !!process.env.NOTION_API_KEY);

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    // Separate timeouts for different test types
    testTimeout: process.env.TEST_TYPE === 'unit' ? 10000 : 30000,
    // Run tests sequentially to prevent memory issues
    maxConcurrency: 1,
    // Retry failed tests (in case of rate limiting)
    retry: process.env.TEST_TYPE === 'unit' ? 0 : 2,
    // Group tests by file to minimize API conflicts
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true, // Always use single fork to reduce memory
        isolate: false
      }
    },
    // Ensure environment variables are passed to test processes
    env: {
      ...process.env,
      NODE_ENV: 'test'
    },
    // Test isolation and cleanup
    isolate: false, // Disable isolation to reduce memory usage
    // Coverage settings
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'dist/',
        'tests/',
        '**/*.test.{ts,js}',
        '**/*.config.{ts,js}'
      ]
    },
    // Better test output
    reporters: process.env.CI ? ['verbose', 'json'] : ['verbose'],
    // File patterns for different test types
    include: process.env.TEST_TYPE ? [`tests/${process.env.TEST_TYPE}/**/*.test.{ts,js}`] : ['tests/**/*.test.{ts,js}']
  },
});