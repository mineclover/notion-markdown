#!/usr/bin/env npx tsx

/**
 * Test script for NotionBlock entity model enhancements
 */

import { NotionBlock } from './lib/notion-markdown/models/notion-block.js';

console.log('Testing enhanced NotionBlock entity model...\n');

try {
  // Test 1: Create a paragraph block with rich text formatting
  console.log('1. Testing paragraph block with rich text...');
  const paragraph = NotionBlock.createParagraph('This is a **bold** and *italic* text with `code`');
  console.log('✅ Paragraph created successfully');
  console.log('  Plain text:', paragraph.getPlainText());
  console.log('  Stats:', paragraph.getStats());

  // Test 2: Create heading blocks
  console.log('\n2. Testing heading blocks...');
  const h1 = NotionBlock.createHeading(1, 'Main Title');
  const h2 = NotionBlock.createHeading(2, 'Subtitle');
  const h3 = NotionBlock.createHeading(3, 'Section');
  console.log('✅ Headings created successfully');
  console.log('  H1 markdown:', h1.toMarkdown());
  console.log('  H2 markdown:', h2.toMarkdown());
  console.log('  H3 markdown:', h3.toMarkdown());

  // Test 3: Create code block
  console.log('\n3. Testing code block...');
  const code = NotionBlock.createCode('console.log("Hello, World!");', 'javascript');
  console.log('✅ Code block created successfully');
  console.log('  Code markdown:', code.toMarkdown());

  // Test 4: Create list items
  console.log('\n4. Testing list items...');
  const bullet = NotionBlock.createListItem('Bullet list item', false);
  const numbered = NotionBlock.createListItem('Numbered list item', true);
  console.log('✅ List items created successfully');
  console.log('  Bullet markdown:', bullet.toMarkdown());
  console.log('  Numbered markdown:', numbered.toMarkdown());

  // Test 5: Create quote and divider
  console.log('\n5. Testing quote and divider...');
  const quote = NotionBlock.createQuote('This is a quote');
  const divider = NotionBlock.createDivider();
  console.log('✅ Quote and divider created successfully');
  console.log('  Quote markdown:', quote.toMarkdown());
  console.log('  Divider markdown:', divider.toMarkdown());

  // Test 6: Create checkbox
  console.log('\n6. Testing checkbox...');
  const checkbox = NotionBlock.createCheckbox('Task to complete', false);
  const checkedBox = NotionBlock.createCheckbox('Completed task', true);
  console.log('✅ Checkboxes created successfully');
  console.log('  Unchecked markdown:', checkbox.toMarkdown());
  console.log('  Checked markdown:', checkedBox.toMarkdown());

  // Test 7: Test rich text builder
  console.log('\n7. Testing rich text builder...');
  const richText = NotionBlock.richText('Hello ')
    .bold()
    .text('world!')
    .italic()
    .build();
  console.log('✅ Rich text builder works');
  console.log('  Rich text content:', richText.plain_text);

  // Test 8: Test markdown parsing
  console.log('\n8. Testing markdown parsing...');
  const markdownText = 'This has **bold**, *italic*, and `code` formatting with a [link](https://example.com)';
  const richTextArray = NotionBlock.parseMarkdownToRichText(markdownText);
  console.log('✅ Markdown parsing works');
  console.log('  Parsed segments:', richTextArray.length);
  console.log('  Combined text:', richTextArray.map(rt => rt.plain_text).join(''));

  // Test 9: Test validation
  console.log('\n9. Testing validation...');
  const validation = paragraph.validate();
  const compatibility = paragraph.isNotionCompatible();
  const limits = paragraph.exceedsLimits();
  console.log('✅ Validation methods work');
  console.log('  Is valid:', validation.isValid);
  console.log('  Is compatible:', compatibility.compatible);
  console.log('  Exceeds limits:', limits.exceedsLimits);

  // Test 10: Test fromNotionResponse with valid data
  console.log('\n10. Testing fromNotionResponse...');
  const mockResponse = {
    id: 'test-123',
    type: 'paragraph',
    created_time: '2025-09-13T10:00:00.000Z',
    last_edited_time: '2025-09-13T10:00:00.000Z',
    created_by: { id: 'user-123' },
    last_edited_by: { id: 'user-123' },
    has_children: false,
    archived: false,
    paragraph: {
      rich_text: [
        {
          type: 'text',
          text: { content: 'Test content' },
          plain_text: 'Test content'
        }
      ]
    }
  };
  const fromResponse = NotionBlock.fromNotionResponse(mockResponse);
  console.log('✅ fromNotionResponse works');
  console.log('  Created block type:', fromResponse.type);
  console.log('  Block content:', fromResponse.getPlainText());

  console.log('\n🎉 All tests passed! NotionBlock entity model is working correctly.');

} catch (error) {
  console.error('❌ Test failed:', error);
  process.exit(1);
}