/**
 * Validator
 * 
 * Comprehensive validation functions for markdown content, Notion configuration, and sync operations
 */

import { MarkdownFile } from '../../core/models/markdown-file.js';
import { APIConfig, ValidationConfig } from '../../core/models/api-config.js';
import { NotionClientService } from '../../adapters/notion-official/client.js';
import { SyncRequest } from './sync-engine.js';

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  score: number; // 0-100 validation score
  recommendations: string[];
}

export interface ValidationError {
  category: 'content' | 'configuration' | 'notion' | 'syntax' | 'compatibility';
  field?: string;
  message: string;
  severity: 'error' | 'warning' | 'info';
  code: string;
  suggestion?: string;
  lineNumber?: number;
  context?: any;
}

export interface ValidationWarning extends ValidationError {
  severity: 'warning';
}

export interface ValidationContext {
  strictMode?: boolean;
  validateNotion?: boolean;
  validateContent?: boolean;
  validateConfiguration?: boolean;
  maxValidationTime?: number;
}

export interface ContentValidationOptions {
  requireTitle?: boolean;
  maxFileSize?: number;
  maxLineLength?: number;
  allowedLanguages?: string[];
  checkSpelling?: boolean;
  validateLinks?: boolean;
  notionCompatibility?: boolean;
}

export interface NotionValidationOptions {
  validatePageAccess?: boolean;
  validateDatabaseSchema?: boolean;
  checkPermissions?: boolean;
  validateApiKey?: boolean;
  testConnection?: boolean;
}

export class Validator {
  private config: APIConfig;
  private notionClient?: NotionClientService;

  constructor(config: APIConfig) {
    this.config = config;
    if (config.getNotionConfig().apiKey) {
      this.notionClient = NotionClientService.fromConfig(config);
    }
  }

  /**
   * Comprehensive validation of a sync request
   */
  public async validateSyncRequest(
    request: SyncRequest,
    context: ValidationContext = {}
  ): Promise<ValidationResult> {
    const startTime = Date.now();
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
      score: 100,
      recommendations: [],
    };

    const ctx = {
      strictMode: false,
      validateNotion: true,
      validateContent: true,
      validateConfiguration: true,
      maxValidationTime: 30000, // 30 seconds
      ...context,
    };

    try {
      // 1. Validate configuration
      if (ctx.validateConfiguration) {
        const configResult = await this.validateConfiguration();
        this.mergeResults(result, configResult);
      }

      // 2. Validate content source
      if (ctx.validateContent) {
        const contentResult = await this.validateContentSource(request);
        this.mergeResults(result, contentResult);
      }

      // 3. Validate Notion target
      if (ctx.validateNotion && this.notionClient) {
        const notionResult = await this.validateNotionTarget(request);
        this.mergeResults(result, notionResult);
      }

      // 4. Validate request consistency
      const consistencyResult = this.validateRequestConsistency(request);
      this.mergeResults(result, consistencyResult);

      // 5. Calculate final validation score
      result.score = this.calculateValidationScore(result);
      result.isValid = result.errors.length === 0;

      // 6. Generate recommendations
      result.recommendations = this.generateRecommendations(result);

      // 7. Check validation timeout
      const elapsed = Date.now() - startTime;
      if (elapsed > ctx.maxValidationTime) {
        result.warnings.push({
          category: 'configuration',
          message: `Validation took ${elapsed}ms, consider reducing validation scope`,
          severity: 'warning',
          code: 'VALIDATION_TIMEOUT',
          suggestion: 'Set maxValidationTime or disable some validation checks',
        });
      }

    } catch (error) {
      result.errors.push({
        category: 'configuration',
        message: `Validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        severity: 'error',
        code: 'VALIDATION_ERROR',
      });
      result.isValid = false;
      result.score = 0;
    }

    return result;
  }

  /**
   * Validate markdown content only
   */
  public async validateMarkdownContent(
    markdownFile: MarkdownFile,
    options: ContentValidationOptions = {}
  ): Promise<ValidationResult> {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
      score: 100,
      recommendations: [],
    };

    const opts = {
      requireTitle: false,
      maxFileSize: 10 * 1024 * 1024, // 10MB
      maxLineLength: 120,
      allowedLanguages: [],
      checkSpelling: false,
      validateLinks: false,
      notionCompatibility: true,
      ...options,
    };

    // 1. Basic file validation
    this.validateFileBasics(markdownFile, opts, result);

    // 2. Content structure validation
    this.validateContentStructure(markdownFile, opts, result);

    // 3. Syntax validation
    this.validateSyntax(markdownFile, opts, result);

    // 4. Notion compatibility
    if (opts.notionCompatibility) {
      this.validateNotionCompatibility(markdownFile, result);
    }

    // 5. Link validation
    if (opts.validateLinks) {
      await this.validateLinks(markdownFile, result);
    }

    result.score = this.calculateValidationScore(result);
    result.isValid = result.errors.length === 0;
    result.recommendations = this.generateContentRecommendations(result, markdownFile);

    return result;
  }

  /**
   * Validate Notion API configuration and connectivity
   */
  public async validateNotionConnection(
    options: NotionValidationOptions = {}
  ): Promise<ValidationResult> {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
      score: 100,
      recommendations: [],
    };

    const opts = {
      validatePageAccess: false,
      validateDatabaseSchema: false,
      checkPermissions: true,
      validateApiKey: true,
      testConnection: true,
      ...options,
    };

    if (!this.notionClient) {
      result.errors.push({
        category: 'configuration',
        message: 'Notion client not configured',
        severity: 'error',
        code: 'NO_NOTION_CLIENT',
        suggestion: 'Provide a valid Notion API key',
      });
      result.isValid = false;
      result.score = 0;
      return result;
    }

    try {
      // 1. API Key validation
      if (opts.validateApiKey) {
        this.validateApiKeyFormat(result);
      }

      // 2. Connection test
      if (opts.testConnection) {
        await this.testNotionConnection(result);
      }

      // 3. Permissions check
      if (opts.checkPermissions) {
        await this.validatePermissions(result);
      }

    } catch (error) {
      result.errors.push({
        category: 'notion',
        message: `Notion validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        severity: 'error',
        code: 'NOTION_VALIDATION_ERROR',
      });
      result.isValid = false;
    }

    result.score = this.calculateValidationScore(result);
    result.isValid = result.errors.length === 0;

    return result;
  }

  /**
   * Quick validation for common issues
   */
  public quickValidate(request: SyncRequest): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
      score: 100,
      recommendations: [],
    };

    // Quick checks
    if (!request.markdownPath && !request.markdownContent && !request.markdownFile) {
      result.errors.push({
        category: 'content',
        message: 'No markdown source provided',
        severity: 'error',
        code: 'NO_MARKDOWN_SOURCE',
        suggestion: 'Provide markdownPath, markdownContent, or markdownFile',
      });
    }

    if (!request.notionPageId && !request.notionDatabaseId) {
      result.errors.push({
        category: 'notion',
        message: 'No Notion target provided',
        severity: 'error',
        code: 'NO_NOTION_TARGET',
        suggestion: 'Provide notionPageId or notionDatabaseId',
      });
    }

    const apiKey = this.config.getNotionConfig().apiKey;
    if (!apiKey || apiKey.length < 10) {
      result.errors.push({
        category: 'configuration',
        field: 'notion.apiKey',
        message: 'Invalid or missing Notion API key',
        severity: 'error',
        code: 'INVALID_API_KEY',
        suggestion: 'Provide a valid Notion integration token',
      });
    }

    result.score = this.calculateValidationScore(result);
    result.isValid = result.errors.length === 0;

    return result;
  }

  private async validateConfiguration(): Promise<ValidationResult> {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
      score: 100,
      recommendations: [],
    };

    const configValidation = this.config.validate();
    
    configValidation.errors.forEach(error => {
      result.errors.push({
        category: 'configuration',
        field: error.field,
        message: error.message,
        severity: error.severity,
        code: 'CONFIG_ERROR',
        suggestion: error.suggestion,
      });
    });

    configValidation.warnings.forEach(warning => {
      result.warnings.push({
        category: 'configuration',
        field: warning.field,
        message: warning.message,
        severity: 'warning',
        code: 'CONFIG_WARNING',
        suggestion: warning.suggestion,
      });
    });

    return result;
  }

  private async validateContentSource(request: SyncRequest): Promise<ValidationResult> {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
      score: 100,
      recommendations: [],
    };

    try {
      let markdownFile: MarkdownFile | null = null;

      if (request.markdownFile) {
        markdownFile = request.markdownFile;
      } else if (request.markdownPath) {
        // In a full implementation, you'd read the file here
        // For now, we'll just validate the path format
        if (!request.markdownPath.endsWith('.md') && !request.markdownPath.endsWith('.markdown')) {
          result.warnings.push({
            category: 'content',
            message: 'File does not have a markdown extension',
            severity: 'warning',
            code: 'NON_MARKDOWN_EXTENSION',
            suggestion: 'Use .md or .markdown file extension',
          });
        }
      } else if (request.markdownContent) {
        if (request.markdownContent.trim().length === 0) {
          result.errors.push({
            category: 'content',
            message: 'Markdown content is empty',
            severity: 'error',
            code: 'EMPTY_CONTENT',
          });
        }
      }

      if (markdownFile) {
        const contentValidation = await this.validateMarkdownContent(markdownFile);
        this.mergeResults(result, contentValidation);
      }

    } catch (error) {
      result.errors.push({
        category: 'content',
        message: `Failed to validate content source: ${error instanceof Error ? error.message : 'Unknown error'}`,
        severity: 'error',
        code: 'CONTENT_VALIDATION_ERROR',
      });
    }

    return result;
  }

  private async validateNotionTarget(request: SyncRequest): Promise<ValidationResult> {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
      score: 100,
      recommendations: [],
    };

    if (!this.notionClient) {
      result.errors.push({
        category: 'notion',
        message: 'Notion client not configured',
        severity: 'error',
        code: 'NO_NOTION_CLIENT',
      });
      return result;
    }

    try {
      if (request.notionPageId) {
        const pageExists = await this.notionClient.pageExists(request.notionPageId);
        if (!pageExists) {
          result.errors.push({
            category: 'notion',
            message: `Page not found or not accessible: ${request.notionPageId}`,
            severity: 'error',
            code: 'PAGE_NOT_FOUND',
            suggestion: 'Check page ID and ensure integration has access',
          });
        }
      }

      if (request.notionDatabaseId) {
        try {
          const schemaResponse = await this.notionClient.getDatabaseSchema(request.notionDatabaseId);
          if (!schemaResponse.success) {
            result.errors.push({
              category: 'notion',
              message: `Database not found or not accessible: ${request.notionDatabaseId}`,
              severity: 'error',
              code: 'DATABASE_NOT_FOUND',
              suggestion: 'Check database ID and ensure integration has access',
            });
          }
        } catch (error) {
          result.errors.push({
            category: 'notion',
            message: 'Failed to validate database access',
            severity: 'error',
            code: 'DATABASE_ACCESS_ERROR',
          });
        }
      }

    } catch (error) {
      result.errors.push({
        category: 'notion',
        message: `Notion target validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        severity: 'error',
        code: 'NOTION_TARGET_ERROR',
      });
    }

    return result;
  }

  private validateRequestConsistency(request: SyncRequest): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
      score: 100,
      recommendations: [],
    };

    // Check for conflicting options
    if (request.options?.dryRun && request.options?.enableBackup) {
      result.warnings.push({
        category: 'configuration',
        message: 'Backup option is ignored in dry run mode',
        severity: 'warning',
        code: 'CONFLICTING_OPTIONS',
        suggestion: 'Remove enableBackup option when using dryRun',
      });
    }

    if (request.notionPageId && request.notionDatabaseId) {
      result.errors.push({
        category: 'notion',
        message: 'Cannot specify both notionPageId and notionDatabaseId',
        severity: 'error',
        code: 'MULTIPLE_TARGETS',
        suggestion: 'Choose either a specific page or a database to create a new page in',
      });
    }

    return result;
  }

  private validateFileBasics(
    markdownFile: MarkdownFile,
    options: Required<ContentValidationOptions>,
    result: ValidationResult
  ): void {
    // File size check
    if (markdownFile.metadata.fileSize > options.maxFileSize) {
      result.errors.push({
        category: 'content',
        message: `File too large: ${markdownFile.metadata.fileSize} bytes (max: ${options.maxFileSize})`,
        severity: 'error',
        code: 'FILE_TOO_LARGE',
        suggestion: 'Split large files into smaller sections',
      });
    }

    // Empty file check
    if (markdownFile.isEmpty()) {
      result.errors.push({
        category: 'content',
        message: 'File is empty',
        severity: 'error',
        code: 'EMPTY_FILE',
      });
    }

    // Title requirement
    if (options.requireTitle && !markdownFile.structure.hasTitle) {
      result.errors.push({
        category: 'content',
        message: 'File must contain a title (H1 heading)',
        severity: 'error',
        code: 'MISSING_TITLE',
        suggestion: 'Add a # heading at the beginning of the file',
      });
    }
  }

  private validateContentStructure(
    markdownFile: MarkdownFile,
    options: Required<ContentValidationOptions>,
    result: ValidationResult
  ): void {
    const lines = markdownFile.getLines();

    lines.forEach((line, index) => {
      const lineNumber = index + 1;

      // Line length check
      if (line.length > options.maxLineLength) {
        result.warnings.push({
          category: 'content',
          message: `Line ${lineNumber} exceeds recommended length (${line.length} > ${options.maxLineLength})`,
          severity: 'warning',
          code: 'LONG_LINE',
          lineNumber,
          suggestion: 'Break long lines for better readability',
        });
      }

      // Trailing whitespace
      if (line.endsWith(' ') || line.endsWith('\t')) {
        result.warnings.push({
          category: 'content',
          message: `Line ${lineNumber} has trailing whitespace`,
          severity: 'warning',
          code: 'TRAILING_WHITESPACE',
          lineNumber,
          suggestion: 'Remove trailing spaces and tabs',
        });
      }
    });

    // Check heading hierarchy
    let previousLevel = 0;
    markdownFile.structure.headings.forEach(heading => {
      if (heading.level > previousLevel + 1) {
        result.warnings.push({
          category: 'content',
          message: `Heading level ${heading.level} skips level ${previousLevel + 1}`,
          severity: 'warning',
          code: 'HEADING_HIERARCHY',
          lineNumber: heading.lineNumber,
          suggestion: 'Use sequential heading levels for better document structure',
        });
      }
      previousLevel = heading.level;
    });
  }

  private validateSyntax(
    markdownFile: MarkdownFile,
    options: Required<ContentValidationOptions>,
    result: ValidationResult
  ): void {
    const content = markdownFile.content;
    const lines = content.split('\n');

    let inCodeBlock = false;
    let codeBlockStartLine = -1;

    lines.forEach((line, index) => {
      const lineNumber = index + 1;

      // Code block tracking
      if (line.trim().startsWith('```')) {
        if (!inCodeBlock) {
          inCodeBlock = true;
          codeBlockStartLine = lineNumber;
        } else {
          inCodeBlock = false;
        }
        return;
      }

      if (!inCodeBlock) {
        // Check for malformed headers
        const invalidHeaderMatch = line.match(/^#{7,}/);
        if (invalidHeaderMatch) {
          result.errors.push({
            category: 'syntax',
            message: 'Headers can only have 1-6 hash symbols',
            severity: 'error',
            code: 'INVALID_HEADER',
            lineNumber,
            suggestion: 'Use # to ###### for headings',
          });
        }

        // Check for unmatched brackets
        const openBrackets = (line.match(/\[/g) || []).length;
        const closeBrackets = (line.match(/\]/g) || []).length;
        if (openBrackets !== closeBrackets) {
          result.warnings.push({
            category: 'syntax',
            message: 'Unmatched square brackets',
            severity: 'warning',
            code: 'UNMATCHED_BRACKETS',
            lineNumber,
            suggestion: 'Ensure all [ have matching ]',
          });
        }
      }
    });

    // Check for unclosed code blocks
    if (inCodeBlock) {
      result.errors.push({
        category: 'syntax',
        message: `Unclosed code block starting at line ${codeBlockStartLine}`,
        severity: 'error',
        code: 'UNCLOSED_CODE_BLOCK',
        lineNumber: codeBlockStartLine,
        suggestion: 'Add closing ``` to end the code block',
      });
    }
  }

  private validateNotionCompatibility(markdownFile: MarkdownFile, result: ValidationResult): void {
    const content = markdownFile.content;

    // Check for unsupported features
    const unsupportedPatterns = [
      { pattern: /\[TOC\]/gi, message: 'Table of Contents [TOC] is not supported in Notion', code: 'UNSUPPORTED_TOC' },
      { pattern: /\^[^\s]+/g, message: 'Footnote references are not fully supported in Notion', code: 'UNSUPPORTED_FOOTNOTES' },
      { pattern: /<details>/gi, message: 'HTML details/summary tags are not supported in Notion', code: 'UNSUPPORTED_HTML' },
      { pattern: /\$\$[\s\S]*?\$\$/g, message: 'LaTeX math blocks may not render correctly in Notion', code: 'LATEX_MATH' },
    ];

    unsupportedPatterns.forEach(({ pattern, message, code }) => {
      if (pattern.test(content)) {
        result.warnings.push({
          category: 'compatibility',
          message,
          severity: 'warning',
          code,
          suggestion: 'Consider alternative formatting for Notion compatibility',
        });
      }
    });

    // Check code block languages
    markdownFile.structure.codeBlocks.forEach(block => {
      if (block.content.length > 2000) {
        result.warnings.push({
          category: 'compatibility',
          message: `Code block at line ${block.lineNumber} is very long and may not display well in Notion`,
          severity: 'warning',
          code: 'LONG_CODE_BLOCK',
          lineNumber: block.lineNumber,
          suggestion: 'Consider splitting large code blocks',
        });
      }
    });
  }

  private async validateLinks(markdownFile: MarkdownFile, result: ValidationResult): Promise<void> {
    // This would check if links are accessible
    // For now, just check format
    markdownFile.structure.links.forEach(link => {
      if (!link.url.startsWith('http') && !link.url.startsWith('#') && !link.url.startsWith('/')) {
        result.warnings.push({
          category: 'content',
          message: `Relative link may not work in Notion: ${link.url}`,
          severity: 'warning',
          code: 'RELATIVE_LINK',
          lineNumber: link.lineNumber,
          suggestion: 'Use absolute URLs for external links',
        });
      }
    });
  }

  private validateApiKeyFormat(result: ValidationResult): void {
    const apiKey = this.config.getNotionConfig().apiKey;
    
    if (!apiKey.startsWith('secret_') && !apiKey.startsWith('ntn_')) {
      result.warnings.push({
        category: 'configuration',
        field: 'notion.apiKey',
        message: 'API key does not start with "secret_" or "ntn_"',
        severity: 'warning',
        code: 'INVALID_API_KEY_FORMAT',
        suggestion: 'Ensure you are using a valid Notion integration token',
      });
    }

    if (apiKey.length !== 50) {
      result.warnings.push({
        category: 'configuration',
        field: 'notion.apiKey',
        message: 'API key length is unexpected',
        severity: 'warning',
        code: 'UNEXPECTED_API_KEY_LENGTH',
        suggestion: 'Verify the API key is complete and correct',
      });
    }
  }

  private async testNotionConnection(result: ValidationResult): Promise<void> {
    if (!this.notionClient) return;

    try {
      const connectionTest = await this.notionClient.testConnection();
      if (!connectionTest.success) {
        result.errors.push({
          category: 'notion',
          message: `Failed to connect to Notion: ${connectionTest.error}`,
          severity: 'error',
          code: 'CONNECTION_FAILED',
          suggestion: 'Check API key and network connectivity',
        });
      }
    } catch (error) {
      result.errors.push({
        category: 'notion',
        message: 'Connection test failed',
        severity: 'error',
        code: 'CONNECTION_TEST_ERROR',
      });
    }
  }

  private async validatePermissions(result: ValidationResult): Promise<void> {
    // This would check if the integration has necessary permissions
    // For now, just a placeholder
    result.recommendations.push('Ensure Notion integration has read and write permissions');
  }

  private mergeResults(target: ValidationResult, source: ValidationResult): void {
    target.errors.push(...source.errors);
    target.warnings.push(...source.warnings);
    target.recommendations.push(...source.recommendations);
  }

  private calculateValidationScore(result: ValidationResult): number {
    const errorPenalty = result.errors.length * 20;
    const warningPenalty = result.warnings.length * 5;
    return Math.max(0, 100 - errorPenalty - warningPenalty);
  }

  private generateRecommendations(result: ValidationResult): string[] {
    const recommendations: string[] = [];

    if (result.errors.length > 0) {
      recommendations.push('Fix all validation errors before proceeding with sync');
    }

    if (result.warnings.length > 5) {
      recommendations.push('Consider addressing warnings to improve sync quality');
    }

    if (result.score < 80) {
      recommendations.push('Validation score is below 80%, review content and configuration');
    }

    return recommendations;
  }

  private generateContentRecommendations(result: ValidationResult, markdownFile: MarkdownFile): string[] {
    const recommendations: string[] = [];

    if (!markdownFile.structure.hasTitle) {
      recommendations.push('Add a title (H1 heading) for better organization');
    }

    if (markdownFile.structure.headings.length === 0) {
      recommendations.push('Consider adding headings to structure your content');
    }

    if (markdownFile.metadata.wordCount > 5000) {
      recommendations.push('Large document - consider splitting into multiple pages');
    }

    return recommendations;
  }

  /**
   * Create a validator with default configuration
   */
  public static create(apiKey: string): Validator {
    const config = APIConfig.fromEnvironment();
    config.setNotionApiKey(apiKey);
    return new Validator(config);
  }

  /**
   * Create a validator for testing
   */
  public static createForTesting(): Validator {
    const config = APIConfig.createTestConfig();
    return new Validator(config);
  }
}

export default Validator;