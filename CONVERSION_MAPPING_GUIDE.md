# ConversionMapping Rules Documentation

The `ConversionMapping` class provides comprehensive rules for converting between Markdown elements and Notion blocks. This implementation supports bidirectional conversion with extensive customization options and advanced features.

## 🎯 Features

### Core Functionality
- ✅ **Bidirectional Conversion**: Markdown ↔ Notion blocks
- ✅ **Priority-based Rule System**: Intelligent rule matching with configurable priorities
- ✅ **Rich Text Support**: Formatting preservation with bold, italic, code, strikethrough
- ✅ **Extensive Element Support**: Headers, paragraphs, lists, code blocks, quotes, images, tables, checkboxes
- ✅ **Advanced Elements**: Callouts, toggles, embeds, nested lists
- ✅ **Validation & Error Handling**: Comprehensive error reporting and validation
- ✅ **Configurable Options**: Extensive customization through conversion options

### Enhanced Features
- 🔧 **Custom Rule System**: Add, remove, or modify conversion rules
- 📊 **Analysis Tools**: Markdown compatibility analysis and statistics
- 🎨 **Markdown Optimization**: Automatic optimization for better Notion conversion
- 🔍 **Flavor Detection**: Automatic detection of markdown dialects (GitHub, CommonMark, etc.)
- 📦 **Chunking Support**: Handle large documents with automatic chunking
- 🛡️ **Security**: Built-in markdown sanitization

## 📋 Supported Elements

### Basic Elements
| Markdown | Notion Block | Priority | Notes |
|----------|--------------|----------|-------|
| `# Header` | `heading_1` | 100 | Levels 1-3 supported |
| `## Header` | `heading_2` | 90 | |
| `### Header` | `heading_3` | 80 | |
| `Paragraph` | `paragraph` | 1 | Default/fallback |
| `` `code` `` | Rich text code | - | Inline code |
| ````code```` | `code` | 85 | Code blocks with language support |

### Lists & Tasks
| Markdown | Notion Block | Priority | Notes |
|----------|--------------|----------|-------|
| `- Item` | `bulleted_list_item` | 70 | Supports nesting |
| `1. Item` | `numbered_list_item` | 70 | Supports nesting |
| `- [x] Task` | `to_do` | 75 | Checkbox support |
| `- [ ] Task` | `to_do` | 75 | |

### Rich Content
| Markdown | Notion Block | Priority | Notes |
|----------|--------------|----------|-------|
| `> Quote` | `quote` | 65 | |
| `![Image](url)` | `image` | 55 | External URLs |
| `---` | `divider` | 60 | Horizontal rules |
| `\| Table \|` | `code` | 85 | Tables as formatted text |

### Extended Elements
| Markdown | Notion Block | Priority | Notes |
|----------|--------------|----------|-------|
| `> [info] Text` | `quote` | 75 | Callouts with icons |
| `:::warning` | `quote` | 75 | |
| `<details>` | `paragraph` | 70 | Toggle/collapsible |
| `https://...` | `embed` | 65 | Auto-embed detection |

## ⚙️ Configuration Options

```typescript
interface ConversionOptions {
  // Core Options
  preserveFormatting: boolean;        // Default: true
  strictMode: boolean;               // Default: false
  maxCodeBlockLength: number;        // Default: 2000
  maxTableWidth: number;             // Default: 10
  
  // Feature Toggles
  enableTables: boolean;             // Default: true
  enableCheckboxes: boolean;         // Default: true
  enableCallouts: boolean;           // Default: true
  enableToggles: boolean;            // Default: true
  enableEmbeds: boolean;             // Default: true
  enableNestedLists: boolean;        // Default: true
  
  // Content Handling
  defaultCodeLanguage: string;       // Default: ''
  defaultCalloutIcon: string;        // Default: '💡'
  imageHandling: 'embed' | 'link' | 'skip';  // Default: 'embed'
  unsupportedElements: 'skip' | 'convert_to_text' | 'error';  // Default: 'convert_to_text'
  
  // Advanced Options
  linkValidation: boolean;           // Default: true
  urlPattern?: RegExp;               // URL validation pattern
  preserveHtmlComments: boolean;     // Default: false
  maxNestingDepth: number;           // Default: 5
}
```

## 🚀 Usage Examples

### Basic Usage

```typescript
import { ConversionMapping } from './models/conversion-mapping.js';

// Create with default options
const mapping = new ConversionMapping();

// Convert markdown to Notion blocks
const markdown = `# Hello World\n\nThis is **bold** text.`;
const result = mapping.convertToNotion(mapping.parseMarkdownElements(markdown));

console.log(`Converted ${result.statistics.converted} elements`);
console.log(`Errors: ${result.errors.length}`);
console.log(`Warnings: ${result.warnings.length}`);
```

### Advanced Configuration

```typescript
// Create with custom options
const mapping = new ConversionMapping({
  strictMode: true,
  enableCallouts: true,
  enableTables: true,
  maxCodeBlockLength: 5000,
  imageHandling: 'link',
  unsupportedElements: 'error'
});

// Analyze markdown compatibility
const analysis = mapping.analyzeMarkdown(markdown);
console.log(`Compatibility: ${(analysis.conversionCompatibility * 100).toFixed(1)}%`);
```

### Custom Rules

```typescript
// Add custom conversion rule
mapping.addCustomRule({
  markdownType: 'custom_element',
  notionType: 'paragraph',
  priority: 50,
  matcher: /^@(\w+):\s*(.+)$/,
  converter: (element) => ({
    type: 'paragraph',
    paragraph: {
      rich_text: [{ 
        type: 'text', 
        text: { content: `Custom: ${element.content}` },
        plain_text: `Custom: ${element.content}`
      }]
    }
  })
});

// Create mapping with predefined custom rules
const customMapping = ConversionMapping.withCustomRules([
  // ... custom rules array
], { strictMode: true });
```

### Utility Functions

```typescript
import { ConversionUtils } from './models/conversion-mapping.js';

// Detect markdown flavor
const flavor = ConversionUtils.detectMarkdownFlavor(markdown);
console.log(`Flavor: ${flavor.flavor}, Confidence: ${flavor.confidence}`);

// Sanitize potentially dangerous markdown
const safe = ConversionUtils.sanitizeMarkdown(userInput);

// Handle large documents
const { chunks, metadata } = ConversionUtils.chunkMarkdown(largeMarkdown, 50000);
const results = chunks.map(chunk => mapping.convertToNotion(chunk));
const merged = ConversionUtils.mergeConversionResults(results);
```

### Error Handling

```typescript
const result = mapping.convertToNotion(elements);

if (!result.success) {
  console.error('Conversion failed!');
  result.errors.forEach(error => {
    console.error(`Error: ${error.message} at line ${error.lineNumber}`);
  });
}

result.warnings.forEach(warning => {
  console.warn(`Warning: ${warning.message}`);
});
```

## 🔧 Advanced Features

### Markdown Optimization

```typescript
// Optimize markdown for better Notion conversion
const optimization = mapping.optimizeMarkdown(markdown);
console.log(`Made ${optimization.changes.length} optimizations`);
optimization.changes.forEach(change => console.log(`- ${change}`));
```

### Metadata Extraction

```typescript
// Extract detailed metadata
const metadata = mapping.extractMetadata(markdown);
console.log(`Word count: ${metadata.wordCount}`);
console.log(`Reading time: ${metadata.estimatedReadingTime} minutes`);
console.log(`Headings: ${metadata.headingCount}`);
```

### Preview Mode

```typescript
// Preview conversion without actually converting
const preview = mapping.previewConversion(markdown);
console.log(`Will create ~${preview.estimatedBlocks} Notion blocks`);
console.log(`Compatibility: ${preview.supportedElements}/${preview.elements.length}`);
```

## 🎨 Supported Markdown Flavors

The system automatically detects and handles various markdown flavors:

- **Standard Markdown**: Basic CommonMark specification
- **GitHub Flavored Markdown**: Tables, task lists, strikethrough
- **Extended Markdown**: Callouts, admonitions, custom containers

## 🛡️ Security & Validation

- **Input Sanitization**: Automatic removal of dangerous HTML/JavaScript
- **URL Validation**: Optional URL pattern validation for links and images
- **Content Length Limits**: Configurable limits for code blocks and tables
- **Type Safety**: Full TypeScript support with comprehensive type definitions

## 🚨 Error Handling

The system provides detailed error reporting:

- **Conversion Errors**: Failed element conversions with context
- **Validation Warnings**: Non-critical issues with suggestions
- **Line Number Tracking**: Precise error locations in source markdown
- **Graceful Degradation**: Fallback options for unsupported elements

## 📊 Performance

- **Lazy Loading**: Rules loaded and sorted on demand
- **Efficient Parsing**: Single-pass markdown analysis
- **Chunking Support**: Handle large documents without memory issues
- **Caching**: Rule matching results cached for repeated operations

## 🔄 Migration Guide

When upgrading from basic conversion:

1. **Update imports**: Use new `ConversionMapping` class
2. **Review options**: Check new configuration options
3. **Test compatibility**: Use analysis tools to verify conversions
4. **Handle new features**: Take advantage of enhanced element support

## 🤝 Contributing

To extend the conversion system:

1. **Add new rules**: Use the `addCustomRule()` method
2. **Extend interfaces**: Add new element types to `MarkdownElement`
3. **Update parsers**: Extend parsing logic for new markdown syntax
4. **Add tests**: Include test cases for new functionality

---

**Note**: This implementation prioritizes compatibility and extensibility while maintaining type safety and comprehensive error handling.