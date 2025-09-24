/**
 * Comprehensive Block Type Mapping System
 *
 * This module provides a complete mapping between Markdown elements and Notion block types,
 * covering all supported Notion block types for maximum compatibility.
 */

export interface NotionBlockType {
  // Text blocks
  paragraph: 'paragraph';
  heading_1: 'heading_1';
  heading_2: 'heading_2';
  heading_3: 'heading_3';

  // List blocks
  bulleted_list_item: 'bulleted_list_item';
  numbered_list_item: 'numbered_list_item';
  to_do: 'to_do';

  // Media blocks
  image: 'image';
  video: 'video';
  file: 'file';
  pdf: 'pdf';
  audio: 'audio';

  // Database blocks
  child_database: 'child_database';
  child_page: 'child_page';

  // Advanced blocks
  code: 'code';
  quote: 'quote';
  callout: 'callout';
  toggle: 'toggle';
  divider: 'divider';

  // Embed blocks
  bookmark: 'bookmark';
  embed: 'embed';
  link_preview: 'link_preview';

  // Layout blocks
  column_list: 'column_list';
  column: 'column';

  // Specialized blocks
  equation: 'equation';
  table: 'table';
  table_row: 'table_row';
  template: 'template';
  synced_block: 'synced_block';
  table_of_contents: 'table_of_contents';
  breadcrumb: 'breadcrumb';
}

export interface MarkdownType {
  // Text elements
  paragraph: 'paragraph';
  heading: 'heading';

  // List elements
  list_item: 'list_item';
  checkbox: 'checkbox';

  // Code elements
  code: 'code';
  inline_code: 'inline_code';

  // Quote elements
  quote: 'quote';

  // Media elements
  image: 'image';
  video: 'video';
  audio: 'audio';
  file: 'file';

  // Layout elements
  divider: 'divider';
  table: 'table';
  table_row: 'table_row';

  // Advanced elements
  callout: 'callout';
  toggle: 'toggle';
  equation: 'equation';

  // Embed elements
  link: 'link';
  embed: 'embed';
  bookmark: 'bookmark';
}

/**
 * Comprehensive mapping between Markdown and Notion block types
 */
export const BLOCK_TYPE_MAPPINGS: {
  [K in keyof MarkdownType]: {
    notionTypes: (keyof NotionBlockType)[];
    priority: number;
    bidirectional: boolean; // Can convert both ways
    fallback?: keyof NotionBlockType;
    conditions?: string[]; // Special conditions for mapping
  }
} = {
  // Text mappings
  paragraph: {
    notionTypes: ['paragraph'],
    priority: 10,
    bidirectional: true,
  },

  heading: {
    notionTypes: ['heading_1', 'heading_2', 'heading_3'],
    priority: 100,
    bidirectional: true,
    conditions: ['level-based mapping (1-3)'],
  },

  // List mappings
  list_item: {
    notionTypes: ['bulleted_list_item', 'numbered_list_item'],
    priority: 70,
    bidirectional: true,
    conditions: ['ordered/unordered detection'],
  },

  checkbox: {
    notionTypes: ['to_do'],
    priority: 75,
    bidirectional: true,
  },

  // Code mappings
  code: {
    notionTypes: ['code'],
    priority: 85,
    bidirectional: true,
    conditions: ['language detection', 'syntax highlighting'],
  },

  inline_code: {
    notionTypes: ['paragraph'], // Inline code becomes rich text in paragraph
    priority: 20,
    bidirectional: false,
    fallback: 'paragraph',
    conditions: ['rich text annotation'],
  },

  // Quote mappings
  quote: {
    notionTypes: ['quote', 'callout'],
    priority: 65,
    bidirectional: true,
    fallback: 'quote',
    conditions: ['callout type detection'],
  },

  // Media mappings
  image: {
    notionTypes: ['image'],
    priority: 55,
    bidirectional: true,
    conditions: ['URL validation', 'caption support'],
  },

  video: {
    notionTypes: ['video', 'embed'],
    priority: 60,
    bidirectional: true,
    fallback: 'embed',
    conditions: ['video URL detection'],
  },

  audio: {
    notionTypes: ['audio', 'file'],
    priority: 50,
    bidirectional: true,
    fallback: 'file',
  },

  file: {
    notionTypes: ['file', 'pdf'],
    priority: 45,
    bidirectional: true,
    fallback: 'file',
    conditions: ['file type detection'],
  },

  // Layout mappings
  divider: {
    notionTypes: ['divider'],
    priority: 60,
    bidirectional: true,
  },

  table: {
    notionTypes: ['table'],
    priority: 85,
    bidirectional: true,
    conditions: ['table structure validation'],
  },

  table_row: {
    notionTypes: ['table_row'],
    priority: 84,
    bidirectional: true,
  },

  // Advanced mappings
  callout: {
    notionTypes: ['callout', 'quote'],
    priority: 75,
    bidirectional: true,
    fallback: 'callout',
    conditions: ['callout type and icon detection'],
  },

  toggle: {
    notionTypes: ['toggle'],
    priority: 70,
    bidirectional: true,
    conditions: ['collapsible content support'],
  },

  equation: {
    notionTypes: ['equation'],
    priority: 80,
    bidirectional: true,
    conditions: ['LaTeX/KaTeX syntax'],
  },

  // Embed mappings
  link: {
    notionTypes: ['bookmark', 'embed', 'link_preview'],
    priority: 40,
    bidirectional: false,
    fallback: 'bookmark',
    conditions: ['URL analysis', 'link preview capability'],
  },

  embed: {
    notionTypes: ['embed', 'bookmark'],
    priority: 65,
    bidirectional: true,
    fallback: 'embed',
    conditions: ['embed provider support'],
  },

  bookmark: {
    notionTypes: ['bookmark', 'link_preview'],
    priority: 50,
    bidirectional: true,
    fallback: 'bookmark',
  },
};

/**
 * Notion block types that don't have direct Markdown equivalents
 */
export const NOTION_ONLY_BLOCKS: {
  [K in keyof Pick<NotionBlockType,
    'child_database' | 'child_page' | 'column_list' | 'column' |
    'template' | 'synced_block' | 'table_of_contents' | 'breadcrumb'
  >]: {
    fallbackMarkdown: keyof MarkdownType;
    conversionStrategy: 'ignore' | 'convert_to_text' | 'convert_to_link';
    description: string;
  }
} = {
  child_database: {
    fallbackMarkdown: 'link',
    conversionStrategy: 'convert_to_link',
    description: 'Convert to markdown link with database URL',
  },

  child_page: {
    fallbackMarkdown: 'link',
    conversionStrategy: 'convert_to_link',
    description: 'Convert to markdown link with page URL',
  },

  column_list: {
    fallbackMarkdown: 'paragraph',
    conversionStrategy: 'ignore',
    description: 'Layout block - columns flattened in markdown',
  },

  column: {
    fallbackMarkdown: 'paragraph',
    conversionStrategy: 'ignore',
    description: 'Layout block - column content preserved',
  },

  template: {
    fallbackMarkdown: 'paragraph',
    conversionStrategy: 'convert_to_text',
    description: 'Template content converted to plain text',
  },

  synced_block: {
    fallbackMarkdown: 'paragraph',
    conversionStrategy: 'convert_to_text',
    description: 'Synced content converted to static text',
  },

  table_of_contents: {
    fallbackMarkdown: 'paragraph',
    conversionStrategy: 'ignore',
    description: 'TOC regenerated from markdown headings',
  },

  breadcrumb: {
    fallbackMarkdown: 'paragraph',
    conversionStrategy: 'convert_to_text',
    description: 'Breadcrumb converted to text path',
  },
};

/**
 * Markdown elements that need special handling for Notion
 */
export const MARKDOWN_SPECIAL_CASES: {
  [key: string]: {
    notionEquivalent: keyof NotionBlockType;
    processingNotes: string;
    limitations?: string[];
  }
} = {
  'nested_lists': {
    notionEquivalent: 'bulleted_list_item',
    processingNotes: 'Use has_children and children array for nesting',
    limitations: ['Deep nesting may be flattened', 'Indentation info may be lost'],
  },

  'inline_formatting': {
    notionEquivalent: 'paragraph',
    processingNotes: 'Use rich_text annotations for bold, italic, code, etc.',
    limitations: ['Some markdown formatting may not have Notion equivalent'],
  },

  'html_blocks': {
    notionEquivalent: 'code',
    processingNotes: 'Convert to code block with html language',
    limitations: ['HTML rendering not supported in Notion'],
  },

  'yaml_frontmatter': {
    notionEquivalent: 'paragraph',
    processingNotes: 'Convert to database properties or text block',
    limitations: ['Structure may be lost in conversion'],
  },

  'markdown_tables_complex': {
    notionEquivalent: 'table',
    processingNotes: 'Notion tables have different capabilities',
    limitations: ['Column alignment', 'Cell merging', 'Complex formatting'],
  },
};

/**
 * Priority-based conversion strategy
 */
export const CONVERSION_PRIORITIES = {
  CRITICAL: 100,  // Essential blocks (headings, paragraphs)
  HIGH: 80,       // Important content (code, tables, images)
  MEDIUM: 60,     // Enhanced content (quotes, callouts, dividers)
  LOW: 40,        // Nice-to-have (embeds, bookmarks)
  MINIMAL: 20,    // Fallback handling (inline elements)
} as const;

/**
 * Supported rich text annotations mapping
 */
export const RICH_TEXT_MAPPINGS = {
  bold: { markdown: '**text**', notion: { bold: true } },
  italic: { markdown: '*text*', notion: { italic: true } },
  strikethrough: { markdown: '~~text~~', notion: { strikethrough: true } },
  underline: { markdown: '<u>text</u>', notion: { underline: true } },
  code: { markdown: '`text`', notion: { code: true } },
  link: { markdown: '[text](url)', notion: { href: 'url' } },
} as const;

/**
 * Color mappings between Markdown and Notion
 */
export const COLOR_MAPPINGS = {
  notion_to_markdown: {
    'default': '',
    'gray': '',
    'brown': '',
    'orange': '',
    'yellow': '',
    'green': '',
    'blue': '',
    'purple': '',
    'pink': '',
    'red': '',
    'gray_background': '',
    'brown_background': '',
    'orange_background': '',
    'yellow_background': '',
    'green_background': '',
    'blue_background': '',
    'purple_background': '',
    'pink_background': '',
    'red_background': '',
  },
  markdown_to_notion: {
    // Markdown doesn't have native color support
    // Could use HTML tags or special syntax
  }
} as const;