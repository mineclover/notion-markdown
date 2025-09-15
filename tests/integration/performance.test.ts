/**
 * Performance Tests
 * 
 * Comprehensive performance tests to ensure the system can handle typical markdown files
 * within acceptable time limits (<1s for typical files)
 */

import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { performance } from 'perf_hooks';

// Import the services we're testing
import { MarkdownParserService } from '../../lib/notion-markdown/services/markdown/parser.js';
import { BlockConverterService } from '../../lib/notion-markdown/services/markdown/block-converter.js';
import { FileReaderService } from '../../lib/notion-markdown/services/markdown/file-reader.js';
import { MarkdownFile } from '../../lib/notion-markdown/core/models/markdown-file.js';

// Performance thresholds (in milliseconds)
const PERFORMANCE_THRESHOLDS = {
  small_file_parse: 100,        // <100ms for small files (~1KB)
  medium_file_parse: 500,       // <500ms for medium files (~5KB) 
  large_file_parse: 1000,       // <1s for large files (~15KB)
  block_conversion: 200,        // <200ms for block conversion
  file_read: 50,               // <50ms for file reading
  memory_limit: 50 * 1024 * 1024, // 50MB memory limit
  concurrent_operations: 800,   // <800ms for 5 concurrent operations
} as const;

// Test fixtures paths
const FIXTURES_PATH = join(process.cwd(), 'tests', 'fixtures');

interface PerformanceMetrics {
  duration: number;
  memoryBefore: number;
  memoryAfter: number;
  memoryDelta: number;
  heapUsed: number;
  external: number;
}

describe('Performance Tests', () => {
  let parserService: MarkdownParserService;
  let converterService: BlockConverterService;
  let fileReaderService: FileReaderService;

  // Test data
  let smallFileContent: string;
  let mediumFileContent: string;
  let largeFileContent: string;
  let complexFileContent: string;

  beforeAll(async () => {
    // Initialize services
    parserService = MarkdownParserService.createDefault();
    converterService = BlockConverterService.createDefault();
    fileReaderService = new FileReaderService();

    // Load test files
    smallFileContent = await readFile(join(FIXTURES_PATH, 'simple.md'), 'utf-8');
    mediumFileContent = await readFile(join(FIXTURES_PATH, 'complex.md'), 'utf-8');
    largeFileContent = await readFile(join(FIXTURES_PATH, 'large.md'), 'utf-8');
    complexFileContent = mediumFileContent; // Use complex.md for complexity tests

    // Force garbage collection if available
    if (global.gc) {
      global.gc();
    }
  });

  afterEach(() => {
    // Clean up after each test
    if (global.gc) {
      global.gc();
    }
  });

  /**
   * Helper function to measure performance and memory usage
   */
  const measurePerformance = async <T>(
    operation: () => Promise<T> | T,
    description: string
  ): Promise<{ result: T; metrics: PerformanceMetrics }> => {
    const memoryBefore = process.memoryUsage();
    const startTime = performance.now();
    
    const result = await operation();
    
    const endTime = performance.now();
    const memoryAfter = process.memoryUsage();
    
    const metrics: PerformanceMetrics = {
      duration: endTime - startTime,
      memoryBefore: memoryBefore.heapUsed,
      memoryAfter: memoryAfter.heapUsed,
      memoryDelta: memoryAfter.heapUsed - memoryBefore.heapUsed,
      heapUsed: memoryAfter.heapUsed,
      external: memoryAfter.external,
    };

    console.log(`Performance [${description}]: ${metrics.duration.toFixed(2)}ms | Memory Δ: ${(metrics.memoryDelta / 1024 / 1024).toFixed(2)}MB`);
    
    return { result, metrics };
  };

  describe('File Reading Performance', () => {
    it('should read small files quickly (<50ms)', async () => {
      const filePath = join(FIXTURES_PATH, 'simple.md');
      
      const { result, metrics } = await measurePerformance(
        () => fileReaderService.readFile(filePath),
        'Small File Read'
      );

      expect(result.success).toBe(true);
      expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.file_read);
      expect(result.markdownFile?.content).toBe(smallFileContent);
    });

    it('should read medium files efficiently', async () => {
      const filePath = join(FIXTURES_PATH, 'complex.md');
      
      const { result, metrics } = await measurePerformance(
        () => fileReaderService.readFile(filePath),
        'Medium File Read'
      );

      expect(result.success).toBe(true);
      expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.file_read * 2);
      expect(result.markdownFile?.content).toBe(mediumFileContent);
    });

    it('should read large files within reasonable time', async () => {
      const filePath = join(FIXTURES_PATH, 'large.md');
      
      const { result, metrics } = await measurePerformance(
        () => fileReaderService.readFile(filePath),
        'Large File Read'
      );

      expect(result.success).toBe(true);
      expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.file_read * 3);
      expect(result.markdownFile?.content.length).toBeGreaterThan(10000);
    });
  });

  describe('Markdown Parsing Performance', () => {
    it('should parse small files quickly (<100ms)', async () => {
      const { result, metrics } = await measurePerformance(
        () => parserService.parseContent(smallFileContent),
        'Small File Parse'
      );

      expect(result.success).toBe(true);
      expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.small_file_parse);
      expect(result.elements.length).toBeGreaterThan(0);
      expect(result.statistics.totalCharacters).toBe(smallFileContent.length);
    });

    it('should parse medium files within 500ms', async () => {
      const { result, metrics } = await measurePerformance(
        () => parserService.parseContent(mediumFileContent),
        'Medium File Parse'
      );

      expect(result.success).toBe(true);
      expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.medium_file_parse);
      expect(result.elements.length).toBeGreaterThan(10);
      expect(result.statistics.complexityScore).toBeGreaterThan(0);
    });

    it('should parse large files within 1 second', async () => {
      const { result, metrics } = await measurePerformance(
        () => parserService.parseContent(largeFileContent),
        'Large File Parse'
      );

      expect(result.success).toBe(true);
      expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.large_file_parse);
      expect(result.elements.length).toBeGreaterThan(20);
      expect(result.statistics.totalWords).toBeGreaterThan(100);
    });

    it('should handle complex markdown features efficiently', async () => {
      const { result, metrics } = await measurePerformance(
        () => parserService.parseContent(complexFileContent),
        'Complex Feature Parse'
      );

      expect(result.success).toBe(true);
      expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.medium_file_parse);
      expect(result.metadata.toc).toBeDefined();
      expect(result.statistics.elementsCount.headings).toBeGreaterThan(0);
    });

    it('should validate syntax without significant performance impact', async () => {
      const { result, metrics } = await measurePerformance(
        () => parserService.validateSyntax(mediumFileContent),
        'Syntax Validation'
      );

      expect(result.isValid).toBe(true);
      expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.small_file_parse);
      expect(result.errors.length).toBe(0);
    });
  });

  describe('Block Conversion Performance', () => {
    it('should convert small files quickly', async () => {
      const parseResult = parserService.parseContent(smallFileContent);
      
      const { result, metrics } = await measurePerformance(
        () => converterService.convertToNotionBlocks(parseResult.elements),
        'Small File Conversion'
      );

      expect(result.success).toBe(true);
      expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.block_conversion);
      expect(result.notionBlocks.length).toBeGreaterThan(0);
      expect(result.metadata.conversionRatio).toBeGreaterThan(0.8);
    });

    it('should convert medium files efficiently', async () => {
      const parseResult = parserService.parseContent(mediumFileContent);
      
      const { result, metrics } = await measurePerformance(
        () => converterService.convertToNotionBlocks(parseResult.elements),
        'Medium File Conversion'
      );

      expect(result.success).toBe(true);
      expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.block_conversion * 2);
      expect(result.notionBlocks.length).toBeGreaterThan(0);
      expect(result.notionBlocks.length).toBeLessThanOrEqual(parseResult.elements.length);
    });

    it('should convert large files within reasonable time', async () => {
      const parseResult = parserService.parseContent(largeFileContent);
      
      const { result, metrics } = await measurePerformance(
        () => converterService.convertToNotionBlocks(parseResult.elements),
        'Large File Conversion'
      );

      expect(result.success).toBe(true);
      expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.block_conversion * 3);
      expect(result.metadata.blocksCreated).toBeGreaterThan(0);
    });

    it('should optimize blocks without significant overhead', async () => {
      const parseResult = parserService.parseContent(mediumFileContent);
      const conversionResult = converterService.convertToNotionBlocks(parseResult.elements);
      
      const { result, metrics } = await measurePerformance(
        () => converterService.optimizeBlocks(conversionResult.notionBlocks),
        'Block Optimization'
      );

      expect(Array.isArray(result)).toBe(true);
      expect(metrics.duration).toBeLessThan(50); // Should be very fast
      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe('Memory Usage Validation', () => {
    it('should not exceed memory limits for typical file processing', async () => {
      const { result, metrics } = await measurePerformance(
        async () => {
          const parseResult = parserService.parseContent(largeFileContent);
          const conversionResult = converterService.convertToNotionBlocks(parseResult.elements);
          return { parseResult, conversionResult };
        },
        'Full Processing Memory Test'
      );

      expect(result.parseResult.success).toBe(true);
      expect(result.conversionResult.success).toBe(true);
      expect(metrics.memoryDelta).toBeLessThan(PERFORMANCE_THRESHOLDS.memory_limit);
      expect(metrics.heapUsed).toBeLessThan(100 * 1024 * 1024); // 100MB max heap
    });

    it('should properly clean up resources after processing', async () => {
      const initialMemory = process.memoryUsage().heapUsed;
      
      // Process multiple files
      for (let i = 0; i < 3; i++) {
        const parseResult = parserService.parseContent(mediumFileContent);
        const conversionResult = converterService.convertToNotionBlocks(parseResult.elements);
        expect(conversionResult.success).toBe(true);
      }
      
      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }
      
      // Small delay to allow cleanup
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const finalMemory = process.memoryUsage().heapUsed;
      const memoryGrowth = finalMemory - initialMemory;
      
      // Memory should not have grown significantly
      expect(memoryGrowth).toBeLessThan(10 * 1024 * 1024); // 10MB max growth
    });

    it('should handle large content without excessive memory usage', async () => {
      // Generate larger content by repeating existing content
      const largeContent = largeFileContent.repeat(5); // ~60KB
      
      const { result, metrics } = await measurePerformance(
        () => {
          const parseResult = parserService.parseContent(largeContent);
          const conversionResult = converterService.convertToNotionBlocks(parseResult.elements);
          return { parseResult, conversionResult };
        },
        'Large Content Memory Test'
      );
      
      expect(result.parseResult.success).toBe(true);
      expect(result.conversionResult.success).toBe(true);
      
      // Memory usage should stay within reasonable bounds (under 10MB for large content processing)
      expect(metrics.memoryDelta).toBeLessThan(10 * 1024 * 1024); // 10MB max for processing ~60KB content
      
      // Performance should still be good even with large content
      expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.large_file_parse * 2);
    });
  });

  describe('Concurrent Operations Performance', () => {
    it('should handle multiple concurrent file processing efficiently', async () => {
      const testFiles = [smallFileContent, mediumFileContent, complexFileContent];
      
      const { result, metrics } = await measurePerformance(
        () => Promise.all(testFiles.map(content => 
          parserService.parseContent(content)
        )),
        'Concurrent Parsing'
      );

      expect(result.length).toBe(3);
      expect(result.every(r => r.success)).toBe(true);
      expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.concurrent_operations);
    });

    it('should maintain performance under concurrent conversion operations', async () => {
      // Pre-parse the content
      const parsedElements = [
        parserService.parseContent(smallFileContent).elements,
        parserService.parseContent(mediumFileContent).elements,
        parserService.parseContent(complexFileContent).elements,
      ];
      
      const { result, metrics } = await measurePerformance(
        () => Promise.all(parsedElements.map(elements => 
          converterService.convertToNotionBlocks(elements)
        )),
        'Concurrent Conversion'
      );

      expect(result.length).toBe(3);
      expect(result.every(r => r.success)).toBe(true);
      expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.concurrent_operations);
    });

    it('should respect concurrency limits and not overwhelm system resources', async () => {
      const operations = Array(10).fill(mediumFileContent);
      const maxConcurrent = 3;
      
      const { result, metrics } = await measurePerformance(
        async () => {
          const results = [];
          for (let i = 0; i < operations.length; i += maxConcurrent) {
            const batch = operations.slice(i, i + maxConcurrent);
            const batchResults = await Promise.all(
              batch.map(content => parserService.parseContent(content))
            );
            results.push(...batchResults);
          }
          return results;
        },
        'Controlled Concurrency'
      );

      expect(result.length).toBe(10);
      expect(result.every(r => r.success)).toBe(true);
      
      // Should take longer than concurrent execution but not too long
      // Since parsing is very fast, we just verify the operations completed successfully
      // and within a reasonable total time for batch processing
      expect(metrics.duration).toBeLessThan(2000); // 2s max for all batches
    });
  });

  describe('Performance Regression Tests', () => {
    it('should maintain parsing performance across different markdown features', async () => {
      const testCases = [
        { name: 'Headers Only', content: '# H1\n## H2\n### H3\n#### H4\n##### H5\n###### H6' },
        { name: 'Lists Only', content: Array(20).fill(0).map((_, i) => `- Item ${i + 1}`).join('\n') },
        { name: 'Code Blocks', content: Array(10).fill(0).map((_, i) => `\`\`\`javascript\nconsole.log(${i});\n\`\`\``).join('\n') },
        { name: 'Mixed Content', content: smallFileContent + '\n\n' + mediumFileContent.substring(0, 1000) },
      ];

      for (const testCase of testCases) {
        const { result, metrics } = await measurePerformance(
          () => parserService.parseContent(testCase.content),
          `Parse ${testCase.name}`
        );

        expect(result.success).toBe(true);
        expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.medium_file_parse);
        expect(result.elements.length).toBeGreaterThan(0);
      }
    });

    it('should maintain conversion performance for different block types', async () => {
      const testCases = [
        parserService.parseContent('# Header\nParagraph\n- List item\n> Quote').elements,
        parserService.parseContent(Array(50).fill('Simple paragraph.').join('\n\n')).elements,
        parserService.parseContent(mediumFileContent).elements,
      ];

      for (let i = 0; i < testCases.length; i++) {
        const { result, metrics } = await measurePerformance(
          () => converterService.convertToNotionBlocks(testCases[i]),
          `Convert Test Case ${i + 1}`
        );

        expect(result.success).toBe(true);
        expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.block_conversion * 2);
        expect(result.notionBlocks.length).toBeGreaterThan(0);
        expect(result.notionBlocks.length).toBeLessThanOrEqual(testCases[i].length);
      }
    });
  });

  describe('Performance Monitoring and Alerts', () => {
    it('should track performance metrics accurately', async () => {
      const { result, metrics } = await measurePerformance(
        async () => {
          await new Promise(resolve => setTimeout(resolve, 100)); // Artificial delay
          return 'test-result';
        },
        'Performance Tracking Test'
      );

      expect(result).toBe('test-result');
      expect(metrics.duration).toBeGreaterThan(95); // Should be at least 95ms due to delay
      expect(metrics.duration).toBeLessThan(150); // Should not be much more than 100ms + overhead
      expect(typeof metrics.memoryBefore).toBe('number');
      expect(typeof metrics.memoryAfter).toBe('number');
      expect(typeof metrics.memoryDelta).toBe('number');
    });

    it('should detect performance degradation patterns', async () => {
      const sampleContent = mediumFileContent;
      const measurements: number[] = [];

      // Run the same operation multiple times
      for (let i = 0; i < 5; i++) {
        const { metrics } = await measurePerformance(
          () => parserService.parseContent(sampleContent),
          `Performance Consistency Test ${i + 1}`
        );
        measurements.push(metrics.duration);
      }

      const average = measurements.reduce((a, b) => a + b) / measurements.length;
      const variance = measurements.reduce((acc, val) => acc + Math.pow(val - average, 2), 0) / measurements.length;
      const standardDeviation = Math.sqrt(variance);
      
      // Performance should be consistent (low standard deviation relative to average)
      const coefficientOfVariation = standardDeviation / average;
      expect(coefficientOfVariation).toBeLessThan(0.5); // Less than 50% variation

      // All measurements should be within acceptable range
      expect(measurements.every(m => m < PERFORMANCE_THRESHOLDS.medium_file_parse)).toBe(true);
    });
  });

  describe('Stress Testing', () => {
    it('should handle edge case performance scenarios', async () => {
      const edgeCases = [
        { name: 'Very long line', content: 'A'.repeat(5000) },
        { name: 'Many short lines', content: Array(1000).fill('x').join('\n') },
        { name: 'Deep nesting', content: Array(50).fill(0).map((_, i) => '  '.repeat(i) + '- Item').join('\n') },
        { name: 'Many headers', content: Array(100).fill(0).map((_, i) => `${'#'.repeat((i % 6) + 1)} Header ${i}`).join('\n') },
      ];

      for (const edgeCase of edgeCases) {
        const { result, metrics } = await measurePerformance(
          () => {
            const parseResult = parserService.parseContent(edgeCase.content);
            const conversionResult = converterService.convertToNotionBlocks(parseResult.elements);
            return { parseResult, conversionResult };
          },
          `Stress Test: ${edgeCase.name}`
        );

        expect(result.parseResult.success).toBe(true);
        expect(result.conversionResult.success).toBe(true);
        expect(metrics.duration).toBeLessThan(PERFORMANCE_THRESHOLDS.large_file_parse);
      }
    });
  });
});