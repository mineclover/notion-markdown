/**
 * Test setup file for Vitest
 * Configures rate limiting and API throttling for Notion API tests
 */

import { beforeEach, afterEach } from 'vitest';
import { config } from 'dotenv';

// Ensure environment variables are loaded before tests run
config();

// Verify critical environment variables are available
if (!process.env.NOTION_API_KEY) {
  console.warn('⚠️ NOTION_API_KEY not found in environment variables');
  console.warn('Some integration tests may fail');
}

// Rate limiting configuration for Notion API
const NOTION_RATE_LIMIT = {
  // Notion API allows 3 requests per second
  requestsPerSecond: 3,
  // Add delay between requests to respect rate limits
  delayBetweenRequests: 350, // ms (slightly more than 1000/3)
  // Maximum concurrent requests
  maxConcurrentRequests: 2,
};

// Global request counter and timing
let lastRequestTime = 0;
let requestCount = 0;
const requestQueue: Array<() => void> = [];
let isProcessingQueue = false;

/**
 * Rate limiting utility for API requests
 */
export async function waitForRateLimit(): Promise<void> {
  const now = Date.now();
  const timeSinceLastRequest = now - lastRequestTime;

  if (timeSinceLastRequest < NOTION_RATE_LIMIT.delayBetweenRequests) {
    const delay = NOTION_RATE_LIMIT.delayBetweenRequests - timeSinceLastRequest;
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  lastRequestTime = Date.now();
  requestCount++;
}

/**
 * Queue API requests to prevent rate limit violations
 */
export function queueApiRequest<T>(requestFn: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    requestQueue.push(async () => {
      try {
        await waitForRateLimit();
        const result = await requestFn();
        resolve(result);
      } catch (error) {
        reject(error);
      }
    });

    processQueue();
  });
}

async function processQueue(): Promise<void> {
  if (isProcessingQueue || requestQueue.length === 0) {
    return;
  }

  isProcessingQueue = true;

  while (requestQueue.length > 0) {
    const request = requestQueue.shift();
    if (request) {
      await request();
    }
  }

  isProcessingQueue = false;
}

/**
 * Reset rate limiting state before each test
 */
beforeEach(() => {
  lastRequestTime = 0;
  requestCount = 0;
});

/**
 * Log rate limiting stats after each test (if needed for debugging)
 */
afterEach(() => {
  if (process.env.DEBUG_RATE_LIMIT) {
    console.log(`Test completed. Total requests: ${requestCount}`);
  }
});

/**
 * Global rate limiting for integration tests
 */
export const RateLimiter = {
  waitForRateLimit,
  queueApiRequest,

  // Helper for tests that need to make multiple API calls
  async batchRequests<T>(requests: Array<() => Promise<T>>, batchSize = 2): Promise<T[]> {
    const results: T[] = [];

    for (let i = 0; i < requests.length; i += batchSize) {
      const batch = requests.slice(i, i + batchSize);
      const batchPromises = batch.map(request => queueApiRequest(request));
      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);

      // Add extra delay between batches
      if (i + batchSize < requests.length) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    return results;
  }
};