/**
 * Structured Logger for Notion Markdown
 * 
 * Provides structured, configurable logging with different output formats
 * and integration with the error handling system.
 */

export type LogLevel = 'error' | 'warn' | 'info' | 'debug';
export type LogFormat = 'simple' | 'json' | 'structured' | 'compact';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: Record<string, any>;
  error?: {
    name: string;
    message: string;
    stack?: string;
    code?: string;
  };
  performance?: {
    duration?: number;
    memory?: number;
    operation?: string;
  };
  metadata?: {
    sessionId?: string;
    userId?: string;
    requestId?: string;
    version?: string;
  };
}

export interface LoggerConfig {
  level: LogLevel;
  format: LogFormat;
  outputStream?: NodeJS.WritableStream;
  enableColors?: boolean;
  includeTimestamp?: boolean;
  includeStack?: boolean;
  maxLogSize?: number;
  sessionId?: string;
}

export class Logger {
  private static instance: Logger | null = null;
  private config: Required<LoggerConfig>;
  private sessionId: string;
  private logBuffer: LogEntry[] = [];
  private readonly maxBufferSize = 1000;

  private readonly LOG_LEVELS: Record<LogLevel, number> = {
    error: 0,
    warn: 1,
    info: 2,
    debug: 3
  };

  private readonly COLORS = {
    error: '\x1b[31m', // Red
    warn: '\x1b[33m',  // Yellow
    info: '\x1b[36m',  // Cyan
    debug: '\x1b[90m', // Gray
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    dim: '\x1b[2m'
  };

  private constructor(config: LoggerConfig) {
    this.config = {
      level: config.level || 'info',
      format: config.format || 'simple',
      outputStream: config.outputStream || process.stdout,
      enableColors: config.enableColors ?? true,
      includeTimestamp: config.includeTimestamp ?? true,
      includeStack: config.includeStack ?? false,
      maxLogSize: config.maxLogSize ?? 10000,
      sessionId: config.sessionId || this.generateSessionId()
    };
    this.sessionId = this.config.sessionId;
  }

  /**
   * Get or create logger instance
   */
  public static getInstance(config?: LoggerConfig): Logger {
    if (!Logger.instance || config) {
      Logger.instance = new Logger(config || { level: 'info', format: 'simple' });
    }
    return Logger.instance;
  }

  /**
   * Configure the logger
   */
  public static configure(config: LoggerConfig): Logger {
    Logger.instance = new Logger(config);
    return Logger.instance;
  }

  /**
   * Log error message
   */
  public error(message: string, context?: Record<string, any>, error?: Error): void {
    this.log('error', message, context, error);
  }

  /**
   * Log warning message
   */
  public warn(message: string, context?: Record<string, any>): void {
    this.log('warn', message, context);
  }

  /**
   * Log info message
   */
  public info(message: string, context?: Record<string, any>): void {
    this.log('info', message, context);
  }

  /**
   * Log debug message
   */
  public debug(message: string, context?: Record<string, any>): void {
    this.log('debug', message, context);
  }

  /**
   * Log with performance metrics
   */
  public performance(
    message: string,
    operation: string,
    duration: number,
    context?: Record<string, any>
  ): void {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: 'info',
      message,
      context,
      performance: {
        operation,
        duration,
        memory: process.memoryUsage().heapUsed
      },
      metadata: {
        sessionId: this.sessionId,
        version: process.env.npm_package_version || '1.0.0'
      }
    };

    this.writeLog(entry);
  }

  /**
   * Create child logger with additional context
   */
  public child(context: Record<string, any>): ChildLogger {
    return new ChildLogger(this, context);
  }

  /**
   * Core logging method
   */
  private log(level: LogLevel, message: string, context?: Record<string, any>, error?: Error): void {
    if (!this.shouldLog(level)) {
      return;
    }

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message: this.sanitizeMessage(message),
      context: context ? this.sanitizeContext(context) : undefined,
      error: error ? this.serializeError(error) : undefined,
      metadata: {
        sessionId: this.sessionId,
        version: process.env.npm_package_version || '1.0.0'
      }
    };

    this.writeLog(entry);
  }

  /**
   * Check if log level should be output
   */
  private shouldLog(level: LogLevel): boolean {
    return this.LOG_LEVELS[level] <= this.LOG_LEVELS[this.config.level];
  }

  /**
   * Write log entry to output
   */
  private writeLog(entry: LogEntry): void {
    // Add to buffer for analysis
    this.logBuffer.push(entry);
    if (this.logBuffer.length > this.maxBufferSize) {
      this.logBuffer.shift();
    }

    // Format and output
    const formattedLog = this.formatLog(entry);
    if (formattedLog.length <= this.config.maxLogSize) {
      this.config.outputStream.write(formattedLog + '\n');
    } else {
      // Truncate large logs
      const truncated = formattedLog.substring(0, this.config.maxLogSize - 100) + 
                       '... (truncated)';
      this.config.outputStream.write(truncated + '\n');
    }
  }

  /**
   * Format log entry based on configuration
   */
  private formatLog(entry: LogEntry): string {
    switch (this.config.format) {
      case 'json':
        return JSON.stringify(entry);
      
      case 'structured':
        return this.formatStructured(entry);
      
      case 'compact':
        return this.formatCompact(entry);
      
      default:
        return this.formatSimple(entry);
    }
  }

  /**
   * Simple format: [timestamp] level: message
   */
  private formatSimple(entry: LogEntry): string {
    const parts: string[] = [];

    // Timestamp
    if (this.config.includeTimestamp) {
      const time = process.env.NODE_ENV === 'test'
        ? new Date(entry.timestamp).toISOString().substring(11, 19)
        : new Date(entry.timestamp).toLocaleTimeString();
      parts.push(`[${time}]`);
    }

    // Level with color
    const levelStr = entry.level.toUpperCase().padEnd(5);
    if (this.config.enableColors) {
      const color = this.COLORS[entry.level];
      parts.push(`${color}${levelStr}${this.COLORS.reset}`);
    } else {
      parts.push(levelStr);
    }

    // Message
    parts.push(entry.message);

    // Context
    if (entry.context && Object.keys(entry.context).length > 0) {
      const contextStr = Object.entries(entry.context)
        .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
        .join(' ');
      parts.push(`{${contextStr}}`);
    }

    // Performance
    if (entry.performance) {
      const perfStr = `[${entry.performance.operation}: ${entry.performance.duration}ms]`;
      if (this.config.enableColors) {
        parts.push(`${this.COLORS.dim}${perfStr}${this.COLORS.reset}`);
      } else {
        parts.push(perfStr);
      }
    }

    // Error
    if (entry.error) {
      parts.push(`\nError: ${entry.error.name}: ${entry.error.message}`);
      if (this.config.includeStack && entry.error.stack) {
        parts.push(`\nStack: ${entry.error.stack}`);
      }
    }

    return parts.join(' ');
  }

  /**
   * Structured format: multi-line with clear sections
   */
  private formatStructured(entry: LogEntry): string {
    const lines: string[] = [];
    const indent = '  ';

    // Header
    const time = this.config.includeTimestamp ?
      `[${process.env.NODE_ENV === 'test'
        ? new Date(entry.timestamp).toISOString().substring(11, 19)
        : new Date(entry.timestamp).toLocaleTimeString()}] ` : '';
    const level = this.config.enableColors ?
      `${this.COLORS[entry.level]}${entry.level.toUpperCase()}${this.COLORS.reset}` :
      entry.level.toUpperCase();
    
    lines.push(`${time}${level}: ${entry.message}`);

    // Context
    if (entry.context && Object.keys(entry.context).length > 0) {
      lines.push(`${indent}Context:`);
      for (const [key, value] of Object.entries(entry.context)) {
        lines.push(`${indent}  ${key}: ${JSON.stringify(value)}`);
      }
    }

    // Performance
    if (entry.performance) {
      lines.push(`${indent}Performance:`);
      lines.push(`${indent}  Operation: ${entry.performance.operation}`);
      lines.push(`${indent}  Duration: ${entry.performance.duration}ms`);
      if (entry.performance.memory) {
        const memMB = (entry.performance.memory / 1024 / 1024).toFixed(2);
        lines.push(`${indent}  Memory: ${memMB}MB`);
      }
    }

    // Error
    if (entry.error) {
      lines.push(`${indent}Error:`);
      lines.push(`${indent}  Name: ${entry.error.name}`);
      lines.push(`${indent}  Message: ${entry.error.message}`);
      if (entry.error.code) {
        lines.push(`${indent}  Code: ${entry.error.code}`);
      }
      if (this.config.includeStack && entry.error.stack) {
        lines.push(`${indent}  Stack:`);
        const stackLines = entry.error.stack.split('\n');
        for (const stackLine of stackLines) {
          lines.push(`${indent}    ${stackLine}`);
        }
      }
    }

    // Metadata
    if (entry.metadata) {
      lines.push(`${indent}Session: ${entry.metadata.sessionId?.slice(-8) || 'unknown'}`);
    }

    return lines.join('\n');
  }

  /**
   * Compact format: single line with minimal info
   */
  private formatCompact(entry: LogEntry): string {
    const time = process.env.NODE_ENV === 'test'
      ? new Date(entry.timestamp).toISOString().substring(11, 19)
      : new Date(entry.timestamp).toLocaleTimeString();
    const level = entry.level.charAt(0).toUpperCase();
    const session = entry.metadata?.sessionId?.slice(-4) || '????';
    
    let result = `${time} ${level} [${session}] ${entry.message}`;

    // Add context keys only
    if (entry.context && Object.keys(entry.context).length > 0) {
      const keys = Object.keys(entry.context).join(',');
      result += ` {${keys}}`;
    }

    // Add performance
    if (entry.performance) {
      result += ` (${entry.performance.duration}ms)`;
    }

    // Add error code
    if (entry.error?.code) {
      result += ` [${entry.error.code}]`;
    }

    return result;
  }

  /**
   * Serialize error for logging
   */
  private serializeError(error: Error): LogEntry['error'] {
    return {
      name: error.name,
      message: error.message,
      stack: this.config.includeStack ? error.stack : undefined,
      code: (error as any).code
    };
  }

  /**
   * Sanitize message to prevent log injection
   */
  private sanitizeMessage(message: string): string {
    return message
      .replace(/\n/g, '\\n')
      .replace(/\r/g, '\\r')
      .replace(/\t/g, '\\t')
      .substring(0, 1000);
  }

  /**
   * Sanitize context object
   */
  private sanitizeContext(context: Record<string, any>): Record<string, any> {
    const sanitized: Record<string, any> = {};

    for (const [key, value] of Object.entries(context)) {
      // Skip sensitive keys
      if (this.isSensitiveKey(key)) {
        sanitized[key] = '***';
        continue;
      }

      // Truncate large values
      if (typeof value === 'string' && value.length > 500) {
        sanitized[key] = value.substring(0, 500) + '...';
      } else if (typeof value === 'object' && value !== null) {
        // Limit object depth
        sanitized[key] = this.truncateObject(value, 2);
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  /**
   * Check if key contains sensitive information
   */
  private isSensitiveKey(key: string): boolean {
    const sensitivePatterns = [
      /api[_-]?key/i,
      /secret/i,
      /token/i,
      /password/i,
      /auth/i,
      /credential/i
    ];

    return sensitivePatterns.some(pattern => pattern.test(key));
  }

  /**
   * Truncate object to prevent excessive logging
   */
  private truncateObject(obj: any, maxDepth: number): any {
    if (maxDepth <= 0 || typeof obj !== 'object' || obj === null) {
      return obj;
    }

    if (Array.isArray(obj)) {
      return obj.slice(0, 10).map(item => this.truncateObject(item, maxDepth - 1));
    }

    const truncated: Record<string, any> = {};
    const keys = Object.keys(obj).slice(0, 20); // Limit keys

    for (const key of keys) {
      truncated[key] = this.truncateObject(obj[key], maxDepth - 1);
    }

    return truncated;
  }

  /**
   * Generate unique session ID
   */
  private generateSessionId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * Get recent log entries for debugging
   */
  public getRecentLogs(count = 50): LogEntry[] {
    return this.logBuffer.slice(-count);
  }

  /**
   * Clear log buffer
   */
  public clearBuffer(): void {
    this.logBuffer = [];
  }

  /**
   * Get logger statistics
   */
  public getStats(): { totalLogs: number; byLevel: Record<LogLevel, number>; sessionId: string } {
    const byLevel = { error: 0, warn: 0, info: 0, debug: 0 };
    
    for (const entry of this.logBuffer) {
      byLevel[entry.level]++;
    }

    return {
      totalLogs: this.logBuffer.length,
      byLevel,
      sessionId: this.sessionId
    };
  }
}

/**
 * Child logger with automatic context injection
 */
export class ChildLogger {
  constructor(
    private parent: Logger,
    private context: Record<string, any>
  ) {}

  public error(message: string, additionalContext?: Record<string, any>, error?: Error): void {
    this.parent.error(message, { ...this.context, ...additionalContext }, error);
  }

  public warn(message: string, additionalContext?: Record<string, any>): void {
    this.parent.warn(message, { ...this.context, ...additionalContext });
  }

  public info(message: string, additionalContext?: Record<string, any>): void {
    this.parent.info(message, { ...this.context, ...additionalContext });
  }

  public debug(message: string, additionalContext?: Record<string, any>): void {
    this.parent.debug(message, { ...this.context, ...additionalContext });
  }

  public performance(
    message: string,
    operation: string,
    duration: number,
    additionalContext?: Record<string, any>
  ): void {
    this.parent.performance(message, operation, duration, { ...this.context, ...additionalContext });
  }

  public child(additionalContext: Record<string, any>): ChildLogger {
    return new ChildLogger(this.parent, { ...this.context, ...additionalContext });
  }
}

/**
 * Performance measurement utility
 */
export class PerformanceLogger {
  private startTime: number;
  private logger: Logger;
  private operation: string;
  private context?: Record<string, any>;

  constructor(logger: Logger, operation: string, context?: Record<string, any>) {
    this.startTime = Date.now();
    this.logger = logger;
    this.operation = operation;
    this.context = context;
  }

  public end(message?: string): number {
    const duration = Date.now() - this.startTime;
    const logMessage = message || `${this.operation} completed`;
    
    this.logger.performance(logMessage, this.operation, duration, this.context);
    return duration;
  }
}

// Convenience function to create performance logger
export function measurePerformance(
  operation: string,
  context?: Record<string, any>,
  logger?: Logger
): PerformanceLogger {
  const loggerInstance = logger || Logger.getInstance();
  return new PerformanceLogger(loggerInstance, operation, context);
}