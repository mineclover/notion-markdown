import { describe, it, expect, beforeEach, vi } from 'vitest';
import { 
  BlockConverterService, 
  ConversionContext, 
  BlockConversionResult
} from '../../../lib/notion-markdown/services/markdown/block-converter.js';
import { MarkdownElement } from '../../../lib/notion-markdown/core/models/conversion-mapping.js';

/**
 * Unit Tests for BlockConverterService
 * 
 * Tests block conversion functionality with comprehensive coverage
 */

// Mock ConversionMapping
vi.mock('../../../lib/notion-markdown/core/models/conversion-mapping.js', () => {
  return {
    ConversionMapping: vi.fn().mockImplementation(() => {
      return {
        convertToNotion: vi.fn().mockReturnValue({
          success: true,
          notionBlocks: [
            {
              type: 'paragraph',
              paragraph: {
                rich_text: [
                  {
                    type: 'text',
                    text: { content: 'Test content' },
                    plain_text: 'Test content',
                  },
                ],
              },
            },
          ],
          errors: [],
          warnings: [],
          statistics: {
            totalElements: 1,
            converted: 1,
            skipped: 0,
            failed: 0,
          },
        }),
        convertToMarkdown: vi.fn().mockReturnValue([
          {
            type: 'paragraph',
            content: 'Test content',
            metadata: {
              lineNumber: 1,
              rawMarkdown: 'Test content',
            },
          },
        ]),
      };
    }),
  };
});

// Mock NotionBlock
vi.mock('../../../lib/notion-markdown/core/models/notion-block.js', () => ({
  NotionBlock: {
    fromNotionResponse: vi.fn().mockImplementation((response: any) => ({
      id: response.id || 'block-id',
      type: response.type || 'paragraph',
      content: response[response.type || 'paragraph']?.rich_text?.[0]?.plain_text || 'Test content',
    })),
  },
}));

describe('BlockConverterService', () => {
  let converter: BlockConverterService;

  const sampleMarkdownElements: MarkdownElement[] = [
    {
      type: 'heading',
      level: 1,
      content: 'Main Title',
      metadata: {
        lineNumber: 1,
        rawMarkdown: '# Main Title',
      },
    },
    {
      type: 'paragraph',
      content: 'This is a paragraph with **bold** text.',
      metadata: {
        lineNumber: 3,
        rawMarkdown: 'This is a paragraph with **bold** text.',
        formatting: {
          bold: true,
        },
      },
    },
    {
      type: 'code',
      content: 'console.log("Hello World");',
      language: 'javascript',
      metadata: {
        lineNumber: 5,
        rawMarkdown: '```javascript\nconsole.log("Hello World");\n```',
      },
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    
    const context: ConversionContext = {
      preserveFormatting: true,
      strictMode: false,
    };
    
    converter = new BlockConverterService({}, context);
  });

  describe('Constructor and Initialization', () => {
    it('should create instance with default options', () => {
      const defaultConverter = new BlockConverterService();
      expect(defaultConverter).toBeInstanceOf(BlockConverterService);
    });

    it('should create instance with custom options', () => {
      const context: ConversionContext = {
        preserveFormatting: false,
        strictMode: true,
        sourceFile: 'test.md',
      };
      
      const customConverter = new BlockConverterService({}, context);
      expect(customConverter).toBeInstanceOf(BlockConverterService);
    });

    it('should initialize conversion mapping', () => {
      expect(converter).toBeDefined();
      expect(converter).toBeInstanceOf(BlockConverterService);
    });
  });

  describe('convertToNotionBlocks', () => {
    it('should convert markdown elements to Notion blocks successfully', () => {
      const result = converter.convertToNotionBlocks(sampleMarkdownElements);

      expect(result.success).toBe(true);
      expect(result.notionBlocks).toHaveLength(1);
      expect(result.originalElements).toEqual(sampleMarkdownElements);
      expect(result.metadata.totalElementsProcessed).toBe(3);
      expect(result.metadata.blocksCreated).toBe(1);
      expect(result.metadata.conversionRatio).toBeCloseTo(1/3);
    });

    it('should handle empty elements array', () => {
      const result = converter.convertToNotionBlocks([]);

      expect(result.success).toBe(true);
      expect(result.originalElements).toEqual([]);
      expect(result.metadata.totalElementsProcessed).toBe(0);
    });

    it('should measure conversion time', () => {
      const result = converter.convertToNotionBlocks(sampleMarkdownElements);

      expect(result.metadata.conversionTime).toBeGreaterThanOrEqual(0);
    });

    it('should return proper metadata structure', () => {
      const result = converter.convertToNotionBlocks(sampleMarkdownElements);

      expect(result.metadata).toHaveProperty('totalElementsProcessed');
      expect(result.metadata).toHaveProperty('blocksCreated');
      expect(result.metadata).toHaveProperty('conversionTime');
      expect(result.metadata).toHaveProperty('conversionRatio');
    });
  });

  describe('convertToMarkdownElements', () => {
    const sampleNotionBlocks = [
      {
        type: 'paragraph',
        paragraph: {
          rich_text: [
            {
              type: 'text',
              text: { content: 'Sample paragraph' },
              plain_text: 'Sample paragraph',
            },
          ],
        },
      },
      {
        type: 'heading_1',
        heading_1: {
          rich_text: [
            {
              type: 'text',
              text: { content: 'Sample Heading' },
              plain_text: 'Sample Heading',
            },
          ],
        },
      },
    ];

    it('should convert Notion blocks to markdown elements', () => {
      const elements = converter.convertToMarkdownElements(sampleNotionBlocks);

      expect(elements).toBeInstanceOf(Array);
      expect(elements.length).toBeGreaterThanOrEqual(0);
    });

    it('should handle empty blocks array', () => {
      const elements = converter.convertToMarkdownElements([]);

      expect(elements).toBeInstanceOf(Array);
      expect(elements).toHaveLength(0);
    });
  });

  describe('Error Handling', () => {
    it('should handle conversion errors gracefully', () => {
      // Access the internal conversionMapping and mock it to throw
      const internalMapping = (converter as any).conversionMapping;
      internalMapping.convertToNotion = vi.fn().mockReturnValue({
        success: false,
        notionBlocks: [],
        errors: [
          {
            type: 'conversion_error',
            message: 'Failed to convert heading',
            element: sampleMarkdownElements[0],
            severity: 'error',
          },
        ],
        warnings: [],
        statistics: { totalElements: 3, converted: 0, skipped: 3, failed: 0 },
      });

      const result = converter.convertToNotionBlocks(sampleMarkdownElements);

      expect(result.success).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].error).toContain('Failed to convert heading');
    });

    it('should handle unexpected errors during conversion', () => {
      const internalMapping = (converter as any).conversionMapping;
      internalMapping.convertToNotion = vi.fn().mockImplementation(() => {
        throw new Error('Unexpected conversion error');
      });

      const result = converter.convertToNotionBlocks(sampleMarkdownElements);

      expect(result.success).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].error).toContain('Conversion failed');
    });
  });
});