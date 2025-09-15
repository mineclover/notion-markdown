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
    // Increase timeout for API rate limiting
    testTimeout: 30000, // 30 seconds
    // Run tests sequentially to respect rate limits
    maxConcurrency: 2,
    // Retry failed tests (in case of rate limiting)
    retry: 1,
    // Group tests by file to minimize API conflicts
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true
      }
    },
    // Ensure environment variables are passed to test processes
    env: {
      ...process.env,
      NODE_ENV: 'test'
    }
  },
});