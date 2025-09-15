/**
 * ContentManager
 *
 * 페이지 콘텐츠 처리 전용 서비스
 * - 마크다운 파싱
 * - Notion 블록 변환
 * - 콘텐츠 검증
 */

export interface ContentBlock {
  object: 'block';
  type: string;
  [key: string]: any;
}

export interface ContentProcessResult {
  blocks: ContentBlock[];
  isValid: boolean;
  errors: string[];
  warnings: string[];
  stats: {
    totalBlocks: number;
    blockTypes: Record<string, number>;
    characterCount: number;
    wordCount: number;
  };
}

export interface ContentConfig {
  maxBlocksPerPage?: number;
  allowedBlockTypes?: string[];
  autoOptimize?: boolean;
  preserveFormatting?: boolean;
}

export class ContentManager {
  private config: ContentConfig;

  constructor(config: ContentConfig = {}) {
    this.config = {
      maxBlocksPerPage: 100,
      allowedBlockTypes: [
        'paragraph', 'heading_1', 'heading_2', 'heading_3',
        'bulleted_list_item', 'numbered_list_item', 'quote',
        'code', 'callout', 'divider', 'to_do'
      ],
      autoOptimize: true,
      preserveFormatting: true,
      ...config
    };
  }

  /**
   * 마크다운 콘텐츠를 Notion 블록으로 변환
   */
  public processMarkdown(markdownContent: string): ContentProcessResult {
    const result: ContentProcessResult = {
      blocks: [],
      isValid: true,
      errors: [],
      warnings: [],
      stats: {
        totalBlocks: 0,
        blockTypes: {},
        characterCount: 0,
        wordCount: 0
      }
    };

    try {
      // 1. 마크다운 전처리
      const cleanedContent = this.preprocessMarkdown(markdownContent);

      // 2. 블록 변환
      result.blocks = this.convertToBlocks(cleanedContent);

      // 3. 블록 최적화
      if (this.config.autoOptimize) {
        result.blocks = this.optimizeBlocks(result.blocks);
      }

      // 4. 검증
      const validation = this.validate(result.blocks);
      result.isValid = validation.isValid;
      result.errors = validation.errors;
      result.warnings = validation.warnings;

      // 5. 통계 생성
      result.stats = this.generateStats(result.blocks, cleanedContent);

    } catch (error) {
      result.isValid = false;
      result.errors.push(`Content processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  /**
   * 마크다운 전처리
   */
  private preprocessMarkdown(content: string): string {
    // 빈 줄 정리
    let cleaned = content.replace(/\n{3,}/g, '\n\n');

    // 줄 끝 공백 제거
    cleaned = cleaned.replace(/[ \t]+$/gm, '');

    // 시작/끝 공백 제거
    cleaned = cleaned.trim();

    return cleaned;
  }

  /**
   * 마크다운을 Notion 블록으로 변환
   */
  private convertToBlocks(content: string): ContentBlock[] {
    const lines = content.split('\n');
    const blocks: ContentBlock[] = [];
    let currentListType: 'bulleted' | 'numbered' | null = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (line.trim() === '') {
        currentListType = null;
        continue;
      }

      const block = this.parseLineToBlock(line, currentListType);
      if (block) {
        blocks.push(block);

        // 리스트 타입 추적
        if (block.type === 'bulleted_list_item') {
          currentListType = 'bulleted';
        } else if (block.type === 'numbered_list_item') {
          currentListType = 'numbered';
        } else {
          currentListType = null;
        }
      }
    }

    return blocks;
  }

  /**
   * 한 줄을 Notion 블록으로 파싱
   */
  private parseLineToBlock(line: string, currentListType: 'bulleted' | 'numbered' | null): ContentBlock | null {
    const trimmedLine = line.trim();

    // 헤딩
    if (trimmedLine.startsWith('# ')) {
      return this.createHeadingBlock(1, trimmedLine.slice(2));
    }
    if (trimmedLine.startsWith('## ')) {
      return this.createHeadingBlock(2, trimmedLine.slice(3));
    }
    if (trimmedLine.startsWith('### ')) {
      return this.createHeadingBlock(3, trimmedLine.slice(4));
    }

    // 구분선
    if (trimmedLine === '---' || trimmedLine === '***') {
      return this.createDividerBlock();
    }

    // 코드 블록 시작 (간단한 처리)
    if (trimmedLine.startsWith('```')) {
      const language = trimmedLine.slice(3).trim();
      return this.createCodeBlock('', language);
    }

    // 인용
    if (trimmedLine.startsWith('> ')) {
      return this.createQuoteBlock(trimmedLine.slice(2));
    }

    // To-do 리스트
    if (trimmedLine.startsWith('- [ ]') || trimmedLine.startsWith('- [x]')) {
      const checked = trimmedLine.startsWith('- [x]');
      const text = trimmedLine.slice(5).trim();
      return this.createTodoBlock(text, checked);
    }

    // 불렛 리스트
    if (trimmedLine.startsWith('- ') || trimmedLine.startsWith('* ')) {
      return this.createListBlock('bulleted', trimmedLine.slice(2));
    }

    // 숫자 리스트
    const numberedMatch = trimmedLine.match(/^(\d+)\.\s+(.+)$/);
    if (numberedMatch) {
      return this.createListBlock('numbered', numberedMatch[2]);
    }

    // 일반 문단
    if (trimmedLine.length > 0) {
      return this.createParagraphBlock(trimmedLine);
    }

    return null;
  }

  /**
   * 헤딩 블록 생성
   */
  private createHeadingBlock(level: 1 | 2 | 3, text: string): ContentBlock {
    const headingType = `heading_${level}` as 'heading_1' | 'heading_2' | 'heading_3';

    return {
      object: 'block',
      type: headingType,
      [headingType]: {
        rich_text: this.parseRichText(text)
      }
    };
  }

  /**
   * 문단 블록 생성
   */
  private createParagraphBlock(text: string): ContentBlock {
    return {
      object: 'block',
      type: 'paragraph',
      paragraph: {
        rich_text: this.parseRichText(text)
      }
    };
  }

  /**
   * 리스트 블록 생성
   */
  private createListBlock(type: 'bulleted' | 'numbered', text: string): ContentBlock {
    const blockType = type === 'bulleted' ? 'bulleted_list_item' : 'numbered_list_item';

    return {
      object: 'block',
      type: blockType,
      [blockType]: {
        rich_text: this.parseRichText(text)
      }
    };
  }

  /**
   * 인용 블록 생성
   */
  private createQuoteBlock(text: string): ContentBlock {
    return {
      object: 'block',
      type: 'quote',
      quote: {
        rich_text: this.parseRichText(text)
      }
    };
  }

  /**
   * 코드 블록 생성
   */
  private createCodeBlock(code: string, language: string = ''): ContentBlock {
    return {
      object: 'block',
      type: 'code',
      code: {
        rich_text: [{
          type: 'text',
          text: { content: code }
        }],
        language: language || 'plain text'
      }
    };
  }

  /**
   * To-do 블록 생성
   */
  private createTodoBlock(text: string, checked: boolean): ContentBlock {
    return {
      object: 'block',
      type: 'to_do',
      to_do: {
        rich_text: this.parseRichText(text),
        checked: checked
      }
    };
  }

  /**
   * 구분선 블록 생성
   */
  private createDividerBlock(): ContentBlock {
    return {
      object: 'block',
      type: 'divider',
      divider: {}
    };
  }

  /**
   * 리치 텍스트 파싱 (간단한 구현)
   */
  private parseRichText(text: string): Array<{
    type: 'text';
    text: { content: string; link?: { url: string } | null };
    annotations?: {
      bold?: boolean;
      italic?: boolean;
      strikethrough?: boolean;
      underline?: boolean;
      code?: boolean;
      color?: string;
    };
  }> {
    // 간단한 리치 텍스트 처리
    // 실제로는 더 복잡한 마크다운 파싱이 필요

    // **bold** 처리
    if (text.includes('**')) {
      const parts = text.split('**');
      const richText: any[] = [];

      for (let i = 0; i < parts.length; i++) {
        if (i % 2 === 0) {
          // 일반 텍스트
          if (parts[i]) {
            richText.push({
              type: 'text',
              text: { content: parts[i] }
            });
          }
        } else {
          // 볼드 텍스트
          if (parts[i]) {
            richText.push({
              type: 'text',
              text: { content: parts[i] },
              annotations: { bold: true }
            });
          }
        }
      }
      return richText;
    }

    // `code` 처리
    if (text.includes('`')) {
      const parts = text.split('`');
      const richText: any[] = [];

      for (let i = 0; i < parts.length; i++) {
        if (i % 2 === 0) {
          // 일반 텍스트
          if (parts[i]) {
            richText.push({
              type: 'text',
              text: { content: parts[i] }
            });
          }
        } else {
          // 코드 텍스트
          if (parts[i]) {
            richText.push({
              type: 'text',
              text: { content: parts[i] },
              annotations: { code: true }
            });
          }
        }
      }
      return richText;
    }

    // 기본 텍스트
    return [{
      type: 'text',
      text: { content: text }
    }];
  }

  /**
   * 블록 최적화
   */
  private optimizeBlocks(blocks: ContentBlock[]): ContentBlock[] {
    // 연속된 빈 문단 제거
    const optimized = blocks.filter((block, index) => {
      if (block.type === 'paragraph') {
        const paragraph = block.paragraph;
        if (paragraph && paragraph.rich_text && paragraph.rich_text.length === 0) {
          return false;
        }
        if (paragraph && paragraph.rich_text && paragraph.rich_text.length === 1) {
          const firstText = paragraph.rich_text[0];
          if (firstText.text.content.trim() === '') {
            return false;
          }
        }
      }
      return true;
    });

    return optimized;
  }

  /**
   * 블록 검증
   */
  private validate(blocks: ContentBlock[]): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // 블록 수 제한 확인
    if (this.config.maxBlocksPerPage && blocks.length > this.config.maxBlocksPerPage) {
      errors.push(`Too many blocks: ${blocks.length} exceeds limit of ${this.config.maxBlocksPerPage}`);
    }

    // 허용된 블록 타입 확인
    if (this.config.allowedBlockTypes) {
      for (const block of blocks) {
        if (!this.config.allowedBlockTypes.includes(block.type)) {
          warnings.push(`Block type '${block.type}' is not in allowed types`);
        }
      }
    }

    // 빈 블록 확인
    for (const block of blocks) {
      if (this.isEmptyBlock(block)) {
        warnings.push(`Empty ${block.type} block detected`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * 빈 블록 확인
   */
  private isEmptyBlock(block: ContentBlock): boolean {
    if (block.type === 'divider') {
      return false; // 구분선은 빈 블록이 아님
    }

    const content = block[block.type];
    if (!content) return true;

    if (content.rich_text && Array.isArray(content.rich_text)) {
      return content.rich_text.length === 0 ||
             content.rich_text.every((rt: any) => !rt.text?.content?.trim());
    }

    return false;
  }

  /**
   * 통계 생성
   */
  private generateStats(blocks: ContentBlock[], originalContent: string): {
    totalBlocks: number;
    blockTypes: Record<string, number>;
    characterCount: number;
    wordCount: number;
  } {
    const blockTypes: Record<string, number> = {};

    for (const block of blocks) {
      blockTypes[block.type] = (blockTypes[block.type] || 0) + 1;
    }

    const characterCount = originalContent.length;
    const wordCount = originalContent.split(/\s+/).filter(word => word.length > 0).length;

    return {
      totalBlocks: blocks.length,
      blockTypes,
      characterCount,
      wordCount
    };
  }

  /**
   * 설정 업데이트
   */
  public updateConfig(newConfig: Partial<ContentConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * 현재 설정 반환
   */
  public getConfig(): ContentConfig {
    return { ...this.config };
  }
}

export default ContentManager;