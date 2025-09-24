/**
 * TestMarkdownFile Model
 *
 * Represents a test markdown file with frontmatter for validation scenarios
 */

import { FrontmatterProperties } from './FrontmatterProperties.js';
import { DatabaseSchema } from './DatabaseSchema.js';

export type TestScenario =
  | 'valid_basic'
  | 'valid_complete'
  | 'valid_minimal'
  | 'invalid_types'
  | 'invalid_required'
  | 'missing_frontmatter'
  | 'edge_unicode'
  | 'edge_large_content'
  | 'edge_special_chars'
  | 'edge_empty_values'
  | 'edge_boundary_values';

export interface TestScenarioDefinition {
  name: string;
  description: string;
  expectedResult: 'success' | 'warning' | 'error';
  expectedErrors?: string[];
  expectedWarnings?: string[];
}

export interface TestMarkdownFileOptions {
  includeContent?: boolean;
  contentLength?: 'short' | 'medium' | 'long';
  frontmatterComplexity?: 'simple' | 'complex' | 'invalid';
  scenario?: TestScenario;
  timestamp?: Date;
  includeMetadata?: boolean;
}

export class TestMarkdownFile {
  public readonly filename: string;
  public readonly frontmatter: FrontmatterProperties;
  public readonly content: string;
  public readonly scenario: TestScenario;
  public readonly metadata: {
    isValid: boolean;
    scenario: TestScenario;
    generatedAt: Date;
    contentLength: number;
    propertyCount: number;
  };
  private readonly databaseSchema?: DatabaseSchema;

  constructor(
    filename: string,
    frontmatter: FrontmatterProperties,
    content: string = '',
    scenario: TestScenario = 'valid_basic',
    databaseSchema?: DatabaseSchema,
    options: TestMarkdownFileOptions = {}
  ) {
    this.filename = filename;
    this.frontmatter = frontmatter;
    this.content = content;
    this.scenario = scenario;
    this.databaseSchema = databaseSchema;
    this.metadata = {
      isValid: scenario.startsWith('valid'),
      scenario,
      generatedAt: options.timestamp || new Date(),
      contentLength: content.length,
      propertyCount: Object.keys(frontmatter.getProperties()).length,
    };
  }

  /**
   * Get the full markdown content with frontmatter
   */
  public getFullMarkdown(): string {
    if (!this.frontmatter.hasProperties()) {
      return this.content;
    }

    const yamlContent = this.frontmatter.getRawYaml();
    return `---\n${yamlContent}\n---\n\n${this.content}`;
  }

  /**
   * Get content without frontmatter
   */
  public getContentOnly(): string {
    return this.content;
  }

  /**
   * Validate against database schema if available
   */
  public validate(): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
    frontmatterValidation: any;
    schemaValidation?: any;
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate frontmatter
    const frontmatterValidation = this.frontmatter.validate();
    if (!frontmatterValidation.isValid) {
      errors.push(...frontmatterValidation.errors);
    }

    // Validate against database schema if available
    let schemaValidation;
    if (this.databaseSchema) {
      const properties = this.frontmatter.toDatabaseProperties();
      schemaValidation = this.databaseSchema.validatePropertyValues(properties);

      if (!schemaValidation.isValid) {
        errors.push(...schemaValidation.errors);
      }

      if (schemaValidation.warnings) {
        warnings.push(...schemaValidation.warnings);
      }

      if (schemaValidation.missingProperties) {
        errors.push(`Missing required properties: ${schemaValidation.missingProperties.join(', ')}`);
      }

      if (schemaValidation.extraProperties) {
        warnings.push(`Extra properties not in schema: ${schemaValidation.extraProperties.join(', ')}`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      frontmatterValidation,
      schemaValidation,
    };
  }

  /**
   * Check if test scenario expectations are met
   */
  public validateScenario(): {
    scenarioMet: boolean;
    actualResult: 'success' | 'warning' | 'error';
    message: string;
  } {
    const validation = this.validate();

    let actualResult: 'success' | 'warning' | 'error';
    if (validation.errors.length > 0) {
      actualResult = 'error';
    } else if (validation.warnings.length > 0) {
      actualResult = 'warning';
    } else {
      actualResult = 'success';
    }

    // Map scenario to expected result
    let expectedResult: 'success' | 'warning' | 'error';
    if (this.scenario.startsWith('valid')) {
      expectedResult = 'success';
    } else if (this.scenario.startsWith('invalid') || this.scenario === 'missing_frontmatter') {
      expectedResult = 'error';
    } else {
      expectedResult = 'warning';
    }

    const scenarioMet = actualResult === expectedResult;

    let message = `Expected ${expectedResult}, got ${actualResult}`;
    if (scenarioMet) {
      message = `Scenario '${this.scenario}' passed as expected`;
    } else {
      message = `Scenario '${this.scenario}' failed: ${message}`;
    }

    return {
      scenarioMet,
      actualResult,
      message,
    };
  }

  /**
   * Get file statistics
   */
  public getStats(): {
    filename: string;
    contentLength: number;
    wordCount: number;
    frontmatterProperties: number;
    hasContent: boolean;
    scenario: string;
  } {
    const words = this.content.trim().split(/\s+/).filter(word => word.length > 0);

    return {
      filename: this.filename,
      contentLength: this.content.length,
      wordCount: words.length,
      frontmatterProperties: this.frontmatter.getPropertyKeys().length,
      hasContent: this.content.trim().length > 0,
      scenario: this.scenario,
    };
  }

  /**
   * Convert to JSON representation
   */
  public toJSON(): object {
    return {
      filename: this.filename,
      frontmatter: this.frontmatter.toJSON(),
      content: this.content,
      scenario: this.scenario,
      validation: this.validate(),
      scenarioValidation: this.validateScenario(),
      stats: this.getStats(),
    };
  }

  /**
   * Create test file from template
   */
  public static fromTemplate(
    filename: string,
    template: string,
    values: Record<string, any>,
    scenario?: TestScenario,
    databaseSchema?: DatabaseSchema
  ): TestMarkdownFile {
    // Replace template variables
    let processedContent = template;
    for (const [key, value] of Object.entries(values)) {
      const placeholder = `{{${key}}}`;
      processedContent = processedContent.replace(new RegExp(placeholder, 'g'), String(value));
    }

    // Extract frontmatter
    const frontmatter = FrontmatterProperties.fromMarkdown(processedContent);
    const content = FrontmatterProperties.removeFrontmatterFromMarkdown(processedContent);

    return new TestMarkdownFile(filename, frontmatter, content, scenario, databaseSchema);
  }

  /**
   * Generate test file for specific scenario
   */
  public static generateForScenario(
    scenario: TestScenario,
    databaseSchema?: DatabaseSchema,
    options: TestMarkdownFileOptions = {}
  ): TestMarkdownFile {
    const filename = `test-${scenario}.md`;

    // Generate frontmatter based on scenario type
    let frontmatterYaml = '';
    let content = '';

    if (scenario.startsWith('valid')) {
      frontmatterYaml = TestMarkdownFile.generateValidFrontmatter(databaseSchema);
      content = TestMarkdownFile.generateContent(options.contentLength || 'medium');
    } else if (scenario.startsWith('invalid') || scenario === 'missing_frontmatter') {
      frontmatterYaml = TestMarkdownFile.generateInvalidFrontmatter(scenario);
      content = TestMarkdownFile.generateContent(options.contentLength || 'short');
    } else if (scenario.startsWith('edge')) {
      frontmatterYaml = TestMarkdownFile.generateEdgeCaseFrontmatter(scenario, databaseSchema);
      content = TestMarkdownFile.generateEdgeCaseContent(scenario, options.contentLength || 'medium');
    }

    const frontmatter = new FrontmatterProperties(frontmatterYaml);

    return new TestMarkdownFile(filename, frontmatter, content, scenario, databaseSchema, options);
  }

  /**
   * Generate valid frontmatter for a database schema
   */
  private static generateValidFrontmatter(schema?: DatabaseSchema): string {
    if (!schema) {
      return `title: "Test Page"
status: "In Progress"
priority: "High"
due_date: "2025-12-31"
completed: false
tags: ["test", "example"]`;
    }

    const lines: string[] = [];
    const properties = schema.getProperties();

    for (const property of properties) {
      let value: string;

      switch (property.type) {
        case 'title':
          value = `"Test ${property.name}"`;
          break;
        case 'rich_text':
          value = `"Sample text for ${property.name}"`;
          break;
        case 'number':
          value = '42';
          break;
        case 'checkbox':
          value = 'true';
          break;
        case 'select': {
          const selectOptions = property.config?.options;
          value = selectOptions && selectOptions.length > 0
            ? `"${selectOptions[0].name}"`
            : `"Option 1"`;
          break;
        }
        case 'multi_select': {
          const multiSelectOptions = property.config?.options;
          value = multiSelectOptions && multiSelectOptions.length > 0
            ? `["${multiSelectOptions[0].name}"]`
            : '["Tag1", "Tag2"]';
          break;
        }
        case 'date':
          value = `"2025-12-31"`;
          break;
        case 'url':
          value = `"https://example.com"`;
          break;
        case 'email':
          value = `"test@example.com"`;
          break;
        case 'phone_number':
          value = `"+1-555-123-4567"`;
          break;
        default:
          continue; // Skip read-only and complex properties
      }

      lines.push(`${property.name.toLowerCase().replace(/\s+/g, '_')}: ${value}`);
    }

    return lines.join('\n');
  }

  /**
   * Generate frontmatter that should trigger warnings
   */
  private static generateWarningFrontmatter(schema?: DatabaseSchema): string {
    if (!schema) {
      return `title: "Test Page"
unknown_property: "This property doesn't exist in the schema"
status: "Unknown Status"
tags: ["valid", "unknown_tag"]`;
    }

    const lines: string[] = [];
    const properties = schema.getProperties();

    // Add some valid properties
    for (const property of properties.slice(0, 2)) {
      if (property.type === 'title') {
        lines.push(`${property.name.toLowerCase().replace(/\s+/g, '_')}: "Test Title"`);
      } else if (property.type === 'select' && property.config?.options) {
        // Use an invalid option to trigger warning
        lines.push(`${property.name.toLowerCase().replace(/\s+/g, '_')}: "Invalid Option"`);
      }
    }

    // Add unknown property
    lines.push('unknown_property: "This will trigger a warning"');

    return lines.join('\n');
  }

  /**
   * Generate invalid frontmatter that should cause errors
   */
  private static generateInvalidFrontmatter(scenario: TestScenario): string {
    switch (scenario) {
      case 'invalid_types':
        return `title: "Test Page"
status: "In Progress"
priority: "not-a-number"
due_date: "not-a-date"
completed: "not-a-boolean"`;

      case 'invalid_required':
        return `status: "In Progress"
priority: "High"
due_date: "2025-12-31"`;

      case 'missing_frontmatter':
        return '';

      default:
        return `title: # Missing value
invalid_yaml: [unclosed array
malformed: {broken: object}
empty_title: ""`;
    }
  }

  /**
   * Generate edge case frontmatter
   */
  private static generateEdgeCaseFrontmatter(scenario: TestScenario, schema?: DatabaseSchema): string {
    switch (scenario) {
      case 'edge_unicode':
        return `title: "Test with Unicode: ñáéíóú 中文 🚀"
status: "In Progress"
description: "Unicode content with émoji 🎉"`;

      case 'edge_empty_values':
        return `title: ""
status: null
priority: ""
tags: []`;

      case 'edge_special_chars':
        return `title: "Test with \\"quotes\\" and 'apostrophes'"
status: "In Progress: 50% complete"
description: "Special chars: @#$%^&*()_+-={}[]|\\\\:;<>?,./"`;

      case 'edge_boundary_values':
        return `title: "${'A'.repeat(100)}"
number_value: 9007199254740991
negative_value: -9007199254740991`;

      default:
        return TestMarkdownFile.generateValidFrontmatter(schema);
    }
  }

  /**
   * Generate edge case content
   */
  private static generateEdgeCaseContent(scenario: TestScenario, length: 'short' | 'medium' | 'long'): string {
    const baseContent = TestMarkdownFile.generateContent(length);

    switch (scenario) {
      case 'edge_unicode':
        return `# Unicode Test Content

This content contains unicode characters: ñáéíóú 中文 🚀

## Section with Emoji 🎉

Content with various unicode symbols: ∑∆∫√π≤≥≠

${baseContent}`;

      case 'edge_large_content':
        return `# Large Content Test

${'## Auto-generated section\n\nLorem ipsum content...\n\n'.repeat(100)}

${baseContent}`;

      case 'edge_special_chars':
        return `# Special Characters Test

Content with "quotes" and 'apostrophes'
Symbols: @#$%^&*()_+-={}[]|\\:;<>?,./

${baseContent}`;

      default:
        return baseContent;
    }
  }

  /**
   * Generate test content
   */
  private static generateContent(length: 'short' | 'medium' | 'long' = 'medium'): string {
    const contents = {
      short: `# Test Content

This is a short test document.`,

      medium: `# Test Content

This is a medium-length test document with multiple sections.

## Section 1

Some content here with **bold** and *italic* text.

## Section 2

- List item 1
- List item 2
- List item 3

## Conclusion

This concludes the test document.`,

      long: `# Comprehensive Test Document

This is a long test document that includes various markdown elements.

## Introduction

This document serves as a comprehensive test for the markdown upload functionality. It includes various formatting elements to ensure proper conversion.

## Text Formatting

Here we have **bold text**, *italic text*, and ~~strikethrough text~~. We can also use \`inline code\` and links like [this one](https://example.com).

## Lists

### Unordered List
- Item 1
  - Nested item 1.1
  - Nested item 1.2
- Item 2
- Item 3

### Ordered List
1. First item
2. Second item
3. Third item

## Code Blocks

\`\`\`javascript
function hello(name) {
  console.log(\`Hello, \${name}!\`);
}

hello('World');
\`\`\`

## Tables

| Column 1 | Column 2 | Column 3 |
|----------|----------|----------|
| Row 1    | Data     | More     |
| Row 2    | Data     | More     |

## Quotes

> This is a blockquote with some meaningful content.
> It can span multiple lines.

## Conclusion

This comprehensive test document should cover most of the common markdown elements that need to be properly converted to Notion blocks.`
    };

    return contents[length];
  }

  /**
   * Generate batch of test files for comprehensive testing
   */
  public static generateTestSuite(databaseSchema?: DatabaseSchema): TestMarkdownFile[] {
    const scenarios: TestScenario[] = [
      'valid_basic',
      'valid_complete',
      'valid_minimal',
      'invalid_types',
      'invalid_required',
      'missing_frontmatter',
      'edge_unicode',
      'edge_large_content',
      'edge_special_chars',
      'edge_empty_values',
      'edge_boundary_values',
    ];

    return scenarios.map(scenario =>
      TestMarkdownFile.generateForScenario(scenario, databaseSchema)
    );
  }
}

export default TestMarkdownFile;