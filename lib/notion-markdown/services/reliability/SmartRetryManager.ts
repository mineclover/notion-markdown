import { Logger } from '../../core/utils/logger.js';

export interface RetryConfig {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
  retryableErrors: string[];
  circuitBreakerThreshold: number;
  jitterEnabled: boolean;
}

export interface RetryResult<T> {
  success: boolean;
  result?: T;
  error?: Error;
  attempts: number;
  totalDuration: number;
  circuitBreakerTripped: boolean;
}

export interface OperationContext {
  operationId: string;
  operationType: 'api_call' | 'file_operation' | 'conversion' | 'validation';
  metadata?: Record<string, any>;
}

export class SmartRetryManager {
  private static readonly DEFAULT_CONFIG: RetryConfig = {
    maxAttempts: 3,
    baseDelayMs: 1000,
    maxDelayMs: 30000,
    backoffMultiplier: 2,
    retryableErrors: [
      'rate_limited',
      'network_error',
      'timeout',
      'service_unavailable',
      'internal_server_error',
      'bad_gateway',
      'gateway_timeout'
    ],
    circuitBreakerThreshold: 5,
    jitterEnabled: true
  };

  private failureCount = new Map<string, number>();
  private circuitBreakers = new Map<string, boolean>();
  private logger: Logger;

  constructor(logger?: Logger) {
    this.logger = logger || Logger.getInstance();
  }

  /**
   * Execute operation with smart retry logic
   */
  async executeWithRetry<T>(
    operation: () => Promise<T>,
    context: OperationContext,
    config: Partial<RetryConfig> = {}
  ): Promise<RetryResult<T>> {
    const mergedConfig = { ...SmartRetryManager.DEFAULT_CONFIG, ...config };
    const startTime = Date.now();
    let lastError: Error | undefined;
    let attempts = 0;

    // Check circuit breaker
    if (this.isCircuitBreakerOpen(context.operationType)) {
      this.logger.warn('Circuit breaker is open', {
        operationType: context.operationType,
        operationId: context.operationId
      });

      return {
        success: false,
        error: new Error('Circuit breaker is open - operation temporarily disabled'),
        attempts: 0,
        totalDuration: 0,
        circuitBreakerTripped: true
      };
    }

    for (attempts = 1; attempts <= mergedConfig.maxAttempts; attempts++) {
      try {
        this.logger.debug('Attempting operation', {
          operationId: context.operationId,
          attempt: attempts,
          maxAttempts: mergedConfig.maxAttempts
        });

        const result = await operation();

        // Success - reset failure count
        this.resetFailureCount(context.operationType);

        const totalDuration = Date.now() - startTime;

        this.logger.info('Operation succeeded', {
          operationId: context.operationId,
          attempts,
          totalDuration
        });

        return {
          success: true,
          result,
          attempts,
          totalDuration,
          circuitBreakerTripped: false
        };

      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        this.logger.warn('Operation attempt failed', {
          operationId: context.operationId,
          attempt: attempts,
          error: lastError.message,
          stack: lastError.stack
        });

        // Check if error is retryable
        if (!this.isRetryableError(lastError, mergedConfig)) {
          this.logger.error('Non-retryable error encountered', {
            operationId: context.operationId,
            error: lastError.message
          });
          break;
        }

        // If not the last attempt, wait before retrying
        if (attempts < mergedConfig.maxAttempts) {
          const delay = this.calculateDelay(attempts, mergedConfig);

          this.logger.info('Retrying operation after delay', {
            operationId: context.operationId,
            delayMs: delay,
            nextAttempt: attempts + 1
          });

          await this.sleep(delay);
        }
      }
    }

    // All attempts failed
    this.incrementFailureCount(context.operationType);
    this.checkCircuitBreaker(context.operationType, mergedConfig);

    const totalDuration = Date.now() - startTime;

    this.logger.error('Operation failed after all attempts', {
      operationId: context.operationId,
      attempts,
      totalDuration,
      finalError: lastError?.message
    });

    return {
      success: false,
      error: lastError,
      attempts,
      totalDuration,
      circuitBreakerTripped: false
    };
  }

  /**
   * Check if error is retryable based on error message patterns
   */
  private isRetryableError(error: Error, config: RetryConfig): boolean {
    const errorMessage = error.message.toLowerCase();

    return config.retryableErrors.some(pattern =>
      errorMessage.includes(pattern.toLowerCase())
    );
  }

  /**
   * Calculate delay with exponential backoff and optional jitter
   */
  private calculateDelay(attempt: number, config: RetryConfig): number {
    const baseDelay = config.baseDelayMs * Math.pow(config.backoffMultiplier, attempt - 1);
    const cappedDelay = Math.min(baseDelay, config.maxDelayMs);

    if (config.jitterEnabled) {
      // Add ±25% random jitter to prevent thundering herd
      const jitter = cappedDelay * 0.25 * (Math.random() * 2 - 1);
      return Math.max(0, cappedDelay + jitter);
    }

    return cappedDelay;
  }

  /**
   * Increment failure count for operation type
   */
  private incrementFailureCount(operationType: string): void {
    const current = this.failureCount.get(operationType) || 0;
    this.failureCount.set(operationType, current + 1);
  }

  /**
   * Reset failure count for operation type
   */
  private resetFailureCount(operationType: string): void {
    this.failureCount.set(operationType, 0);
  }

  /**
   * Check if circuit breaker should be opened
   */
  private checkCircuitBreaker(operationType: string, config: RetryConfig): void {
    const failures = this.failureCount.get(operationType) || 0;

    if (failures >= config.circuitBreakerThreshold) {
      this.circuitBreakers.set(operationType, true);

      this.logger.warn('Circuit breaker opened', {
        operationType,
        failureCount: failures,
        threshold: config.circuitBreakerThreshold
      });

      // Auto-reset circuit breaker after a delay
      setTimeout(() => {
        this.circuitBreakers.set(operationType, false);
        this.resetFailureCount(operationType);

        this.logger.info('Circuit breaker reset', { operationType });
      }, config.maxDelayMs * 2);
    }
  }

  /**
   * Check if circuit breaker is open
   */
  private isCircuitBreakerOpen(operationType: string): boolean {
    return this.circuitBreakers.get(operationType) || false;
  }

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get current failure statistics
   */
  getFailureStats(): Record<string, { failures: number; circuitBreakerOpen: boolean }> {
    const stats: Record<string, { failures: number; circuitBreakerOpen: boolean }> = {};

    // Get all operation types from failure count and circuit breaker maps
    const allTypes = new Set([
      ...this.failureCount.keys(),
      ...this.circuitBreakers.keys()
    ]);

    for (const operationType of allTypes) {
      stats[operationType] = {
        failures: this.failureCount.get(operationType) || 0,
        circuitBreakerOpen: this.circuitBreakers.get(operationType) || false
      };
    }

    return stats;
  }

  /**
   * Reset all failure statistics
   */
  resetAll(): void {
    this.failureCount.clear();
    this.circuitBreakers.clear();
    this.logger.info('All retry statistics reset');
  }
}