/**
 * Download Page Command
 *
 * Downloads content from a Notion page and converts it to markdown
 */

import { NotionClientService } from '../adapters/notion-official/client.js';
import { defaultEnvironmentAdapter } from '../adapters/environment/environment-adapter.js';
import { writeFileSync } from 'fs';
import { dirname } from 'path';
import { mkdirSync } from 'fs';

export interface DownloadPageOptions {
  pageId: string;
  outputPath?: string;
  dryRun?: boolean;
  apiKey?: string;
  format?: 'markdown' | 'json';
  includeMetadata?: boolean;
}

export class DownloadPageCommand {
  private notionClient: NotionClientService;

  constructor() {
    // Initialize with environment adapter
    const apiKey = defaultEnvironmentAdapter.getString('NOTION_API_KEY') || process.env.NOTION_API_KEY;
    if (!apiKey) {
      throw new Error('NOTION_API_KEY is required for download operations');
    }

    this.notionClient = new NotionClientService({
      apiKey,
      timeout: defaultEnvironmentAdapter.getNumber('NOTION_TIMEOUT', 30000),
      retryAttempts: defaultEnvironmentAdapter.getNumber('NOTION_RETRY_ATTEMPTS', 3)
    });
  }

  async execute(options: DownloadPageOptions): Promise<{
    success: boolean;
    content?: string;
    filePath?: string;
    metadata?: any;
    error?: string;
  }> {
    try {
      console.log(`📥 Downloading page content from: ${options.pageId}`);

      // Get page metadata
      const pageResult = await this.notionClient.getPage(options.pageId);
      if (!pageResult.success) {
        return {
          success: false,
          error: `Failed to get page: ${pageResult.error}`
        };
      }

      console.log(`📄 Page title: ${pageResult.data?.getTitle() || 'Untitled'}`);

      // Get page blocks
      const blocksResult = await this.notionClient.getPageBlocks(options.pageId);
      if (!blocksResult.success) {
        return {
          success: false,
          error: `Failed to get page blocks: ${blocksResult.error}`
        };
      }

      console.log(`📋 Found ${blocksResult.data?.length || 0} blocks`);

      // Convert to markdown
      let content = '';
      if (options.format === 'json') {
        // Return raw JSON format
        const data = {
          page: pageResult.data?.toJSON(),
          blocks: blocksResult.data,
          downloadedAt: new Date().toISOString()
        };
        content = JSON.stringify(data, null, 2);
      } else {
        // Convert to markdown format
        try {
          content = this.convertBlocksToMarkdown(blocksResult.data || []);

          // Add metadata if requested
          if (options.includeMetadata) {
            const metadata = [
              '---',
              `title: "${pageResult.data?.getTitle() || 'Untitled'}"`,
              `notion_id: "${options.pageId}"`,
              `downloaded_at: "${new Date().toISOString()}"`,
              `url: "${pageResult.data?.getUrl() || ''}"`,
              `last_edited: "${pageResult.data?.metadata?.lastEditedTime?.toISOString() || ''}"`,
              '---',
              '',
              content
            ].join('\n');
            content = metadata;
          }
        } catch (conversionError) {
          console.warn('⚠️ Using fallback conversion method');
          // Fallback: simple text extraction
          content = this.extractSimpleText(blocksResult.data || []);
        }
      }

      // Handle dry-run mode
      if (options.dryRun) {
        console.log('🔍 DRY RUN - Content that would be written:');
        console.log('─'.repeat(80));
        console.log(content);
        console.log('─'.repeat(80));

        return {
          success: true,
          content,
          metadata: pageResult.data?.toJSON()
        };
      }

      // Write to file if output path is specified
      if (options.outputPath) {
        // Ensure directory exists
        const dir = dirname(options.outputPath);
        mkdirSync(dir, { recursive: true });

        writeFileSync(options.outputPath, content, 'utf-8');
        console.log(`✅ Content written to: ${options.outputPath}`);

        return {
          success: true,
          content,
          filePath: options.outputPath,
          metadata: pageResult.data?.toJSON()
        };
      }

      // If no output path, just return the content
      console.log('📝 Downloaded content:');
      console.log('─'.repeat(80));
      console.log(content);
      console.log('─'.repeat(80));

      return {
        success: true,
        content,
        metadata: pageResult.data?.toJSON()
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      return {
        success: false,
        error: errorMessage
      };
    }
  }

  private convertBlocksToMarkdown(blocks: any[]): string {
    if (!blocks || blocks.length === 0) {
      return '# Empty Page\n\nThis page has no content blocks.';
    }

    const lines: string[] = [];
    const numberedListCounters: number[] = []; // Stack for nested numbered lists

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      try {
        const converted = this.convertSingleBlockWithContext(block, i, blocks, numberedListCounters);
        if (converted.trim()) {
          lines.push(converted);
        }
      } catch (error) {
        console.warn(`⚠️ Failed to convert block type: ${block.type}`);
        // Add as comment
        lines.push(`<!-- Failed to convert ${block.type} block -->`);
      }
    }

    return lines.join('\n\n');
  }

  private convertSingleBlockWithContext(
    block: any, 
    index: number, 
    allBlocks: any[], 
    numberedListCounters: number[]
  ): string {
    if (!block || !block.type) return '';

    // Determine indentation level from block hierarchy
    const indentLevel = this.calculateIndentLevel(block, index, allBlocks);
    const indent = '  '.repeat(indentLevel); // 2 spaces per level

    // Convert block to markdown with proper context
    switch (block.type) {
      case 'paragraph':
        return this.extractRichText(block._content?.paragraph?.rich_text || block.paragraph?.rich_text || []);

      case 'heading_1': {
        const h1Text = this.extractRichText(block._content?.heading_1?.rich_text || block.heading_1?.rich_text || []);
        return `# ${h1Text}`;
      }

      case 'heading_2': {
        const h2Text = this.extractRichText(block._content?.heading_2?.rich_text || block.heading_2?.rich_text || []);
        return `## ${h2Text}`;
      }

      case 'heading_3': {
        const h3Text = this.extractRichText(block._content?.heading_3?.rich_text || block.heading_3?.rich_text || []);
        return `### ${h3Text}`;
      }

      case 'bulleted_list_item': {
        const bulletText = this.extractRichText(block._content?.bulleted_list_item?.rich_text || block.bulleted_list_item?.rich_text || []);
        return `${indent}- ${bulletText}`;
      }

      case 'numbered_list_item': {
        const numberText = this.extractRichText(block._content?.numbered_list_item?.rich_text || block.numbered_list_item?.rich_text || []);
        const number = this.getNumberedListNumber(block, index, allBlocks, numberedListCounters, indentLevel);
        return `${indent}${number}. ${numberText}`;
      }

      case 'code': {
        const codeText = this.extractRichText(block._content?.code?.rich_text || block.code?.rich_text || []);
        const language = block._content?.code?.language || block.code?.language || 'text';

        // Don't create empty code blocks
        if (!codeText.trim()) {
          return '';
        }

        return `\`\`\`${language}\n${codeText}\n\`\`\``;
      }

      case 'quote': {
        const quoteText = this.extractRichText(block._content?.quote?.rich_text || block.quote?.rich_text || []);
        return `> ${quoteText}`;
      }

      case 'divider':
        return '---';

      case 'table':
        return this.convertTableBlock(block);

      case 'table_row':
        return this.convertTableRowBlock(block);

      case 'to_do': {
        const todoText = this.extractRichText(block._content?.to_do?.rich_text || block.to_do?.rich_text || []);
        const isChecked = block._content?.to_do?.checked || block.to_do?.checked || false;
        return `${indent}- [${isChecked ? 'x' : ' '}] ${todoText}`;
      }

      default: {
        // Try to extract any rich text content
        const genericText = this.extractRichText(
          block.content?.rich_text ||
          block[block.type]?.rich_text ||
          []
        );
        return genericText ? `<!-- ${block.type} -->\n${genericText}` : `<!-- Unsupported block type: ${block.type} -->`;
      }
    }
  }

  /**
   * Calculate indentation level based on block hierarchy
   */
  private calculateIndentLevel(block: any, index: number, allBlocks: any[]): number {
    // Simple heuristic for now - would need more sophisticated logic
    // to properly detect Notion's nested structure from block data
    return 0;
  }

  /**
   * Get the correct number for numbered list items
   */
  private getNumberedListNumber(
    block: any, 
    index: number, 
    allBlocks: any[], 
    numberedListCounters: number[], 
    indentLevel: number
  ): number {
    // Ensure we have enough counters for this indent level
    while (numberedListCounters.length <= indentLevel) {
      numberedListCounters.push(0);
    }
    
    // Check if this is the start of a new numbered list
    const prevBlock = index > 0 ? allBlocks[index - 1] : null;
    const isPreviousNumberedListItem = prevBlock?.type === 'numbered_list_item';
    
    if (!isPreviousNumberedListItem) {
      // Reset counter for new list
      numberedListCounters[indentLevel] = 1;
    } else {
      // Increment counter for continuing list
      numberedListCounters[indentLevel]++;
    }
    
    return numberedListCounters[indentLevel];
  }

  // This method is deprecated - use convertSingleBlockWithContext instead
  private convertSingleBlock(block: any): string {
    // For backwards compatibility, delegate to the new method
    return this.convertSingleBlockWithContext(block, 0, [block], []);
  }

  private extractRichText(richTextArray: any[]): string {
    if (!Array.isArray(richTextArray)) return '';

    return richTextArray.map(text => {
      let content = text.plain_text || text.text?.content || '';

      // Apply formatting
      if (text.annotations) {
        if (text.annotations.bold) content = `**${content}**`;
        if (text.annotations.italic) content = `*${content}*`;
        if (text.annotations.code) content = `\`${content}\``;
        if (text.annotations.strikethrough) content = `~~${content}~~`;
      }

      // Handle links
      if (text.href) {
        content = `[${content}](${text.href})`;
      }

      return content;
    }).join('');
  }

  private extractSimpleText(blocks: any[]): string {
    if (!blocks || blocks.length === 0) {
      return '# Downloaded Content\n\nThis page appears to be empty or the content could not be parsed.';
    }

    const lines: string[] = ['# Downloaded Content', ''];

    for (const block of blocks) {
      try {
        if (block.type === 'paragraph' && block.paragraph?.rich_text) {
          const text = block.paragraph.rich_text.map((t: any) => t.plain_text || '').join('');
          if (text.trim()) lines.push(text);
        } else if (block.type?.includes('heading') && block[block.type]?.rich_text) {
          const text = block[block.type].rich_text.map((t: any) => t.plain_text || '').join('');
          const level = block.type === 'heading_1' ? '# ' : block.type === 'heading_2' ? '## ' : '### ';
          if (text.trim()) lines.push(`${level}${text}`);
        } else if (block[block.type]?.rich_text) {
          const text = block[block.type].rich_text.map((t: any) => t.plain_text || '').join('');
          if (text.trim()) lines.push(text);
        }
      } catch (error) {
        // Skip problematic blocks
        lines.push(`[Content block of type "${block.type}" could not be processed]`);
      }
    }

    return lines.join('\n\n');
  }

  private convertTableBlock(block: any): string {
    // Table blocks in Notion contain metadata about the table
    // but the actual content is in child table_row blocks
    // We'll handle this in the main conversion loop
    const tableWidth = block.table?.table_width || 0;
    console.log(`🔍 Table block with width: ${tableWidth}`);

    // Return empty string as table content will be handled by table_row blocks
    return '';
  }

  private convertTableRowBlock(block: any): string {
    if (!block.table_row?.cells) {
      return '';
    }

    const cells = block.table_row.cells;
    const row = cells.map((cell: any[]) => {
      const cellText = this.extractRichText(cell);
      return cellText.replace(/\|/g, '\\|'); // Escape pipes in cell content
    }).join(' | ');

    return `| ${row} |`;
  }
}