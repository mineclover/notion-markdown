/**
 * Error Handler and User Feedback System
 * 
 * Provides consistent error handling, user-friendly messages, and feedback mechanisms
 */

export interface ErrorContext {
  operation: string;
  filePath?: string;
  pageId?: string;
  apiKey?: string; // Will be masked in logs
  timestamp: Date;
  userAgent?: string;
  version?: string;
}

export interface UserFeedback {
  level: 'error' | 'warning' | 'info' | 'success';
  title: string;
  message: string;
  details?: string;
  code?: string;
  suggestion?: string;
  helpUrl?: string;
  context?: ErrorContext;
}

export interface ErrorRecoveryOptions {
  retry?: boolean;
  fallback?: () => Promise<any>;
  maxRetries?: number;
  retryDelay?: number;
  skipValidation?: boolean;
}

export class NotionMarkdownError extends Error {
  public readonly code: string;
  public readonly level: 'error' | 'warning';
  public readonly context: ErrorContext;
  public readonly suggestion?: string;
  public readonly helpUrl?: string;
  public readonly originalError?: Error;

  constructor(
    message: string,
    code: string,
    context: ErrorContext,
    options: {
      level?: 'error' | 'warning';
      suggestion?: string;
      helpUrl?: string;
      originalError?: Error;
    } = {}
  ) {
    super(message);
    this.name = 'NotionMarkdownError';
    this.code = code;
    this.level = options.level || 'error';
    this.context = context;
    this.suggestion = options.suggestion;
    this.helpUrl = options.helpUrl;
    this.originalError = options.originalError;
  }
}

export class ErrorHandler {
  private static readonly ERROR_CODES = {
    // File System Errors
    FILE_NOT_FOUND: 'FILE_NOT_FOUND',
    FILE_NOT_READABLE: 'FILE_NOT_READABLE',
    FILE_TOO_LARGE: 'FILE_TOO_LARGE',
    INVALID_FILE_FORMAT: 'INVALID_FILE_FORMAT',
    
    // Configuration Errors
    MISSING_API_KEY: 'MISSING_API_KEY',
    INVALID_API_KEY: 'INVALID_API_KEY',
    INVALID_CONFIG: 'INVALID_CONFIG',
    MISSING_PAGE_ID: 'MISSING_PAGE_ID',
    INVALID_PAGE_ID: 'INVALID_PAGE_ID',
    
    // Content Errors
    EMPTY_CONTENT: 'EMPTY_CONTENT',
    INVALID_MARKDOWN: 'INVALID_MARKDOWN',
    CONTENT_TOO_LARGE: 'CONTENT_TOO_LARGE',
    UNSUPPORTED_CONTENT: 'UNSUPPORTED_CONTENT',
    
    // API Errors
    NOTION_API_ERROR: 'NOTION_API_ERROR',
    RATE_LIMITED: 'RATE_LIMITED',
    UNAUTHORIZED: 'UNAUTHORIZED',
    FORBIDDEN: 'FORBIDDEN',
    NOT_FOUND: 'NOT_FOUND',
    SERVER_ERROR: 'SERVER_ERROR',
    NETWORK_ERROR: 'NETWORK_ERROR',
    
    // Conversion Errors
    CONVERSION_FAILED: 'CONVERSION_FAILED',
    UNSUPPORTED_BLOCK_TYPE: 'UNSUPPORTED_BLOCK_TYPE',
    FORMATTING_ERROR: 'FORMATTING_ERROR',
    
    // Validation Errors
    VALIDATION_FAILED: 'VALIDATION_FAILED',
    SCHEMA_MISMATCH: 'SCHEMA_MISMATCH',
    
    // System Errors
    TIMEOUT: 'TIMEOUT',
    OUT_OF_MEMORY: 'OUT_OF_MEMORY',
    UNKNOWN_ERROR: 'UNKNOWN_ERROR',
  };

  private static readonly HELP_URLS = {
    [ErrorHandler.ERROR_CODES.MISSING_API_KEY]: 'https://developers.notion.com/docs/getting-started#step-1-create-an-integration',
    [ErrorHandler.ERROR_CODES.INVALID_API_KEY]: 'https://developers.notion.com/docs/getting-started#step-2-share-a-database-with-your-integration',
    [ErrorHandler.ERROR_CODES.RATE_LIMITED]: 'https://developers.notion.com/reference/request-limits',
    [ErrorHandler.ERROR_CODES.UNAUTHORIZED]: 'https://developers.notion.com/docs/authorization',
    [ErrorHandler.ERROR_CODES.FORBIDDEN]: 'https://developers.notion.com/docs/authorization#page-permissions',
  };

  /**
   * Handle and format errors with user-friendly feedback
   */
  public static handleError(
    error: any,
    context: ErrorContext,
    options: ErrorRecoveryOptions = {}
  ): UserFeedback {
    let feedback: UserFeedback;

    if (error instanceof NotionMarkdownError) {
      feedback = this.formatNotionMarkdownError(error);
    } else if (this.isNotionApiError(error)) {
      feedback = this.formatNotionApiError(error, context);
    } else if (this.isFileSystemError(error)) {
      feedback = this.formatFileSystemError(error, context);
    } else if (this.isNetworkError(error)) {
      feedback = this.formatNetworkError(error, context);
    } else {
      feedback = this.formatGenericError(error, context);
    }

    // Add recovery options
    if (options.retry && feedback.level === 'error') {
      feedback.suggestion = `${feedback.suggestion || 'Please try again.'} You can retry this operation ${options.maxRetries || 3} more times.`;
    }

    // Add context information
    feedback.context = context;

    return feedback;
  }

  /**
   * Create user-friendly error from known error conditions
   */
  public static createError(
    code: string,
    message: string,
    context: ErrorContext,
    options: {
      level?: 'error' | 'warning';
      suggestion?: string;
      originalError?: Error;
    } = {}
  ): NotionMarkdownError {
    const suggestion = options.suggestion || this.getDefaultSuggestion(code);
    const helpUrl = this.HELP_URLS[code];

    return new NotionMarkdownError(message, code, context, {
      level: options.level,
      suggestion,
      helpUrl,
      originalError: options.originalError,
    });
  }

  /**
   * Validate user input and provide helpful feedback
   */
  public static validateInput(input: {
    markdownPath?: string;
    markdownContent?: string;
    notionPageId?: string;
    notionApiKey?: string;
  }, context: ErrorContext): UserFeedback[] {
    const feedback: UserFeedback[] = [];

    // Validate markdown source
    if (!input.markdownPath && !input.markdownContent) {
      feedback.push({
        level: 'error',
        title: 'No Markdown Source',
        message: 'You must provide either a markdown file path or markdown content.',
        code: this.ERROR_CODES.EMPTY_CONTENT,
        suggestion: 'Use --file to specify a markdown file or --content to provide content directly.',
        context,
      });
    }

    // Validate API key format
    if (input.notionApiKey) {
      if (!input.notionApiKey.startsWith('secret_') && !input.notionApiKey.startsWith('ntn_')) {
        feedback.push({
          level: 'warning',
          title: 'Unusual API Key Format',
          message: 'Your API key doesn\'t start with "secret_" or "ntn_". Make sure you\'re using a Notion integration token.',
          code: this.ERROR_CODES.INVALID_API_KEY,
          suggestion: 'Double-check your API key from the Notion integrations page.',
          helpUrl: this.HELP_URLS[this.ERROR_CODES.INVALID_API_KEY],
          context,
        });
      }

      if (input.notionApiKey.length < 40) {
        feedback.push({
          level: 'warning',
          title: 'Short API Key',
          message: 'Your API key seems shorter than expected.',
          code: this.ERROR_CODES.INVALID_API_KEY,
          suggestion: 'Verify that you copied the complete API key.',
          context,
        });
      }
    }

    // Validate page ID format
    if (input.notionPageId) {
      const pageIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const shortPageIdPattern = /^[0-9a-f]{32}$/i;
      
      if (!pageIdPattern.test(input.notionPageId) && !shortPageIdPattern.test(input.notionPageId)) {
        feedback.push({
          level: 'error',
          title: 'Invalid Page ID Format',
          message: 'The Notion page ID format is incorrect.',
          code: this.ERROR_CODES.INVALID_PAGE_ID,
          suggestion: 'Page IDs should be in format: 12345678-1234-1234-1234-123456789abc',
          details: `Received: ${input.notionPageId.substring(0, 20)}...`,
          context,
        });
      }
    }

    return feedback;
  }

  /**
   * Format progress updates with user feedback
   */
  public static formatProgressUpdate(
    stage: string,
    progress: number,
    message: string,
    details?: any
  ): UserFeedback {
    const progressEmoji = this.getProgressEmoji(progress);
    
    return {
      level: 'info',
      title: `${progressEmoji} ${stage}`,
      message: `${message} (${progress}%)`,
      details: details ? JSON.stringify(details, null, 2) : undefined,
      context: {
        operation: 'progress_update',
        timestamp: new Date(),
      },
    };
  }

  /**
   * Create success feedback
   */
  public static createSuccessFeedback(
    title: string,
    message: string,
    details?: any
  ): UserFeedback {
    return {
      level: 'success',
      title: `✅ ${title}`,
      message,
      details: details ? JSON.stringify(details, null, 2) : undefined,
      context: {
        operation: 'success',
        timestamp: new Date(),
      },
    };
  }

  /**
   * Format feedback for console output
   */
  public static formatForConsole(feedback: UserFeedback): string {
    const emoji = this.getLevelEmoji(feedback.level);
    let output = `${emoji} ${feedback.title}\n`;
    
    if (feedback.message) {
      output += `   ${feedback.message}\n`;
    }
    
    if (feedback.suggestion) {
      output += `   💡 Suggestion: ${feedback.suggestion}\n`;
    }
    
    if (feedback.helpUrl) {
      output += `   📚 Help: ${feedback.helpUrl}\n`;
    }
    
    if (feedback.details && feedback.level === 'error') {
      output += `   🔍 Details: ${feedback.details}\n`;
    }
    
    return output;
  }

  /**
   * Mask sensitive information in error messages
   */
  public static maskSensitiveData(data: any): any {
    if (typeof data === 'string') {
      // Mask API keys
      return data
        .replace(/secret_[a-zA-Z0-9]{43}/g, 'secret_***masked***')
        .replace(/ntn_[a-zA-Z0-9]+/g, 'ntn_***masked***');
    }
    
    if (typeof data === 'object' && data !== null) {
      const masked = { ...data };
      
      // Mask known sensitive fields
      if (masked.apiKey) {
        masked.apiKey = this.maskApiKey(masked.apiKey);
      }
      
      if (masked.notionApiKey) {
        masked.notionApiKey = this.maskApiKey(masked.notionApiKey);
      }
      
      if (masked.authorization) {
        masked.authorization = '***masked***';
      }
      
      return masked;
    }
    
    return data;
  }

  private static formatNotionMarkdownError(error: NotionMarkdownError): UserFeedback {
    return {
      level: error.level,
      title: error.message,
      message: error.message,
      code: error.code,
      suggestion: error.suggestion,
      helpUrl: error.helpUrl,
      details: error.originalError?.stack,
      context: error.context,
    };
  }

  private static formatNotionApiError(error: any, context: ErrorContext): UserFeedback {
    const code = error.code || 'unknown';
    const message = error.message || 'Unknown API error';
    
    switch (code) {
      case 'unauthorized':
        return {
          level: 'error',
          title: 'Authentication Failed',
          message: 'Your Notion API key is invalid or has expired.',
          code: this.ERROR_CODES.UNAUTHORIZED,
          suggestion: 'Check your API key and ensure the integration has proper permissions.',
          helpUrl: this.HELP_URLS[this.ERROR_CODES.UNAUTHORIZED],
          context,
        };
        
      case 'forbidden':
        return {
          level: 'error',
          title: 'Access Denied',
          message: 'You don\'t have permission to access this Notion page or database.',
          code: this.ERROR_CODES.FORBIDDEN,
          suggestion: 'Make sure your integration is added to the page and has the necessary permissions.',
          helpUrl: this.HELP_URLS[this.ERROR_CODES.FORBIDDEN],
          context,
        };
        
      case 'object_not_found':
      case 'not_found':
        return {
          level: 'error',
          title: 'Page Not Found',
          message: 'The specified Notion page or database could not be found.',
          code: this.ERROR_CODES.NOT_FOUND,
          suggestion: 'Verify the page ID and ensure the page exists and is accessible.',
          context,
        };
        
      case 'rate_limited':
        return {
          level: 'warning',
          title: 'Rate Limited',
          message: 'Too many requests to the Notion API. Please wait before retrying.',
          code: this.ERROR_CODES.RATE_LIMITED,
          suggestion: 'Wait a few seconds and try again. Consider reducing request frequency.',
          helpUrl: this.HELP_URLS[this.ERROR_CODES.RATE_LIMITED],
          context,
        };
        
      default:
        return {
          level: 'error',
          title: 'Notion API Error',
          message,
          code: this.ERROR_CODES.NOTION_API_ERROR,
          suggestion: 'Check the Notion API status and try again.',
          details: `API Error Code: ${code}`,
          context,
        };
    }
  }

  private static formatFileSystemError(error: any, context: ErrorContext): UserFeedback {
    const code = error.code || 'unknown';
    
    switch (code) {
      case 'ENOENT':
        return {
          level: 'error',
          title: 'File Not Found',
          message: `The file "${context.filePath}" could not be found.`,
          code: this.ERROR_CODES.FILE_NOT_FOUND,
          suggestion: 'Check the file path and ensure the file exists.',
          context,
        };
        
      case 'EACCES':
        return {
          level: 'error',
          title: 'Permission Denied',
          message: `Cannot read the file "${context.filePath}". Permission denied.`,
          code: this.ERROR_CODES.FILE_NOT_READABLE,
          suggestion: 'Check file permissions and ensure you have read access.',
          context,
        };
        
      case 'EMFILE':
      case 'ENFILE':
        return {
          level: 'error',
          title: 'Too Many Open Files',
          message: 'System limit for open files reached.',
          code: this.ERROR_CODES.UNKNOWN_ERROR,
          suggestion: 'Close other applications or increase system limits.',
          context,
        };
        
      default:
        return {
          level: 'error',
          title: 'File System Error',
          message: error.message || 'Unknown file system error',
          code: this.ERROR_CODES.UNKNOWN_ERROR,
          details: `System Error Code: ${code}`,
          context,
        };
    }
  }

  private static formatNetworkError(error: any, context: ErrorContext): UserFeedback {
    const code = error.code || 'unknown';
    
    switch (code) {
      case 'ECONNREFUSED':
      case 'ENOTFOUND':
        return {
          level: 'error',
          title: 'Network Connection Failed',
          message: 'Could not connect to the Notion API. Check your internet connection.',
          code: this.ERROR_CODES.NETWORK_ERROR,
          suggestion: 'Verify your internet connection and try again.',
          context,
        };
        
      case 'ETIMEDOUT':
        return {
          level: 'warning',
          title: 'Request Timeout',
          message: 'The request to Notion API timed out.',
          code: this.ERROR_CODES.TIMEOUT,
          suggestion: 'Check your internet connection and try again. The request may have been too large.',
          context,
        };
        
      default:
        return {
          level: 'error',
          title: 'Network Error',
          message: error.message || 'Unknown network error',
          code: this.ERROR_CODES.NETWORK_ERROR,
          details: `Network Error Code: ${code}`,
          context,
        };
    }
  }

  private static formatGenericError(error: any, context: ErrorContext): UserFeedback {
    return {
      level: 'error',
      title: 'Unexpected Error',
      message: error.message || 'An unexpected error occurred',
      code: this.ERROR_CODES.UNKNOWN_ERROR,
      suggestion: 'Please try again. If the problem persists, report this issue.',
      details: error.stack,
      context,
    };
  }

  private static getDefaultSuggestion(code: string): string {
    const suggestions: Record<string, string> = {
      [this.ERROR_CODES.MISSING_API_KEY]: 'Set your Notion API key using the NOTION_API_KEY environment variable or --api-key flag.',
      [this.ERROR_CODES.INVALID_API_KEY]: 'Check your API key format and permissions.',
      [this.ERROR_CODES.FILE_NOT_FOUND]: 'Verify the file path and ensure the file exists.',
      [this.ERROR_CODES.EMPTY_CONTENT]: 'Provide markdown content or specify a valid file.',
      [this.ERROR_CODES.RATE_LIMITED]: 'Wait a moment before retrying the request.',
      [this.ERROR_CODES.UNAUTHORIZED]: 'Check your API key and integration permissions.',
    };
    
    return suggestions[code] || 'Please check your input and try again.';
  }

  private static isNotionApiError(error: any): boolean {
    return error && (error.code === 'unauthorized' || error.code === 'forbidden' || 
                    error.code === 'object_not_found' || error.code === 'rate_limited' ||
                    error.name === 'NotionClientError');
  }

  private static isFileSystemError(error: any): boolean {
    const fsCodes = ['ENOENT', 'EACCES', 'EISDIR', 'EMFILE', 'ENFILE'];
    return error && error.code && fsCodes.includes(error.code);
  }

  private static isNetworkError(error: any): boolean {
    const networkCodes = ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'EHOSTUNREACH'];
    return error && error.code && networkCodes.includes(error.code);
  }

  private static getLevelEmoji(level: string): string {
    const emojis = {
      error: '❌',
      warning: '⚠️',
      info: 'ℹ️',
      success: '✅',
    };
    return emojis[level as keyof typeof emojis] || 'ℹ️';
  }

  private static getProgressEmoji(progress: number): string {
    if (progress < 25) return '🔄';
    if (progress < 50) return '⏳';
    if (progress < 75) return '🚧';
    if (progress < 100) return '🔧';
    return '✅';
  }

  private static maskApiKey(apiKey: string): string {
    if (apiKey.length < 10) return '***masked***';
    return `${apiKey.substring(0, 7)}***${apiKey.substring(apiKey.length - 4)}`;
  }
}

export default ErrorHandler;