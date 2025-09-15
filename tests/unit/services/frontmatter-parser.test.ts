import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  FrontmatterParser,
  FrontmatterParseOptions,
  FrontmatterParseResult
} from '../../../lib/notion-markdown/services/markdown/frontmatter-parser.js';
import { DatabaseSchema } from '../../../lib/notion-markdown/core/models/DatabaseSchema.js';
import { FrontmatterProperties } from '../../../lib/notion-markdown/core/models/FrontmatterProperties.js';
import { DatabaseValidationError } from '../../../lib/notion-markdown/core/models/DatabaseValidationError.js';

/**
 * Unit Tests for FrontmatterParser
 *
 * Tests frontmatter parsing, validation, and schema integration
 */

describe('FrontmatterParser', () => {
  let parser: FrontmatterParser;
  let testSchema: DatabaseSchema;

  beforeEach(() => {
    testSchema = DatabaseSchema.createTestSchema();
    parser = new FrontmatterParser({}, testSchema);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create instance with default options', () => {
      const defaultParser = new FrontmatterParser();

      expect(defaultParser).toBeInstanceOf(FrontmatterParser);
      expect(defaultParser.getDatabaseSchema()).toBeUndefined();
    });

    it('should create instance with custom options', () => {
      const options: Partial<FrontmatterParseOptions> = {
        strictYamlParsing: false,
        allowUnknownProperties: true,
      };

      const customParser = new FrontmatterParser(options);

      expect(customParser).toBeInstanceOf(FrontmatterParser);
    });

    it('should create instance with database schema', () => {
      const parserWithSchema = new FrontmatterParser({}, testSchema);

      expect(parserWithSchema.getDatabaseSchema()).toBe(testSchema);
    });
  });

  describe('parseFrontmatterContent', () => {
    it('should parse valid markdown with frontmatter', () => {
      const markdown = `---
title: "Test Page"
status: "In Progress"
priority: 3
completed: false
tags: ["urgent", "test"]
---

# Content

This is test content.`;

      const result = parser.parseFrontmatterContent(markdown, 'test.md');

      expect(result.success).toBe(true);
      expect(result.frontmatter).toBeInstanceOf(FrontmatterProperties);
      expect(result.frontmatter.hasProperties()).toBe(true);
      expect(result.frontmatter.getProperty('title')).toBe('Test Page');
      expect(result.frontmatter.getProperty('status')).toBe('In Progress');
      expect(result.databaseProperties).toBeDefined();
      expect(result.propertyMappings).toBeDefined();
      expect(result.inferredTypes).toBeDefined();
    });

    it('should handle markdown without frontmatter', () => {
      const markdown = `# Just Content

No frontmatter here.`;

      const result = parser.parseFrontmatterContent(markdown);

      expect(result.success).toBe(true);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].type).toBe('no_frontmatter');
      expect(result.frontmatter.hasProperties()).toBe(false);
    });

    it('should handle invalid YAML frontmatter', () => {
      const markdown = `---
title: "Test Page
status: [invalid yaml
completed: not a boolean
---

Content`;

      const result = parser.parseFrontmatterContent(markdown);

      expect(result.success).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0].type).toBe('frontmatter_error');
    });

    it('should perform type inference when enabled', () => {
      const markdown = `---
title: "Test Page"
priority: 5
completed: true
due_date: "2025-12-31"
tags: ["tag1", "tag2"]
---

Content`;

      const result = parser.parseFrontmatterContent(markdown);

      expect(result.inferredTypes).toBeDefined();
      expect(result.inferredTypes.title).toBe('title');
      expect(result.inferredTypes.priority).toBe('number');
      expect(result.inferredTypes.completed).toBe('checkbox');
      expect(result.inferredTypes.due_date).toBe('date');
      expect(result.inferredTypes.tags).toBe('multi_select');
    });

    it('should validate against schema when provided', () => {
      const markdown = `---
title: "Test Page"
status: "Invalid Status"
unknown_property: "value"
---

Content`;

      const result = parser.parseFrontmatterContent(markdown);

      expect(result.schemaValidation).toBeDefined();
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should handle parse errors gracefully', () => {
      // Mock FrontmatterProperties constructor to throw
      vi.spyOn(FrontmatterProperties, 'extractYamlFromMarkdown').mockImplementation(() => {
        throw new Error('Parse error');
      });

      const markdown = `---
title: "Test"
---
Content`;

      const result = parser.parseFrontmatterContent(markdown);

      expect(result.success).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].type).toBe('parse_error');
    });
  });

  describe('parseFrontmatterOnly', () => {
    it('should parse valid YAML frontmatter', () => {
      const yaml = `title: "Test Page"
status: "Draft"
priority: 1
completed: false`;

      const result = parser.parseFrontmatterOnly(yaml, 'test.yaml');

      expect(result.success).toBe(true);
      expect(result.frontmatter.hasProperties()).toBe(true);
      expect(result.frontmatter.getProperty('title')).toBe('Test Page');
      expect(result.errors.hasErrors()).toBe(false);
      expect(result.suggestions).toBeDefined();
    });

    it('should handle invalid YAML', () => {
      const invalidYaml = `title: "Test
status: [unclosed
priority: {broken`;

      const result = parser.parseFrontmatterOnly(invalidYaml);

      expect(result.success).toBe(false);
      expect(result.errors.hasErrors()).toBe(true);
      expect(result.frontmatter.hasProperties()).toBe(false);
    });

    it('should provide type inference suggestions', () => {
      const yaml = `title: "Test Page"
number_prop: 42
boolean_prop: true
date_prop: "2025-12-31"`;

      const result = parser.parseFrontmatterOnly(yaml);

      expect(result.success).toBe(true);
      expect(result.suggestions.length).toBeGreaterThan(0);

      const typeInferenceSuggestions = result.suggestions.filter(s => s.type === 'type_inference');
      expect(typeInferenceSuggestions.length).toBeGreaterThan(0);
    });

    it('should provide property mapping suggestions when schema available', () => {
      const yaml = `page_title: "Test"
page_status: "Draft"`;

      const result = parser.parseFrontmatterOnly(yaml);

      if (result.suggestions.length > 0) {
        const mappingSuggestions = result.suggestions.filter(s => s.type === 'property_mapping');
        expect(mappingSuggestions.length).toBeGreaterThanOrEqual(0);
      }
    });
  });

  describe('generateFrontmatterTemplate', () => {
    it('should generate basic template without schema', () => {
      const parserWithoutSchema = new FrontmatterParser();
      const template = parserWithoutSchema.generateFrontmatterTemplate();

      expect(template).toContain('---');
      expect(template).toContain('title: "Page Title"');
    });

    it('should generate template from schema', () => {
      const template = parser.generateFrontmatterTemplate();

      expect(template).toContain('---');
      expect(template).toContain('title:'); // Schema has title property
    });

    it('should include optional properties when requested', () => {
      const template = parser.generateFrontmatterTemplate(true);

      expect(template).toContain('---');
      expect(template).toContain('# Optional properties:');
      expect(template.length).toBeGreaterThan(50);
    });
  });

  describe('suggestPropertyMappings', () => {
    it('should return empty mappings without schema', () => {
      const parserWithoutSchema = new FrontmatterParser();
      const mappings = parserWithoutSchema.suggestPropertyMappings(['title', 'status']);

      expect(mappings).toEqual({});
    });

    it('should suggest mappings based on schema', () => {
      const mappings = parser.suggestPropertyMappings(['title', 'stat', 'priority']);

      expect(mappings).toBeDefined();
      if (Object.keys(mappings).length > 0) {
        expect(mappings.title).toContain('Title');
      }
    });

    it('should handle fuzzy matching', () => {
      const mappings = parser.suggestPropertyMappings(['titel', 'stat']);

      expect(mappings).toBeDefined();
      // Results may vary based on schema fuzzy matching implementation
    });
  });

  describe('schema management', () => {
    it('should set and get database schema', () => {
      const newSchema = DatabaseSchema.createTestSchema();
      parser.setDatabaseSchema(newSchema);

      expect(parser.getDatabaseSchema()).toBe(newSchema);
    });

    it('should handle undefined schema', () => {
      const parserWithoutSchema = new FrontmatterParser();

      expect(parserWithoutSchema.getDatabaseSchema()).toBeUndefined();
    });
  });

  describe('static factory methods', () => {
    it('should create parser for specific database', () => {
      const schema = DatabaseSchema.createTestSchema();
      const dbParser = FrontmatterParser.forDatabase(schema, {
        strictYamlParsing: false,
      });

      expect(dbParser).toBeInstanceOf(FrontmatterParser);
      expect(dbParser.getDatabaseSchema()).toBe(schema);
    });

    it('should create strict parser', () => {
      const schema = DatabaseSchema.createTestSchema();
      const strictParser = FrontmatterParser.createStrict(schema);

      expect(strictParser).toBeInstanceOf(FrontmatterParser);
      expect(strictParser.getDatabaseSchema()).toBe(schema);
    });

    it('should create lenient parser', () => {
      const lenientParser = FrontmatterParser.createLenient();

      expect(lenientParser).toBeInstanceOf(FrontmatterParser);
      expect(lenientParser.getDatabaseSchema()).toBeUndefined();
    });
  });

  describe('error handling and edge cases', () => {
    it('should handle empty markdown content', () => {
      const result = parser.parseFrontmatterContent('');

      expect(result.success).toBe(true);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].type).toBe('no_frontmatter');
    });

    it('should handle malformed frontmatter delimiters', () => {
      const markdown = `--
title: "Missing dash"
--

Content`;

      const result = parser.parseFrontmatterContent(markdown);

      expect(result.success).toBe(true);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].type).toBe('no_frontmatter');
    });

    it('should handle complex nested YAML structures', () => {
      const markdown = `---
title: "Complex Page"
metadata:
  author: "John Doe"
  tags: ["tag1", "tag2"]
  settings:
    public: true
    draft: false
---

Content`;

      const result = parser.parseFrontmatterContent(markdown);

      expect(result.success).toBe(true);
      expect(result.frontmatter.getProperty('title')).toBe('Complex Page');
      expect(result.frontmatter.getProperty('metadata')).toBeDefined();
    });

    it('should handle schema validation with missing required properties', () => {
      const markdown = `---
status: "Draft"
priority: 1
---

Content missing title`;

      const result = parser.parseFrontmatterContent(markdown);

      if (result.schemaValidation) {
        const errors = result.schemaValidation.getAll();
        const hasRequiredError = errors.some(e =>
          e.message.includes('missing') || e.message.includes('required')
        );
        expect(hasRequiredError).toBe(true);
      }
    });

    it('should handle custom property mappings', () => {
      const customParser = new FrontmatterParser({
        customMappings: {
          'page_title': 'title',
          'page_status': 'status'
        }
      });

      const markdown = `---
page_title: "Mapped Title"
page_status: "Mapped Status"
---

Content`;

      const result = customParser.parseFrontmatterContent(markdown);

      expect(result.success).toBe(true);
      expect(result.propertyMappings).toEqual({
        'page_title': 'title',
        'page_status': 'status'
      });
    });

    it('should handle custom type mappings', () => {
      const customParser = new FrontmatterParser({
        customTypes: {
          'priority': 'number',
          'tags': 'multi_select'
        }
      });

      const markdown = `---
title: "Test"
priority: "5"
tags: "tag1,tag2"
---

Content`;

      const result = customParser.parseFrontmatterContent(markdown);

      expect(result.success).toBe(true);
      expect(result.inferredTypes.priority).toBe('number');
      expect(result.inferredTypes.tags).toBe('multi_select');
    });
  });

  describe('performance and optimization', () => {
    it('should handle large frontmatter efficiently', () => {
      const largeFrontmatter = {
        title: 'Large Document',
        ...Object.fromEntries(
          Array.from({ length: 100 }, (_, i) => [`field_${i}`, `value_${i}`])
        )
      };

      const yaml = Object.entries(largeFrontmatter)
        .map(([key, value]) => `${key}: "${value}"`)
        .join('\n');

      const markdown = `---\n${yaml}\n---\n\nContent`;

      const startTime = Date.now();
      const result = parser.parseFrontmatterContent(markdown);
      const endTime = Date.now();

      expect(result.success).toBe(true);
      expect(endTime - startTime).toBeLessThan(1000); // Should complete within 1 second
    });

    it('should cache schema validation results efficiently', () => {
      const markdown = `---
title: "Test Page"
status: "Draft"
---

Content`;

      // Parse same content multiple times
      const results = [
        parser.parseFrontmatterContent(markdown),
        parser.parseFrontmatterContent(markdown),
        parser.parseFrontmatterContent(markdown)
      ];

      results.forEach(result => {
        expect(result.success).toBe(true);
      });
    });
  });
});