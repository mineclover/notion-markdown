import { Logger } from '../../core/utils/logger.js';
import { SmartRetryManager, OperationContext, RetryConfig } from './SmartRetryManager.js';

export interface ProcessResult<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  metadata?: Record<string, any>;
}

export interface PartialProcessingOptions {
  continueOnError: boolean;
  maxConcurrent: number;
  failureThreshold: number; // Percentage of failures that triggers abort
  retryFailedItems: boolean;
  retryConfig?: Partial<RetryConfig>;
}

export interface PartialSuccessResult<T> {
  overallSuccess: boolean;
  successCount: number;
  failureCount: number;
  totalCount: number;
  successRate: number;
  results: Array<{
    success: boolean;
    data?: T;
    error?: string;
    index: number;
    originalItem: any;
    attempts: number;
  }>;
  recoveryActions: RecoveryAction[];
  summary: ProcessingSummary;
}

export interface RecoveryAction {
  type: 'retry' | 'skip' | 'convert' | 'manual_review';
  description: string;
  automated: boolean;
  priority: 'high' | 'medium' | 'low';
  affectedIndices: number[];
}

export interface ProcessingSummary {
  startTime: Date;
  endTime: Date;
  duration: number;
  averageProcessingTime: number;
  failuresByType: Record<string, number>;
  performanceMetrics: {
    itemsPerSecond: number;
    memoryUsage?: number;
    peakConcurrency: number;
  };
}

export class PartialFailureManager {
  private retryManager: SmartRetryManager;
  private logger: Logger;

  constructor(retryManager?: SmartRetryManager, logger?: Logger) {
    this.retryManager = retryManager || new SmartRetryManager();
    this.logger = logger || Logger.getInstance();
  }

  /**
   * Process items with partial failure tolerance
   */
  async processWithPartialSuccess<TInput, TOutput>(
    items: TInput[],
    processor: (item: TInput, index: number) => Promise<ProcessResult<TOutput>>,
    options: Partial<PartialProcessingOptions> = {}
  ): Promise<PartialSuccessResult<TOutput>> {
    const startTime = new Date();

    const mergedOptions: PartialProcessingOptions = {
      continueOnError: true,
      maxConcurrent: 5,
      failureThreshold: 50, // 50% failure rate triggers abort
      retryFailedItems: true,
      ...options
    };

    this.logger.info('Starting partial processing', {
      itemCount: items.length,
      options: mergedOptions
    });

    const results: PartialSuccessResult<TOutput>['results'] = [];
    const failuresByType: Record<string, number> = {};
    const processingTimes: number[] = [];
    let peakConcurrency = 0;
    let currentConcurrency = 0;

    // Process items with controlled concurrency
    const semaphore = new Semaphore(mergedOptions.maxConcurrent);

    const processItem = async (item: TInput, index: number): Promise<void> => {
      await semaphore.acquire();
      currentConcurrency++;
      peakConcurrency = Math.max(peakConcurrency, currentConcurrency);

      const itemStartTime = Date.now();

      try {
        let result: ProcessResult<TOutput>;

        if (mergedOptions.retryFailedItems) {
          // Use retry manager for fault tolerance
          const context: OperationContext = {
            operationId: `process-item-${index}`,
            operationType: 'conversion',
            metadata: { index, itemType: typeof item }
          };

          const retryResult = await this.retryManager.executeWithRetry(
            () => processor(item, index),
            context,
            mergedOptions.retryConfig
          );

          result = {
            success: retryResult.success,
            data: retryResult.result?.data,
            error: retryResult.error?.message,
            metadata: {
              attempts: retryResult.attempts,
              duration: retryResult.totalDuration
            }
          };
        } else {
          // Direct processing without retry
          result = await processor(item, index);
        }

        const processingTime = Date.now() - itemStartTime;
        processingTimes.push(processingTime);

        results[index] = {
          success: result.success,
          data: result.data,
          error: result.error,
          index,
          originalItem: item,
          attempts: result.metadata?.attempts || 1
        };

        if (!result.success && result.error) {
          const errorType = this.categorizeError(result.error);
          failuresByType[errorType] = (failuresByType[errorType] || 0) + 1;
        }

        this.logger.debug('Item processed', {
          index,
          success: result.success,
          processingTime,
          attempts: result.metadata?.attempts || 1
        });

      } catch (error) {
        const processingTime = Date.now() - itemStartTime;
        processingTimes.push(processingTime);

        const errorMessage = error instanceof Error ? error.message : String(error);
        const errorType = this.categorizeError(errorMessage);
        failuresByType[errorType] = (failuresByType[errorType] || 0) + 1;

        results[index] = {
          success: false,
          error: errorMessage,
          index,
          originalItem: item,
          attempts: 1
        };

        this.logger.warn('Item processing failed', {
          index,
          error: errorMessage,
          processingTime
        });
      } finally {
        currentConcurrency--;
        semaphore.release();
      }
    };

    // Process all items
    const promises = items.map((item, index) => processItem(item, index));
    await Promise.all(promises);

    const endTime = new Date();
    const duration = endTime.getTime() - startTime.getTime();

    // Calculate statistics
    const successCount = results.filter(r => r.success).length;
    const failureCount = results.length - successCount;
    const successRate = results.length > 0 ? (successCount / results.length) * 100 : 0;

    const overallSuccess = this.determineOverallSuccess(
      successRate,
      failureCount,
      mergedOptions
    );

    // Generate recovery actions
    const recoveryActions = this.generateRecoveryActions(results, failuresByType);

    // Create performance metrics
    const averageProcessingTime = processingTimes.length > 0
      ? processingTimes.reduce((a, b) => a + b, 0) / processingTimes.length
      : 0;

    const performanceMetrics = {
      itemsPerSecond: duration > 0 ? (results.length / (duration / 1000)) : 0,
      peakConcurrency
    };

    const summary: ProcessingSummary = {
      startTime,
      endTime,
      duration,
      averageProcessingTime,
      failuresByType,
      performanceMetrics
    };

    this.logger.info('Partial processing completed', {
      totalCount: results.length,
      successCount,
      failureCount,
      successRate: `${successRate.toFixed(1)}%`,
      duration,
      overallSuccess
    });

    return {
      overallSuccess,
      successCount,
      failureCount,
      totalCount: results.length,
      successRate,
      results,
      recoveryActions,
      summary
    };
  }

  /**
   * Determine if overall operation is considered successful
   */
  private determineOverallSuccess(
    successRate: number,
    failureCount: number,
    options: PartialProcessingOptions
  ): boolean {
    // If continuing on error is disabled, any failure means overall failure
    if (!options.continueOnError && failureCount > 0) {
      return false;
    }

    // Check if failure rate exceeds threshold
    if (successRate < (100 - options.failureThreshold)) {
      return false;
    }

    return true;
  }

  /**
   * Categorize error by type for analysis
   */
  private categorizeError(errorMessage: string): string {
    const message = errorMessage.toLowerCase();

    if (message.includes('network') || message.includes('connection')) {
      return 'network_error';
    }
    if (message.includes('timeout')) {
      return 'timeout_error';
    }
    if (message.includes('rate') || message.includes('limit')) {
      return 'rate_limit_error';
    }
    if (message.includes('auth') || message.includes('permission')) {
      return 'authorization_error';
    }
    if (message.includes('validation') || message.includes('invalid')) {
      return 'validation_error';
    }
    if (message.includes('parse') || message.includes('syntax')) {
      return 'parsing_error';
    }
    if (message.includes('memory') || message.includes('size')) {
      return 'resource_error';
    }

    return 'unknown_error';
  }

  /**
   * Generate recovery actions based on failure patterns
   */
  private generateRecoveryActions<T>(
    results: PartialSuccessResult<T>['results'],
    failuresByType: Record<string, number>
  ): RecoveryAction[] {
    const actions: RecoveryAction[] = [];
    const failedResults = results.filter(r => !r.success);

    if (failedResults.length === 0) {
      return actions;
    }

    // Group failures by error type
    const failureGroups = new Map<string, number[]>();

    failedResults.forEach(result => {
      const errorType = result.error ? this.categorizeError(result.error) : 'unknown_error';
      if (!failureGroups.has(errorType)) {
        failureGroups.set(errorType, []);
      }
      failureGroups.get(errorType)!.push(result.index);
    });

    // Generate type-specific recovery actions
    for (const [errorType, indices] of failureGroups) {
      switch (errorType) {
        case 'network_error':
        case 'timeout_error':
          actions.push({
            type: 'retry',
            description: `Retry ${indices.length} items that failed due to network issues`,
            automated: true,
            priority: 'high',
            affectedIndices: indices
          });
          break;

        case 'rate_limit_error':
          actions.push({
            type: 'retry',
            description: `Retry ${indices.length} items with increased delay (rate limited)`,
            automated: true,
            priority: 'medium',
            affectedIndices: indices
          });
          break;

        case 'validation_error':
          actions.push({
            type: 'convert',
            description: `Convert ${indices.length} items to simpler format to bypass validation`,
            automated: false,
            priority: 'medium',
            affectedIndices: indices
          });
          break;

        case 'parsing_error':
          actions.push({
            type: 'convert',
            description: `Convert ${indices.length} items to plain text format`,
            automated: true,
            priority: 'low',
            affectedIndices: indices
          });
          break;

        case 'authorization_error':
          actions.push({
            type: 'manual_review',
            description: `Review permissions for ${indices.length} items`,
            automated: false,
            priority: 'high',
            affectedIndices: indices
          });
          break;

        default:
          actions.push({
            type: 'manual_review',
            description: `Manual review needed for ${indices.length} items with ${errorType}`,
            automated: false,
            priority: 'medium',
            affectedIndices: indices
          });
          break;
      }
    }

    return actions;
  }
}

/**
 * Simple semaphore for controlling concurrency
 */
class Semaphore {
  private permits: number;
  private waiting: Array<() => void> = [];

  constructor(permits: number) {
    this.permits = permits;
  }

  async acquire(): Promise<void> {
    if (this.permits > 0) {
      this.permits--;
      return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
      this.waiting.push(resolve);
    });
  }

  release(): void {
    const next = this.waiting.shift();
    if (next) {
      next();
    } else {
      this.permits++;
    }
  }
}