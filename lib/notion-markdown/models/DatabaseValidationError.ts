/**
 * DatabaseValidationError Model
 *
 * Specialized error handling for database upload validation
 */

export type ValidationErrorType =
  | 'schema_error'
  | 'property_error'
  | 'value_error'
  | 'frontmatter_error'
  | 'api_error'
  | 'file_error'
  | 'network_error'
  | 'permission_error';

export type ValidationSeverity = 'error' | 'warning' | 'info';

export interface ValidationContext {
  filename?: string;
  propertyName?: string;
  lineNumber?: number;
  columnNumber?: number;
  databaseId?: string;
  databaseName?: string;
  operation?: string;
  additionalInfo?: Record<string, any>;
}

export interface ValidationErrorSuggestion {
  title: string;
  description: string;
  action?: 'fix_value' | 'remove_property' | 'add_property' | 'check_schema' | 'retry' | 'contact_support';
  example?: string;
  autoFixable?: boolean;
}

export class DatabaseValidationError extends Error {
  public readonly type: ValidationErrorType;
  public readonly severity: ValidationSeverity;
  public readonly context: ValidationContext;
  public readonly suggestions: ValidationErrorSuggestion[];
  public readonly code: string;
  public readonly timestamp: Date;
  public readonly originalError?: Error;

  constructor(
    message: string,
    type: ValidationErrorType,
    severity: ValidationSeverity = 'error',
    context: ValidationContext = {},
    suggestions: ValidationErrorSuggestion[] = [],
    originalError?: Error
  ) {
    super(message);

    this.name = 'DatabaseValidationError';
    this.type = type;
    this.severity = severity;
    this.context = context;
    this.suggestions = suggestions;
    this.timestamp = new Date();
    this.code = this.generateErrorCode();
    this.originalError = originalError;

    // Maintain proper stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, DatabaseValidationError);
    }
  }

  /**
   * Generate a unique error code
   */
  private generateErrorCode(): string {
    const typePrefix = this.type.toUpperCase().substring(0, 3);
    const severityPrefix = this.severity.toUpperCase().substring(0, 1);
    const timestamp = this.timestamp.getTime().toString(36).substring(-4);

    return `DBV_${typePrefix}_${severityPrefix}_${timestamp}`;
  }

  /**
   * Get formatted error message with context
   */
  public getFormattedMessage(): string {
    let message = this.message;

    if (this.context.filename) {
      message = `[${this.context.filename}] ${message}`;
    }

    if (this.context.propertyName) {
      message = `Property '${this.context.propertyName}': ${message}`;
    }

    if (this.context.lineNumber) {
      const location = this.context.columnNumber
        ? `${this.context.lineNumber}:${this.context.columnNumber}`
        : `${this.context.lineNumber}`;
      message = `Line ${location}: ${message}`;
    }

    return message;
  }

  /**
   * Get contextual information as string
   */
  public getContextString(): string {
    const parts: string[] = [];

    if (this.context.databaseName) {
      parts.push(`Database: ${this.context.databaseName}`);
    }

    if (this.context.operation) {
      parts.push(`Operation: ${this.context.operation}`);
    }

    if (this.context.filename) {
      parts.push(`File: ${this.context.filename}`);
    }

    return parts.join(' | ');
  }

  /**
   * Get suggestions as formatted strings
   */
  public getFormattedSuggestions(): string[] {
    return this.suggestions.map(suggestion => {
      let formatted = `${suggestion.title}: ${suggestion.description}`;

      if (suggestion.example) {
        formatted += `\n  Example: ${suggestion.example}`;
      }

      if (suggestion.autoFixable) {
        formatted += ' (Auto-fixable)';
      }

      return formatted;
    });
  }

  /**
   * Check if error is recoverable
   */
  public isRecoverable(): boolean {
    const recoverableTypes: ValidationErrorType[] = [
      'value_error',
      'property_error',
      'frontmatter_error',
    ];

    return recoverableTypes.includes(this.type) && this.severity !== 'error';
  }

  /**
   * Check if error is auto-fixable
   */
  public isAutoFixable(): boolean {
    return this.suggestions.some(suggestion => suggestion.autoFixable);
  }

  /**
   * Get auto-fix suggestions
   */
  public getAutoFixSuggestions(): ValidationErrorSuggestion[] {
    return this.suggestions.filter(suggestion => suggestion.autoFixable);
  }

  /**
   * Convert to JSON for logging/serialization
   */
  public toJSON(): object {
    return {
      name: this.name,
      message: this.message,
      formattedMessage: this.getFormattedMessage(),
      type: this.type,
      severity: this.severity,
      code: this.code,
      timestamp: this.timestamp.toISOString(),
      context: this.context,
      contextString: this.getContextString(),
      suggestions: this.suggestions,
      formattedSuggestions: this.getFormattedSuggestions(),
      isRecoverable: this.isRecoverable(),
      isAutoFixable: this.isAutoFixable(),
      stack: this.stack,
      originalError: this.originalError ? {
        name: this.originalError.name,
        message: this.originalError.message,
        stack: this.originalError.stack,
      } : undefined,
    };
  }

  /**
   * Create error for schema validation failure
   */
  public static schemaError(
    message: string,
    context: ValidationContext = {},
    suggestions: ValidationErrorSuggestion[] = []
  ): DatabaseValidationError {
    return new DatabaseValidationError(
      message,
      'schema_error',
      'error',
      context,
      suggestions
    );
  }

  /**
   * Create error for property validation failure
   */
  public static propertyError(
    propertyName: string,
    message: string,
    context: ValidationContext = {},
    suggestions: ValidationErrorSuggestion[] = []
  ): DatabaseValidationError {
    return new DatabaseValidationError(
      message,
      'property_error',
      'error',
      { ...context, propertyName },
      suggestions
    );
  }

  /**
   * Create error for invalid property value
   */
  public static valueError(
    propertyName: string,
    value: any,
    expectedType: string,
    context: ValidationContext = {}
  ): DatabaseValidationError {
    const displayValue = Array.isArray(value) ? JSON.stringify(value) : value;
    const message = `Invalid value '${displayValue}' for property type '${expectedType}'`;

    const suggestions: ValidationErrorSuggestion[] = [
      {
        title: 'Fix Value Type',
        description: `Convert value to ${expectedType} format`,
        action: 'fix_value',
        example: DatabaseValidationError.getTypeExample(expectedType),
        autoFixable: DatabaseValidationError.isAutoFixableType(expectedType, value),
      }
    ];

    return new DatabaseValidationError(
      message,
      'value_error',
      'error',
      { ...context, propertyName },
      suggestions
    );
  }

  /**
   * Create error for frontmatter parsing failure
   */
  public static frontmatterError(
    message: string,
    filename?: string,
    lineNumber?: number,
    originalError?: Error
  ): DatabaseValidationError {
    const context: ValidationContext = { filename, lineNumber };

    const suggestions: ValidationErrorSuggestion[] = [
      {
        title: 'Check YAML Syntax',
        description: 'Ensure frontmatter uses valid YAML syntax',
        action: 'fix_value',
        example: 'title: "My Page"\nstatus: "In Progress"',
      }
    ];

    return new DatabaseValidationError(
      message,
      'frontmatter_error',
      'error',
      context,
      suggestions,
      originalError
    );
  }

  /**
   * Create warning for unknown property
   */
  public static unknownPropertyWarning(
    propertyName: string,
    availableProperties: string[],
    context: ValidationContext = {}
  ): DatabaseValidationError {
    const message = `Property '${propertyName}' is not defined in the database schema`;

    const suggestions: ValidationErrorSuggestion[] = [
      {
        title: 'Remove Unknown Property',
        description: 'Remove the property from frontmatter',
        action: 'remove_property',
        autoFixable: true,
      },
      {
        title: 'Check Available Properties',
        description: `Available properties: ${availableProperties.join(', ')}`,
        action: 'check_schema',
      }
    ];

    // Add suggestion for similar property names
    const similarProperty = DatabaseValidationError.findSimilarProperty(propertyName, availableProperties);
    if (similarProperty) {
      suggestions.unshift({
        title: 'Did You Mean?',
        description: `Use '${similarProperty}' instead of '${propertyName}'`,
        action: 'fix_value',
        example: `${similarProperty}: value`,
        autoFixable: true,
      });
    }

    return new DatabaseValidationError(
      message,
      'property_error',
      'warning',
      { ...context, propertyName },
      suggestions
    );
  }

  /**
   * Create error for API failure
   */
  public static apiError(
    message: string,
    operation: string,
    context: ValidationContext = {},
    originalError?: Error
  ): DatabaseValidationError {
    const suggestions: ValidationErrorSuggestion[] = [
      {
        title: 'Check API Connection',
        description: 'Verify your internet connection and API credentials',
        action: 'retry',
      },
      {
        title: 'Retry Operation',
        description: 'The operation may succeed on retry',
        action: 'retry',
      }
    ];

    return new DatabaseValidationError(
      message,
      'api_error',
      'error',
      { ...context, operation },
      suggestions,
      originalError
    );
  }

  /**
   * Get example value for a property type
   */
  private static getTypeExample(type: string): string {
    const examples: Record<string, string> = {
      'title': '"My Page Title"',
      'rich_text': '"Some text content"',
      'number': '42',
      'checkbox': 'true',
      'select': '"Option Name"',
      'multi_select': '["Option 1", "Option 2"]',
      'date': '"2025-12-31"',
      'url': '"https://example.com"',
      'email': '"user@example.com"',
      'phone_number': '"+1-555-123-4567"',
    };

    return examples[type] || '"value"';
  }

  /**
   * Check if a type can be auto-fixed
   */
  private static isAutoFixableType(type: string, value: any): boolean {
    switch (type) {
      case 'checkbox':
        return typeof value === 'string' && ['true', 'false', 'yes', 'no', '1', '0'].includes(value.toLowerCase());
      case 'number':
        return !isNaN(Number(value));
      case 'date':
        return !isNaN(new Date(value).getTime());
      default:
        return false;
    }
  }

  /**
   * Find similar property name
   */
  private static findSimilarProperty(target: string, available: string[]): string | null {
    const targetLower = target.toLowerCase();

    // Look for exact case-insensitive match first
    for (const prop of available) {
      if (prop.toLowerCase() === targetLower) {
        return prop;
      }
    }

    // Look for partial matches
    for (const prop of available) {
      const propLower = prop.toLowerCase();
      if (propLower.includes(targetLower) || targetLower.includes(propLower)) {
        return prop;
      }
    }

    return null;
  }

  /**
   * Create collection of errors for batch validation
   */
  public static createCollection(errors: DatabaseValidationError[]): DatabaseValidationErrorCollection {
    return new DatabaseValidationErrorCollection(errors);
  }
}

/**
 * Collection of validation errors with batch operations
 */
export class DatabaseValidationErrorCollection {
  private errors: DatabaseValidationError[];

  constructor(errors: DatabaseValidationError[] = []) {
    this.errors = [...errors];
  }

  /**
   * Add error to collection
   */
  public add(error: DatabaseValidationError): void {
    this.errors.push(error);
  }

  /**
   * Get all errors
   */
  public getAll(): DatabaseValidationError[] {
    return [...this.errors];
  }

  /**
   * Get errors by type
   */
  public getByType(type: ValidationErrorType): DatabaseValidationError[] {
    return this.errors.filter(error => error.type === type);
  }

  /**
   * Get errors by severity
   */
  public getBySeverity(severity: ValidationSeverity): DatabaseValidationError[] {
    return this.errors.filter(error => error.severity === severity);
  }

  /**
   * Check if collection has errors (not warnings)
   */
  public hasErrors(): boolean {
    return this.errors.some(error => error.severity === 'error');
  }

  /**
   * Get errors (not warnings)
   */
  public getErrors(): DatabaseValidationError[] {
    return this.getBySeverity('error');
  }

  /**
   * Check if collection has warnings
   */
  public hasWarnings(): boolean {
    return this.errors.some(error => error.severity === 'warning');
  }

  /**
   * Get warnings
   */
  public getWarnings(): DatabaseValidationError[] {
    return this.getBySeverity('warning');
  }

  /**
   * Get count by severity
   */
  public getCount(severity?: ValidationSeverity): number {
    if (!severity) {
      return this.errors.length;
    }
    return this.getBySeverity(severity).length;
  }

  /**
   * Get auto-fixable errors
   */
  public getAutoFixable(): DatabaseValidationError[] {
    return this.errors.filter(error => error.isAutoFixable());
  }

  /**
   * Get formatted summary
   */
  public getSummary(): string {
    const errorCount = this.getCount('error');
    const warningCount = this.getCount('warning');
    const infoCount = this.getCount('info');

    const parts: string[] = [];
    if (errorCount > 0) parts.push(`${errorCount} error${errorCount !== 1 ? 's' : ''}`);
    if (warningCount > 0) parts.push(`${warningCount} warning${warningCount !== 1 ? 's' : ''}`);
    if (infoCount > 0) parts.push(`${infoCount} info`);

    return parts.length > 0 ? parts.join(', ') : 'No validation issues';
  }

  /**
   * Convert to JSON
   */
  public toJSON(): object {
    return {
      summary: this.getSummary(),
      counts: {
        total: this.getCount(),
        errors: this.getCount('error'),
        warnings: this.getCount('warning'),
        info: this.getCount('info'),
        autoFixable: this.getAutoFixable().length,
      },
      errors: this.errors.map(error => error.toJSON()),
    };
  }
}

export default DatabaseValidationError;