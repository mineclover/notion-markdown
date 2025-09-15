/**
 * Test the ConversionMapping implementation
 * 
 * This is a simple test script to validate the enhanced ConversionMapping functionality
 */

import { ConversionMapping, ConversionUtils } from './lib/notion-markdown/models/conversion-mapping.js';

// Test markdown content
const testMarkdown = `# Test Document

This is a paragraph with **bold** and *italic* text.

## Code Example

\`\`\`typescript
function hello(name: string) {
  return \`Hello, \${name}!\`;
}
\`\`\`

### Lists

- Item 1
- Item 2
  - Nested item
- [x] Completed task
- [ ] Incomplete task

> This is a quote

![Image](https://example.com/image.png)

---

> [info] This is a callout

<details>
<summary>Toggle content</summary>
Hidden content here
</details>

| Header 1 | Header 2 | Header 3 |
|----------|----------|----------|
| Cell 1   | Cell 2   | Cell 3   |
| Cell 4   | Cell 5   | Cell 6   |
`;

async function testConversionMapping() {
  console.log('🧪 Testing ConversionMapping...\n');
  
  try {
    // Test 1: Basic conversion
    console.log('1️⃣ Testing basic markdown conversion...');
    const mapping = new ConversionMapping();
    const result = mapping.convertToNotion(mapping['parseMarkdownElements'](testMarkdown));
    
    console.log(`✅ Converted ${result.statistics.converted} elements`);
    console.log(`⚠️  ${result.warnings.length} warnings`);
    console.log(`❌ ${result.errors.length} errors`);
    console.log(`📊 Success: ${result.success}\n`);

    // Test 2: Analysis
    console.log('2️⃣ Testing markdown analysis...');
    const analysis = mapping.analyzeMarkdown(testMarkdown);
    console.log(`📝 Elements found: ${analysis.elements.length}`);
    console.log(`✅ Supported: ${analysis.supportedCount}`);
    console.log(`❌ Unsupported: ${analysis.unsupportedCount}`);
    console.log(`📊 Compatibility: ${(analysis.conversionCompatibility * 100).toFixed(1)}%\n`);

    // Test 3: Metadata extraction
    console.log('3️⃣ Testing metadata extraction...');
    const metadata = mapping.extractMetadata(testMarkdown);
    console.log(`📄 Words: ${metadata.wordCount}`);
    console.log(`🔤 Characters: ${metadata.characterCount}`);
    console.log(`📏 Lines: ${metadata.lineCount}`);
    console.log(`🏷️  Headings: ${metadata.headingCount}`);
    console.log(`💻 Code blocks: ${metadata.codeBlockCount}`);
    console.log(`🖼️  Images: ${metadata.imageCount}`);
    console.log(`⏱️  Est. reading time: ${metadata.estimatedReadingTime} min\n`);

    // Test 4: Markdown flavor detection
    console.log('4️⃣ Testing markdown flavor detection...');
    const flavor = ConversionUtils.detectMarkdownFlavor(testMarkdown);
    console.log(`📋 Detected flavor: ${flavor.flavor}`);
    console.log(`🎯 Confidence: ${(flavor.confidence * 100).toFixed(1)}%`);
    console.log(`🔧 Features: ${flavor.features.join(', ')}\n`);

    // Test 5: Optimization
    console.log('5️⃣ Testing markdown optimization...');
    const optimization = mapping.optimizeMarkdown(testMarkdown);
    console.log(`🔧 Changes made: ${optimization.changes.length}`);
    if (optimization.changes.length > 0) {
      optimization.changes.forEach((change, i) => {
        console.log(`   ${i + 1}. ${change}`);
      });
    }

    console.log('\n🎉 All tests completed successfully!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    return false;
  }
  
  return true;
}

// Run the test
testConversionMapping()
  .then(success => {
    process.exit(success ? 0 : 1);
  })
  .catch(error => {
    console.error('💥 Unexpected error:', error);
    process.exit(1);
  });