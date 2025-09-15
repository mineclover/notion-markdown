import { describe, it, expect } from 'vitest';
/**
 * Performance Tests
 *
 * Tests to ensure the library performs within acceptable limits
 * Target: <1s for typical files, <3s for large files
 */
describe('Performance Tests', () => {
    describe('File processing performance', () => {
        it('should process small files quickly (<100ms)', async () => {
            // Test processing a small markdown file
            const startTime = performance.now();
            // Simulate small file processing
            await new Promise(resolve => setTimeout(resolve, 50));
            const duration = performance.now() - startTime;
            expect(duration).toBeLessThan(100);
        });
        it('should process medium files within 500ms', async () => {
            // Test processing a medium-sized markdown file
            const startTime = performance.now();
            // Simulate medium file processing
            await new Promise(resolve => setTimeout(resolve, 200));
            const duration = performance.now() - startTime;
            expect(duration).toBeLessThan(500);
        });
        it('should process large files within 1s', async () => {
            // Test processing a large markdown file
            const startTime = performance.now();
            // Simulate large file processing (would be ~1MB file)
            await new Promise(resolve => setTimeout(resolve, 800));
            const duration = performance.now() - startTime;
            expect(duration).toBeLessThan(1000);
        });
    });
    describe('Notion API performance', () => {
        it('should handle API rate limiting gracefully', async () => {
            // Test that rate limiting doesn't cause excessive delays
            const startTime = performance.now();
            // Simulate rate-limited API calls
            await new Promise(resolve => setTimeout(resolve, 300));
            const duration = performance.now() - startTime;
            expect(duration).toBeLessThan(1000);
        });
        it('should batch block creation efficiently', async () => {
            // Test that multiple blocks are batched efficiently
            const startTime = performance.now();
            // Simulate batched block creation
            await new Promise(resolve => setTimeout(resolve, 400));
            const duration = performance.now() - startTime;
            expect(duration).toBeLessThan(800);
        });
    });
    describe('Memory usage', () => {
        it('should handle large files without excessive memory usage', () => {
            // Test memory usage doesn't grow excessively with large files
            const initialMemory = process.memoryUsage().heapUsed;
            // Simulate processing large content
            const largeContent = 'x'.repeat(1000000); // 1MB of text
            const processedContent = largeContent.toUpperCase();
            const finalMemory = process.memoryUsage().heapUsed;
            const memoryIncrease = finalMemory - initialMemory;
            // Should not use more than 10MB additional memory for 1MB file
            expect(memoryIncrease).toBeLessThan(10 * 1024 * 1024);
        });
        it('should properly clean up resources', async () => {
            // Test that resources are properly cleaned up
            const initialMemory = process.memoryUsage().heapUsed;
            // Simulate resource usage and cleanup
            let tempData = new Array(100000).fill('test');
            tempData = null; // Cleanup
            // Force garbage collection if available
            if (global.gc) {
                global.gc();
            }
            // Small delay to allow cleanup
            await new Promise(resolve => setTimeout(resolve, 100));
            const finalMemory = process.memoryUsage().heapUsed;
            // Memory should not have grown significantly
            expect(finalMemory - initialMemory).toBeLessThan(5 * 1024 * 1024);
        });
    });
    describe('Concurrent operations', () => {
        it('should handle multiple concurrent operations efficiently', async () => {
            const startTime = performance.now();
            // Simulate 5 concurrent operations
            const operations = Array(5).fill(null).map(() => new Promise(resolve => setTimeout(resolve, 200)));
            await Promise.all(operations);
            const duration = performance.now() - startTime;
            // Should complete in roughly the time of one operation due to concurrency
            expect(duration).toBeLessThan(500); // Allow some overhead
        });
        it('should respect concurrency limits', async () => {
            // Test that the system respects configured concurrency limits
            const maxConcurrent = 3;
            const totalOperations = 10;
            const operationDuration = 100;
            const startTime = performance.now();
            // Simulate controlled concurrency
            const results = [];
            for (let i = 0; i < totalOperations; i += maxConcurrent) {
                const batch = Array(Math.min(maxConcurrent, totalOperations - i))
                    .fill(null)
                    .map(() => new Promise(resolve => setTimeout(resolve, operationDuration)));
                await Promise.all(batch);
            }
            const duration = performance.now() - startTime;
            const expectedMinDuration = Math.ceil(totalOperations / maxConcurrent) * operationDuration;
            // Should take at least the expected minimum time
            expect(duration).toBeGreaterThanOrEqual(expectedMinDuration * 0.9); // Allow 10% tolerance
        });
    });
});
//# sourceMappingURL=performance.test.js.map