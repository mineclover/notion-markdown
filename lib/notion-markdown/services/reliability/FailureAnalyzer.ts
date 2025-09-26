import { Logger } from '../../core/utils/logger.js';

export interface FailureAnalysis {
  category: FailureCategory;
  severity: FailureSeverity;
  recoverable: boolean;
  confidence: number; // 0-100% confidence in analysis
  suggestedActions: SuggestedAction[];
  userGuidance: UserGuidance;
  rootCause: string;
  similarFailures?: PreviousFailure[];
}

export enum FailureCategory {
  NETWORK = 'network',
  AUTHENTICATION = 'authentication',
  AUTHORIZATION = 'authorization',
  RATE_LIMIT = 'rate_limit',
  VALIDATION = 'validation',
  PARSING = 'parsing',
  RESOURCE_LIMIT = 'resource_limit',
  SERVICE_ERROR = 'service_error',
  CONFIGURATION = 'configuration',
  DATA_CORRUPTION = 'data_corruption',
  UNKNOWN = 'unknown'
}

export enum FailureSeverity {
  CRITICAL = 'critical',    // System unusable
  HIGH = 'high',           // Major functionality broken
  MEDIUM = 'medium',       // Some functionality affected
  LOW = 'low'             // Minor issue, workaround available
}

export interface SuggestedAction {
  type: 'retry' | 'reconfigure' | 'validate' | 'contact_support' | 'wait' | 'convert_format';
  description: string;
  automated: boolean;
  estimatedTime: string;
  probability: number; // 0-100% probability of success
  prerequisites?: string[];
}

export interface UserGuidance {
  title: string;
  description: string;
  steps: string[];
  preventionTips?: string[];
  relatedDocumentation?: string[];
}

export interface OperationContext {
  operationType: string;
  operationId: string;
  timestamp: Date;
  environment: string;
  userContext?: Record<string, any>;
  systemContext?: Record<string, any>;
}

export interface PreviousFailure {
  timestamp: Date;
  context: OperationContext;
  resolution: string;
  successRate: number;
}

export class FailureAnalyzer {
  private logger: Logger;
  private failureHistory = new Map<string, PreviousFailure[]>();
  private patterns: FailurePattern[] = [];

  constructor(logger?: Logger) {
    this.logger = logger || Logger.getInstance();
    this.initializePatterns();
  }

  /**
   * Analyze failure and provide comprehensive diagnosis
   */
  analyzeFailure(error: Error, context: OperationContext): FailureAnalysis {
    this.logger.info('Analyzing failure', {
      operationId: context.operationId,
      operationType: context.operationType,
      error: error.message
    });

    const category = this.categorizeFailure(error, context);
    const severity = this.assessSeverity(error, category, context);
    const recoverable = this.isRecoverable(category, severity, error);
    const confidence = this.calculateConfidence(error, category, context);
    const rootCause = this.identifyRootCause(error, category, context);

    const suggestedActions = this.generateSuggestedActions(
      error,
      category,
      severity,
      context
    );

    const userGuidance = this.generateUserGuidance(
      error,
      category,
      suggestedActions,
      context
    );

    const similarFailures = this.findSimilarFailures(error, context);

    const analysis: FailureAnalysis = {
      category,
      severity,
      recoverable,
      confidence,
      suggestedActions,
      userGuidance,
      rootCause,
      similarFailures
    };

    // Store this failure for future reference
    this.recordFailure(error, context, analysis);

    this.logger.info('Failure analysis completed', {
      operationId: context.operationId,
      category,
      severity,
      recoverable,
      confidence,
      actionsCount: suggestedActions.length
    });

    return analysis;
  }

  /**
   * Categorize failure based on error patterns
   */
  private categorizeFailure(error: Error, context: OperationContext): FailureCategory {
    const message = error.message.toLowerCase();
    const stack = error.stack?.toLowerCase() || '';

    // Network-related errors
    if (this.matchesPattern(message, [
      'network', 'connection', 'timeout', 'unreachable',
      'dns', 'socket', 'econnrefused', 'enotfound'
    ])) {
      return FailureCategory.NETWORK;
    }

    // Authentication errors
    if (this.matchesPattern(message, [
      'unauthorized', 'invalid token', 'authentication',
      'login', 'credentials', 'api key'
    ])) {
      return FailureCategory.AUTHENTICATION;
    }

    // Authorization errors
    if (this.matchesPattern(message, [
      'forbidden', 'access denied', 'permission',
      'not allowed', 'insufficient privileges'
    ])) {
      return FailureCategory.AUTHORIZATION;
    }

    // Rate limiting
    if (this.matchesPattern(message, [
      'rate limit', 'too many requests', 'quota exceeded',
      'throttled', 'rate_limited'
    ])) {
      return FailureCategory.RATE_LIMIT;
    }

    // Validation errors
    if (this.matchesPattern(message, [
      'validation', 'invalid', 'malformed', 'bad request',
      'schema', 'required field', 'format'
    ])) {
      return FailureCategory.VALIDATION;
    }

    // Parsing errors
    if (this.matchesPattern(message, [
      'parse', 'syntax', 'json', 'yaml', 'markdown',
      'unexpected token', 'malformed'
    ])) {
      return FailureCategory.PARSING;
    }

    // Resource limits
    if (this.matchesPattern(message, [
      'memory', 'disk space', 'file size', 'limit exceeded',
      'out of memory', 'enomem', 'enospc'
    ])) {
      return FailureCategory.RESOURCE_LIMIT;
    }

    // Service errors
    if (this.matchesPattern(message, [
      'internal server error', 'service unavailable',
      'bad gateway', 'gateway timeout', '500', '502', '503', '504'
    ])) {
      return FailureCategory.SERVICE_ERROR;
    }

    // Configuration errors
    if (this.matchesPattern(message, [
      'configuration', 'config', 'environment',
      'missing variable', 'not configured'
    ])) {
      return FailureCategory.CONFIGURATION;
    }

    return FailureCategory.UNKNOWN;
  }

  /**
   * Assess failure severity
   */
  private assessSeverity(
    error: Error,
    category: FailureCategory,
    context: OperationContext
  ): FailureSeverity {
    // Critical errors that completely break functionality
    if (category === FailureCategory.AUTHENTICATION ||
        category === FailureCategory.DATA_CORRUPTION ||
        (category === FailureCategory.SERVICE_ERROR &&
         error.message.includes('internal server error'))) {
      return FailureSeverity.CRITICAL;
    }

    // High severity - major functionality affected
    if (category === FailureCategory.AUTHORIZATION ||
        category === FailureCategory.CONFIGURATION ||
        category === FailureCategory.RESOURCE_LIMIT) {
      return FailureSeverity.HIGH;
    }

    // Medium severity - some functionality affected
    if (category === FailureCategory.VALIDATION ||
        category === FailureCategory.PARSING ||
        category === FailureCategory.NETWORK) {
      return FailureSeverity.MEDIUM;
    }

    // Low severity - minor issues with workarounds
    if (category === FailureCategory.RATE_LIMIT) {
      return FailureSeverity.LOW;
    }

    return FailureSeverity.MEDIUM;
  }

  /**
   * Determine if failure is recoverable
   */
  private isRecoverable(
    category: FailureCategory,
    severity: FailureSeverity,
    error: Error
  ): boolean {
    // Always recoverable
    if (category === FailureCategory.RATE_LIMIT ||
        category === FailureCategory.NETWORK) {
      return true;
    }

    // Usually recoverable
    if (category === FailureCategory.SERVICE_ERROR ||
        category === FailureCategory.VALIDATION ||
        category === FailureCategory.PARSING) {
      return true;
    }

    // Recoverable with user intervention
    if (category === FailureCategory.CONFIGURATION ||
        category === FailureCategory.AUTHORIZATION) {
      return true;
    }

    // Critical auth issues may not be recoverable automatically
    if (category === FailureCategory.AUTHENTICATION &&
        severity === FailureSeverity.CRITICAL) {
      return false;
    }

    // Data corruption is generally not auto-recoverable
    if (category === FailureCategory.DATA_CORRUPTION) {
      return false;
    }

    return true;
  }

  /**
   * Generate suggested recovery actions
   */
  private generateSuggestedActions(
    error: Error,
    category: FailureCategory,
    severity: FailureSeverity,
    context: OperationContext
  ): SuggestedAction[] {
    const actions: SuggestedAction[] = [];

    switch (category) {
      case FailureCategory.NETWORK:
        actions.push({
          type: 'retry',
          description: 'Retry with exponential backoff',
          automated: true,
          estimatedTime: '30 seconds - 2 minutes',
          probability: 85
        });
        actions.push({
          type: 'wait',
          description: 'Wait for network connectivity to improve',
          automated: false,
          estimatedTime: '1-5 minutes',
          probability: 70
        });
        break;

      case FailureCategory.RATE_LIMIT:
        actions.push({
          type: 'wait',
          description: 'Wait for rate limit to reset',
          automated: true,
          estimatedTime: '1-60 minutes',
          probability: 95
        });
        actions.push({
          type: 'reconfigure',
          description: 'Reduce request rate or increase API limits',
          automated: false,
          estimatedTime: '5-10 minutes',
          probability: 80
        });
        break;

      case FailureCategory.VALIDATION:
        actions.push({
          type: 'validate',
          description: 'Check and fix data format issues',
          automated: false,
          estimatedTime: '2-10 minutes',
          probability: 70
        });
        actions.push({
          type: 'convert_format',
          description: 'Convert to simpler supported format',
          automated: true,
          estimatedTime: '10-30 seconds',
          probability: 60
        });
        break;

      case FailureCategory.AUTHENTICATION:
        actions.push({
          type: 'reconfigure',
          description: 'Check and update API credentials',
          automated: false,
          estimatedTime: '2-5 minutes',
          probability: 80
        });
        break;

      case FailureCategory.AUTHORIZATION:
        actions.push({
          type: 'reconfigure',
          description: 'Review and adjust permissions',
          automated: false,
          estimatedTime: '5-15 minutes',
          probability: 70
        });
        break;

      case FailureCategory.SERVICE_ERROR:
        actions.push({
          type: 'retry',
          description: 'Retry after brief delay (service may recover)',
          automated: true,
          estimatedTime: '1-5 minutes',
          probability: 60
        });
        actions.push({
          type: 'contact_support',
          description: 'Contact service provider if issue persists',
          automated: false,
          estimatedTime: '1-24 hours',
          probability: 90
        });
        break;

      default:
        actions.push({
          type: 'retry',
          description: 'Retry operation with default settings',
          automated: true,
          estimatedTime: '30 seconds',
          probability: 30
        });
    }

    return actions;
  }

  /**
   * Generate user-friendly guidance
   */
  private generateUserGuidance(
    error: Error,
    category: FailureCategory,
    actions: SuggestedAction[],
    context: OperationContext
  ): UserGuidance {
    const categoryTitles = {
      [FailureCategory.NETWORK]: 'Network Connection Issue',
      [FailureCategory.AUTHENTICATION]: 'Authentication Problem',
      [FailureCategory.AUTHORIZATION]: 'Permission Denied',
      [FailureCategory.RATE_LIMIT]: 'Rate Limit Exceeded',
      [FailureCategory.VALIDATION]: 'Data Validation Error',
      [FailureCategory.PARSING]: 'Content Parsing Error',
      [FailureCategory.RESOURCE_LIMIT]: 'Resource Limit Reached',
      [FailureCategory.SERVICE_ERROR]: 'Service Error',
      [FailureCategory.CONFIGURATION]: 'Configuration Issue',
      [FailureCategory.DATA_CORRUPTION]: 'Data Corruption',
      [FailureCategory.UNKNOWN]: 'Unexpected Error'
    };

    const title = categoryTitles[category];
    const description = this.generateDescription(error, category);
    const steps = this.generateSteps(actions);
    const preventionTips = this.generatePreventionTips(category);

    return {
      title,
      description,
      steps,
      preventionTips,
      relatedDocumentation: this.getRelatedDocumentation(category)
    };
  }

  /**
   * Helper methods for pattern matching and analysis
   */
  private matchesPattern(text: string, patterns: string[]): boolean {
    return patterns.some(pattern => text.includes(pattern));
  }

  private calculateConfidence(
    error: Error,
    category: FailureCategory,
    context: OperationContext
  ): number {
    let confidence = 50; // Base confidence

    // Increase confidence for well-known patterns
    if (category !== FailureCategory.UNKNOWN) {
      confidence += 30;
    }

    // Increase confidence if we have stack trace
    if (error.stack) {
      confidence += 10;
    }

    // Increase confidence if error message is detailed
    if (error.message.length > 50) {
      confidence += 10;
    }

    return Math.min(100, confidence);
  }

  private identifyRootCause(
    error: Error,
    category: FailureCategory,
    context: OperationContext
  ): string {
    // Analyze patterns to identify root cause
    const message = error.message;

    switch (category) {
      case FailureCategory.NETWORK:
        if (message.includes('timeout')) {
          return 'Network request timed out - possibly slow connection or server overload';
        }
        if (message.includes('ECONNREFUSED')) {
          return 'Connection refused - service may be down or unreachable';
        }
        return 'Network connectivity issue preventing communication with service';

      case FailureCategory.RATE_LIMIT:
        return 'API rate limit exceeded - too many requests sent in short time period';

      case FailureCategory.AUTHENTICATION:
        if (message.includes('token')) {
          return 'Invalid or expired authentication token';
        }
        return 'Authentication credentials are invalid or missing';

      case FailureCategory.VALIDATION:
        return 'Data format does not match expected schema or validation rules';

      default:
        return `${category} failure: ${message}`;
    }
  }

  // Additional helper methods...
  private generateDescription(error: Error, category: FailureCategory): string {
    // Generate user-friendly descriptions based on category
    const descriptions = {
      [FailureCategory.NETWORK]: 'There was a problem connecting to the service. This could be due to internet connectivity issues or service downtime.',
      [FailureCategory.RATE_LIMIT]: 'You\'ve exceeded the allowed number of requests. Please wait a moment before trying again.',
      [FailureCategory.AUTHENTICATION]: 'There\'s an issue with your authentication credentials. Please check your API key or login information.',
      // Add more descriptions...
    };

    return descriptions[category] || `An error occurred: ${error.message}`;
  }

  private generateSteps(actions: SuggestedAction[]): string[] {
    return actions.map((action, index) =>
      `${index + 1}. ${action.description} (${action.automated ? 'Automatic' : 'Manual'}, ~${action.estimatedTime})`
    );
  }

  private generatePreventionTips(category: FailureCategory): string[] {
    const tips = {
      [FailureCategory.NETWORK]: [
        'Ensure stable internet connection',
        'Consider implementing connection pooling',
        'Add network timeout configuration'
      ],
      [FailureCategory.RATE_LIMIT]: [
        'Implement request throttling',
        'Monitor API usage patterns',
        'Consider upgrading API plan if needed'
      ],
      // Add more prevention tips...
    };

    return tips[category] || [];
  }

  private getRelatedDocumentation(category: FailureCategory): string[] {
    // Return relevant documentation links
    return [];
  }

  private recordFailure(error: Error, context: OperationContext, analysis: FailureAnalysis): void {
    // Record failure for future analysis
    const key = `${context.operationType}-${analysis.category}`;
    if (!this.failureHistory.has(key)) {
      this.failureHistory.set(key, []);
    }
    // Implementation for recording...
  }

  private findSimilarFailures(error: Error, context: OperationContext): PreviousFailure[] {
    // Find similar past failures
    return [];
  }

  private initializePatterns(): void {
    // Initialize failure patterns for better categorization
    this.patterns = [];
  }
}

interface FailurePattern {
  category: FailureCategory;
  patterns: string[];
  weight: number;
}