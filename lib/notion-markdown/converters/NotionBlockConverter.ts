/**
 * NotionBlockConverter
 *
 * Notion 블록을 마크다운으로 변환하는 확장 가능한 시스템
 * - 블록 타입별 변환기 관리
 * - 지원/미지원 블록 추적
 * - 새로운 블록 타입 쉽게 추가 가능
 */

export interface BlockConverter {
  /**
   * 블록을 마크다운으로 변환
   */
  convert(block: any): string | null;

  /**
   * 이 변환기가 지원하는 블록 타입들
   */
  getSupportedTypes(): string[];

  /**
   * 변환기 설명
   */
  getDescription(): string;
}

export interface RichTextExtractor {
  /**
   * Notion rich text를 마크다운으로 변환
   */
  extractRichText(richText: any[]): string;
}

export interface ConversionStats {
  totalBlocks: number;
  convertedBlocks: number;
  skippedBlocks: number;
  unsupportedTypes: string[];
  conversionRate: number;
}

export interface ConversionOptions {
  /**
   * 미지원 블록 타입을 로그에 기록할지 여부
   */
  logUnsupportedBlocks?: boolean;

  /**
   * 빈 블록을 포함할지 여부
   */
  includeEmptyBlocks?: boolean;

  /**
   * 변환 통계를 수집할지 여부
   */
  collectStats?: boolean;

  /**
   * 미지원 블록을 주석으로 포함할지 여부
   */
  includeUnsupportedAsComments?: boolean;
}

/**
 * 기본 Rich Text 추출기
 */
export class DefaultRichTextExtractor implements RichTextExtractor {
  public extractRichText(richText: any[]): string {
    if (!Array.isArray(richText)) {
      return '';
    }

    return richText
      .map((text: any) => {
        const content = text.text?.content || text.plain_text || '';

        // 기본 서식 처리
        let formattedContent = content;

        if (text.annotations) {
          if (text.annotations.bold) {
            formattedContent = `**${formattedContent}**`;
          }
          if (text.annotations.italic) {
            formattedContent = `*${formattedContent}*`;
          }
          if (text.annotations.code) {
            formattedContent = `\`${formattedContent}\``;
          }
          if (text.annotations.strikethrough) {
            formattedContent = `~~${formattedContent}~~`;
          }
          if (text.annotations.underline) {
            formattedContent = `<u>${formattedContent}</u>`;
          }
        }

        // 링크 처리
        if (text.text?.link?.url) {
          formattedContent = `[${formattedContent}](${text.text.link.url})`;
        }

        return formattedContent;
      })
      .join('');
  }
}

/**
 * 텍스트 블록 변환기
 */
export class TextBlockConverter implements BlockConverter {
  constructor(private richTextExtractor: RichTextExtractor) {}

  convert(block: any): string | null {
    switch (block.type) {
      case 'paragraph':
        return this.richTextExtractor.extractRichText(block.paragraph?.rich_text || []);
      default:
        return null;
    }
  }

  getSupportedTypes(): string[] {
    return ['paragraph'];
  }

  getDescription(): string {
    return '기본 텍스트 블록 변환기';
  }
}

/**
 * 헤딩 블록 변환기
 */
export class HeadingBlockConverter implements BlockConverter {
  constructor(private richTextExtractor: RichTextExtractor) {}

  convert(block: any): string | null {
    switch (block.type) {
      case 'heading_1': {
        const h1Text = this.richTextExtractor.extractRichText(block.heading_1?.rich_text || []);
        return h1Text ? `# ${h1Text}` : null;
      }

      case 'heading_2': {
        const h2Text = this.richTextExtractor.extractRichText(block.heading_2?.rich_text || []);
        return h2Text ? `## ${h2Text}` : null;
      }

      case 'heading_3': {
        const h3Text = this.richTextExtractor.extractRichText(block.heading_3?.rich_text || []);
        return h3Text ? `### ${h3Text}` : null;
      }

      default:
        return null;
    }
  }

  getSupportedTypes(): string[] {
    return ['heading_1', 'heading_2', 'heading_3'];
  }

  getDescription(): string {
    return '헤딩 블록 변환기 (H1, H2, H3)';
  }
}

/**
 * 리스트 블록 변환기
 */
export class ListBlockConverter implements BlockConverter {
  constructor(private richTextExtractor: RichTextExtractor) {}

  convert(block: any): string | null {
    switch (block.type) {
      case 'bulleted_list_item': {
        const bulletText = this.richTextExtractor.extractRichText(block.bulleted_list_item?.rich_text || []);
        return bulletText ? `- ${bulletText}` : null;
      }

      case 'numbered_list_item': {
        const numberedText = this.richTextExtractor.extractRichText(block.numbered_list_item?.rich_text || []);
        return numberedText ? `1. ${numberedText}` : null;
      }

      case 'to_do': {
        const todoText = this.richTextExtractor.extractRichText(block.to_do?.rich_text || []);
        const checked = block.to_do?.checked ? 'x' : ' ';
        return todoText ? `- [${checked}] ${todoText}` : null;
      }

      default:
        return null;
    }
  }

  getSupportedTypes(): string[] {
    return ['bulleted_list_item', 'numbered_list_item', 'to_do'];
  }

  getDescription(): string {
    return '리스트 블록 변환기 (불릿, 번호, 체크박스)';
  }
}

/**
 * 특수 블록 변환기
 */
export class SpecialBlockConverter implements BlockConverter {
  constructor(private richTextExtractor: RichTextExtractor) {}

  convert(block: any): string | null {
    switch (block.type) {
      case 'quote': {
        const quoteText = this.richTextExtractor.extractRichText(block.quote?.rich_text || []);
        return quoteText ? `> ${quoteText}` : null;
      }

      case 'code': {
        const codeText = this.richTextExtractor.extractRichText(block.code?.rich_text || []);
        const language = block.code?.language || '';
        return codeText ? `\`\`\`${language}\n${codeText}\n\`\`\`` : null;
      }

      case 'callout': {
        const calloutText = this.richTextExtractor.extractRichText(block.callout?.rich_text || []);
        const icon = block.callout?.icon?.emoji || '💡';
        return calloutText ? `${icon} ${calloutText}` : null;
      }

      case 'divider':
        return '---';

      default:
        return null;
    }
  }

  getSupportedTypes(): string[] {
    return ['quote', 'code', 'callout', 'divider'];
  }

  getDescription(): string {
    return '특수 블록 변환기 (인용, 코드, 콜아웃, 구분선)';
  }
}

/**
 * 메인 Notion 블록 변환기
 */
export class NotionBlockConverter {
  private converters: Map<string, BlockConverter> = new Map();
  private richTextExtractor: RichTextExtractor;

  constructor(options?: { richTextExtractor?: RichTextExtractor }) {
    this.richTextExtractor = options?.richTextExtractor || new DefaultRichTextExtractor();
    this.registerDefaultConverters();
  }

  /**
   * 기본 변환기들을 등록
   */
  private registerDefaultConverters(): void {
    const textConverter = new TextBlockConverter(this.richTextExtractor);
    const headingConverter = new HeadingBlockConverter(this.richTextExtractor);
    const listConverter = new ListBlockConverter(this.richTextExtractor);
    const specialConverter = new SpecialBlockConverter(this.richTextExtractor);

    this.registerConverter(textConverter);
    this.registerConverter(headingConverter);
    this.registerConverter(listConverter);
    this.registerConverter(specialConverter);
  }

  /**
   * 새로운 변환기 등록
   */
  public registerConverter(converter: BlockConverter): void {
    for (const type of converter.getSupportedTypes()) {
      this.converters.set(type, converter);
    }
  }

  /**
   * 블록 배열을 마크다운으로 변환
   */
  public convertBlocksToMarkdown(
    blocks: any[],
    options: ConversionOptions = {}
  ): {
    markdown: string;
    stats?: ConversionStats
  } {
    const {
      logUnsupportedBlocks = true,
      includeEmptyBlocks = false,
      collectStats = false,
      includeUnsupportedAsComments = false
    } = options;

    const markdownLines: string[] = [];
    const stats: ConversionStats = {
      totalBlocks: blocks.length,
      convertedBlocks: 0,
      skippedBlocks: 0,
      unsupportedTypes: [],
      conversionRate: 0
    };

    for (const block of blocks) {
      const markdownBlock = this.convertSingleBlock(block);

      if (markdownBlock) {
        markdownLines.push(markdownBlock);
        if (collectStats) stats.convertedBlocks++;
      } else {
        // 미지원 블록 처리
        const blockType = block.type;

        if (collectStats && !stats.unsupportedTypes.includes(blockType)) {
          stats.unsupportedTypes.push(blockType);
        }

        if (logUnsupportedBlocks) {
          console.log(`⚠️  Unsupported block type: ${blockType}`);
        }

        if (includeUnsupportedAsComments) {
          markdownLines.push(`<!-- Unsupported Notion block: ${blockType} -->`);
        }

        if (collectStats) stats.skippedBlocks++;
      }
    }

    // 빈 블록 필터링
    const filteredLines = includeEmptyBlocks
      ? markdownLines
      : markdownLines.filter(line => line.trim().length > 0);

    if (collectStats) {
      stats.conversionRate = stats.totalBlocks > 0
        ? (stats.convertedBlocks / stats.totalBlocks) * 100
        : 0;
    }

    return {
      markdown: filteredLines.join('\n\n'),
      stats: collectStats ? stats : undefined
    };
  }

  /**
   * 단일 블록을 마크다운으로 변환
   */
  public convertSingleBlock(block: any): string | null {
    const converter = this.converters.get(block.type);
    if (converter) {
      try {
        return converter.convert(block);
      } catch (error) {
        console.error(`Error converting block type ${block.type}:`, error);
        return null;
      }
    }
    return null;
  }

  /**
   * 지원하는 블록 타입 목록 반환
   */
  public getSupportedBlockTypes(): string[] {
    const types = new Set<string>();
    for (const converter of new Set(this.converters.values())) {
      converter.getSupportedTypes().forEach(type => types.add(type));
    }
    return Array.from(types).sort();
  }

  /**
   * 미지원 블록 타입 찾기
   */
  public getUnsupportedBlockTypes(blocks: any[]): string[] {
    const supportedTypes = new Set(this.getSupportedBlockTypes());
    const unsupportedTypes = new Set<string>();

    for (const block of blocks) {
      if (!supportedTypes.has(block.type)) {
        unsupportedTypes.add(block.type);
      }
    }

    return Array.from(unsupportedTypes).sort();
  }

  /**
   * 변환기 정보 반환
   */
  public getConverterInfo(): Array<{
    types: string[];
    description: string;
    converter: string;
  }> {
    const converterInfo = new Map<BlockConverter, string[]>();

    // 변환기별 지원 타입 수집
    for (const [type, converter] of this.converters) {
      if (!converterInfo.has(converter)) {
        converterInfo.set(converter, []);
      }
      converterInfo.get(converter)!.push(type);
    }

    return Array.from(converterInfo.entries()).map(([converter, types]) => ({
      types: types.sort(),
      description: converter.getDescription(),
      converter: converter.constructor.name
    }));
  }

  /**
   * 변환 통계 생성
   */
  public generateStats(blocks: any[]): ConversionStats {
    const result = this.convertBlocksToMarkdown(blocks, { collectStats: true });
    return result.stats!;
  }
}

export default NotionBlockConverter;