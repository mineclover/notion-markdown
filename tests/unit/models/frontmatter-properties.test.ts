import { describe, it, expect, beforeEach } from 'vitest';
import { FrontmatterProperties } from '../../../lib/notion-markdown/core/models/FrontmatterProperties.js';

/**
 * Unit Tests for FrontmatterProperties
 *
 * Tests YAML frontmatter parsing and property type inference
 */

describe('FrontmatterProperties', () => {
  describe('constructor and basic parsing', () => {
    it('should parse valid YAML frontmatter', () => {
      const yaml = `title: "Test Page"
status: "In Progress"
priority: "High"
completed: false
tags: ["urgent", "test"]
due_date: "2025-12-31"`;

      const frontmatter = new FrontmatterProperties(yaml);

      expect(frontmatter.hasProperties()).toBe(true);
      expect(frontmatter.getPropertyKeys()).toEqual([
        'title', 'status', 'priority', 'completed', 'tags', 'due_date'
      ]);
    });

    it('should handle empty YAML', () => {
      const frontmatter = new FrontmatterProperties('');

      expect(frontmatter.hasProperties()).toBe(false);
      expect(frontmatter.getPropertyKeys()).toEqual([]);
    });

    it('should throw error for invalid YAML', () => {
      const invalidYaml = `title: "Test Page
status: [invalid yaml
completed: not a boolean`;

      expect(() => new FrontmatterProperties(invalidYaml)).toThrow();
    });
  });

  describe('fromMarkdown', () => {
    it('should extract frontmatter from markdown with frontmatter', () => {
      const markdown = `---
title: "Test Page"
status: "Draft"
---

# Content

This is the main content.`;

      const frontmatter = FrontmatterProperties.fromMarkdown(markdown);

      expect(frontmatter.hasProperties()).toBe(true);
      expect(frontmatter.getProperty('title')).toBe('Test Page');
      expect(frontmatter.getProperty('status')).toBe('Draft');
    });

    it('should return empty frontmatter for markdown without frontmatter', () => {
      const markdown = `# Just Content

No frontmatter here.`;

      const frontmatter = FrontmatterProperties.fromMarkdown(markdown);

      expect(frontmatter.hasProperties()).toBe(false);
    });

    it('should handle malformed frontmatter boundaries', () => {
      const markdown = `--
title: "Missing dash"
--

Content`;

      const frontmatter = FrontmatterProperties.fromMarkdown(markdown);

      expect(frontmatter.hasProperties()).toBe(false);
    });
  });

  describe('removeFrontmatterFromMarkdown', () => {
    it('should remove frontmatter and return content only', () => {
      const markdown = `---
title: "Test Page"
status: "Draft"
---

# Content

This is the main content.`;

      const content = FrontmatterProperties.removeFrontmatterFromMarkdown(markdown);

      expect(content.trim()).toBe('# Content\n\nThis is the main content.');
      expect(content).not.toContain('title:');
      expect(content).not.toContain('status:');
    });

    it('should return original content if no frontmatter', () => {
      const markdown = `# Just Content

No frontmatter here.`;

      const content = FrontmatterProperties.removeFrontmatterFromMarkdown(markdown);

      expect(content.trim()).toBe(markdown.trim());
    });
  });

  describe('property access', () => {
    let frontmatter: FrontmatterProperties;

    beforeEach(() => {
      const yaml = `title: "Test Page"
status: "In Progress"
priority: 3
completed: false
tags: ["urgent", "test"]
due_date: "2025-12-31"
metadata:
  created_by: "user123"
  department: "engineering"`;

      frontmatter = new FrontmatterProperties(yaml);
    });

    it('should get property values', () => {
      expect(frontmatter.getProperty('title')).toBe('Test Page');
      expect(frontmatter.getProperty('status')).toBe('In Progress');
      expect(frontmatter.getProperty('priority')).toBe(3);
      expect(frontmatter.getProperty('completed')).toBe(false);
      expect(frontmatter.getProperty('tags')).toEqual(['urgent', 'test']);
    });

    it('should return undefined for non-existent properties', () => {
      expect(frontmatter.getProperty('non_existent')).toBeUndefined();
    });

    it('should handle nested properties', () => {
      const metadata = frontmatter.getProperty('metadata');
      expect(metadata).toEqual({
        created_by: 'user123',
        department: 'engineering'
      });
    });

    it('should set property values', () => {
      frontmatter.setProperty('new_property', 'new_value');
      expect(frontmatter.getProperty('new_property')).toBe('new_value');

      frontmatter.setProperty('priority', 5);
      expect(frontmatter.getProperty('priority')).toBe(5);
    });

    it('should check property existence', () => {
      expect(frontmatter.hasProperties()).toBe(true);
      expect(frontmatter.getProperty('title')).toBeDefined();
      expect(frontmatter.getProperty('non_existent')).toBeUndefined();
    });
  });

  describe('type inference', () => {
    let frontmatter: FrontmatterProperties;

    beforeEach(() => {
      const yaml = `string_prop: "text"
number_prop: 42
boolean_true: true
boolean_false: false
array_strings: ["a", "b", "c"]
array_numbers: [1, 2, 3]
array_mixed: ["text", 42, true]
date_iso: "2025-12-31T10:00:00Z"
date_simple: "2025-12-31"
url_prop: "https://example.com"
email_prop: "user@example.com"
phone_prop: "+1-555-123-4567"
null_prop: null
empty_string: ""`;

      frontmatter = new FrontmatterProperties(yaml);
    });

    it('should infer string types', () => {
      expect(frontmatter.inferPropertyType('string_prop')).toBe('rich_text');
      expect(frontmatter.inferPropertyType('empty_string')).toBe('rich_text');
    });

    it('should infer number types', () => {
      expect(frontmatter.inferPropertyType('number_prop')).toBe('number');
    });

    it('should infer boolean types', () => {
      expect(frontmatter.inferPropertyType('boolean_true')).toBe('checkbox');
      expect(frontmatter.inferPropertyType('boolean_false')).toBe('checkbox');
    });

    it('should infer array types', () => {
      expect(frontmatter.inferPropertyType('array_strings')).toBe('multi_select');
      expect(frontmatter.inferPropertyType('array_numbers')).toBe('multi_select');
      expect(frontmatter.inferPropertyType('array_mixed')).toBe('multi_select');
    });

    it('should infer date types', () => {
      expect(frontmatter.inferPropertyType('date_iso')).toBe('date');
      expect(frontmatter.inferPropertyType('date_simple')).toBe('date');
    });

    it('should infer URL types', () => {
      expect(frontmatter.inferPropertyType('url_prop')).toBe('url');
    });

    it('should infer email types', () => {
      expect(frontmatter.inferPropertyType('email_prop')).toBe('email');
    });

    it('should infer phone types', () => {
      expect(frontmatter.inferPropertyType('phone_prop')).toBe('phone_number');
    });

    it('should handle null and undefined values', () => {
      expect(frontmatter.inferPropertyType('null_prop')).toBe('rich_text');
      expect(frontmatter.inferPropertyType('non_existent')).toBe('rich_text');
    });
  });

  describe('database property conversion', () => {
    it('should convert properties to database format', () => {
      const yaml = `title: "Test Page"
status: "In Progress"
priority: 3
completed: true
tags: ["urgent", "test"]
due_date: "2025-12-31"`;

      const frontmatter = new FrontmatterProperties(yaml);
      const dbProperties = frontmatter.toDatabaseProperties();

      expect(dbProperties.title).toBe('Test Page');
      expect(dbProperties.status).toBe('In Progress');
      expect(dbProperties.priority).toBe(3);
      expect(dbProperties.completed).toBe(true);
      expect(dbProperties.tags).toEqual(['urgent', 'test']);
      expect(dbProperties.due_date).toBe('2025-12-31');
    });

    it('should apply property mappings', () => {
      const yaml = `page_title: "Test Page"
page_status: "Draft"`;

      const frontmatter = new FrontmatterProperties(yaml);
      frontmatter.setPropertyMapping('page_title', 'title');
      frontmatter.setPropertyMapping('page_status', 'status');

      const dbProperties = frontmatter.toDatabaseProperties();

      expect(dbProperties.title).toBe('Test Page');
      expect(dbProperties.status).toBe('Draft');
      expect(dbProperties.page_title).toBeUndefined();
      expect(dbProperties.page_status).toBeUndefined();
    });

    it('should handle type conversions', () => {
      const yaml = `number_as_string: "42"
boolean_as_string: "true"
array_as_string: "tag1,tag2,tag3"`;

      const frontmatter = new FrontmatterProperties(yaml);
      const dbProperties = frontmatter.toDatabaseProperties();

      // Properties should be converted based on inferred types
      expect(typeof dbProperties.number_as_string).toBe('string');
      expect(typeof dbProperties.boolean_as_string).toBe('string');
      expect(typeof dbProperties.array_as_string).toBe('string');
    });
  });

  describe('validation', () => {
    it('should validate correct YAML structure', () => {
      const yaml = `title: "Valid Page"
status: "Published"
priority: 1`;

      const frontmatter = new FrontmatterProperties(yaml);
      const validation = frontmatter.validate();

      expect(validation.isValid).toBe(true);
      expect(validation.errors).toEqual([]);
    });

    it('should detect YAML syntax errors', () => {
      const invalidYaml = `title: "Test Page
status: [unclosed array
priority: {broken: object}`;

      expect(() => new FrontmatterProperties(invalidYaml)).toThrow();
    });

    it('should validate property names', () => {
      const yaml = `"": "empty name"
123: "numeric name"
"valid-name": "good"
"another_valid_name": "also good"`;

      const frontmatter = new FrontmatterProperties(yaml);
      const validation = frontmatter.validate();

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('Property name cannot be empty');
      expect(validation.errors.some(err => err.includes('123'))).toBe(true);
    });
  });

  describe('utility methods', () => {
    it('should get raw YAML', () => {
      const yaml = `title: "Test"
status: "Draft"`;
      const frontmatter = new FrontmatterProperties(yaml);

      const raw = frontmatter.getRawYaml();
      expect(raw).toContain('title: "Test"');
      expect(raw).toContain('status: "Draft"');
    });

    it('should convert to JSON', () => {
      const yaml = `title: "Test"
priority: 1
completed: true`;

      const frontmatter = new FrontmatterProperties(yaml);
      const json = frontmatter.toJSON();

      expect(json).toEqual({
        properties: {
          title: 'Test',
          priority: 1,
          completed: true
        },
        propertyTypes: {
          title: 'rich_text',
          priority: 'number',
          completed: 'checkbox'
        },
        propertyMappings: {},
        validation: expect.any(Object),
        stats: expect.any(Object)
      });
    });
  });
});