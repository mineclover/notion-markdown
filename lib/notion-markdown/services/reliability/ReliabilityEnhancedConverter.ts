import { MarkdownElement } from '../../core/models/conversion-mapping.js';
import { ConversionMapping, ConversionResult, ConversionError } from '../../core/models/conversion-mapping.js';
import { SmartRetryManager, OperationContext as RetryOperationContext, RetryConfig } from './SmartRetryManager.js';
import { PartialFailureManager, PartialProcessingOptions } from './PartialFailureManager.js';
import { FailureAnalyzer, FailureAnalysis, OperationContext as FailureOperationContext } from './FailureAnalyzer.js';
import { GracefulDegradation, DegradationConfig, DegradationLevel } from './GracefulDegradation.js';
import { Logger } from '../../core/utils/logger.js';

export interface ReliabilityConfig {
  enableRetry: boolean;
  enablePartialFailure: boolean;
  enableFailureAnalysis: boolean;
  enableGracefulDegradation: boolean;
  retryConfig?: Partial<RetryConfig>;
  partialFailureConfig?: Partial<PartialProcessingOptions>;
  degradationConfig?: Partial<DegradationConfig>;
}

export interface EnhancedConversionResult extends ConversionResult {
  reliability: {
    overallReliability: number; // 0-100 score
    degradationLevel: DegradationLevel;
    appliedStrategies: string[];
    failureAnalyses: FailureAnalysis[];
    recoveryActions: Array<{
      description: string;
      automated: boolean;
      success: boolean;
    }>;
    performanceMetrics: {
      processingTime: number;
      retryAttempts: number;
      recoveredFailures: number;
      finalSuccessRate: number;
    };
  };
}

export class ReliabilityEnhancedConverter {
  private baseConverter: ConversionMapping;
  private retryManager: SmartRetryManager;
  private partialFailureManager: PartialFailureManager;
  private failureAnalyzer: FailureAnalyzer;
  private gracefulDegradation: GracefulDegradation;
  private logger: Logger;

  constructor(
    baseConverter?: ConversionMapping,
    logger?: Logger
  ) {
    this.logger = logger || Logger.getInstance();
    this.baseConverter = baseConverter || new ConversionMapping();

    this.retryManager = new SmartRetryManager(this.logger);
    this.failureAnalyzer = new FailureAnalyzer(this.logger);
    this.partialFailureManager = new PartialFailureManager(this.retryManager, this.logger);
    this.gracefulDegradation = new GracefulDegradation(this.logger, this.baseConverter);
  }

  /**
   * Convert markdown elements with full reliability features
   */
  async convertToNotionWithReliability(
    elements: MarkdownElement[],
    config: Partial<ReliabilityConfig> = {}
  ): Promise<EnhancedConversionResult> {
    const startTime = Date.now();

    const mergedConfig: ReliabilityConfig = {
      enableRetry: true,
      enablePartialFailure: true,
      enableFailureAnalysis: true,
      enableGracefulDegradation: true,
      retryConfig: {
        maxAttempts: 3,
        baseDelayMs: 1000,
        backoffMultiplier: 2
      },
      partialFailureConfig: {
        continueOnError: true,
        maxConcurrent: 5,
        failureThreshold: 30
      },
      degradationConfig: {
        enableChunking: true,
        enableSimplification: true,
        enableFallbackFormats: true,
        maxChunkSize: 50000,
        performanceThresholds: {
          maxProcessingTime: 30000,
          maxMemoryUsage: 100 * 1024 * 1024,
          maxFileSize: 10 * 1024 * 1024
        }
      },
      ...config
    };

    this.logger.info('Starting reliability-enhanced conversion', {
      elementCount: elements.length,
      config: mergedConfig
    });

    let processedElements = elements;
    const appliedStrategies: string[] = [];
    const failureAnalyses: FailureAnalysis[] = [];
    const recoveryActions: Array<{ description: string; automated: boolean; success: boolean }> = [];
    let degradationLevel = DegradationLevel.NONE;
    let totalRetryAttempts = 0;
    let recoveredFailures = 0;

    try {
      // Step 1: Check if we need graceful degradation for large content
      if (mergedConfig.enableGracefulDegradation) {
        const contentSize = elements.reduce((sum, el) => sum + (el.content?.length || 0), 0);

        if (contentSize > mergedConfig.degradationConfig!.performanceThresholds!.maxFileSize!) {
          this.logger.info('Applying graceful degradation for large content', { contentSize });

          const degradationResult = await this.gracefulDegradation.simplifyComplexBlocks(
            elements,
            mergedConfig.degradationConfig
          );

          if (degradationResult.success) {
            processedElements = degradationResult.data!;
            degradationLevel = degradationResult.degradationLevel;
            appliedStrategies.push(...degradationResult.appliedStrategies);
          }
        }
      }

      // Step 2: Attempt conversion with partial failure tolerance
      let conversionResult: ConversionResult;

      if (mergedConfig.enablePartialFailure) {
        const partialResult = await this.partialFailureManager.processWithPartialSuccess(
          processedElements,
          async (element, index) => {
            const retryContext: RetryOperationContext = {
              operationId: `convert-element-${index}`,
              operationType: 'conversion',
              metadata: { elementType: element.type, index }
            };

            const failureContext: FailureOperationContext = {
              operationId: `convert-element-${index}`,
              operationType: 'conversion',
              timestamp: new Date(),
              environment: process.env.NODE_ENV || 'development',
              userContext: { elementType: element.type, index }
            };

            if (mergedConfig.enableRetry) {
              const retryResult = await this.retryManager.executeWithRetry(
                () => this.convertSingleElement(element),
                retryContext,
                mergedConfig.retryConfig
              );

              totalRetryAttempts += retryResult.attempts - 1; // Subtract initial attempt

              if (retryResult.success) {
                return { success: true, data: retryResult.result };
              } else {
                if (mergedConfig.enableFailureAnalysis) {
                  const analysis = this.failureAnalyzer.analyzeFailure(
                    retryResult.error!,
                    failureContext
                  );
                  failureAnalyses.push(analysis);
                }
                return {
                  success: false,
                  error: retryResult.error?.message || 'Conversion failed'
                };
              }
            } else {
              try {
                const result = await this.convertSingleElement(element);
                return { success: true, data: result };
              } catch (error) {
                if (mergedConfig.enableFailureAnalysis) {
                  const analysis = this.failureAnalyzer.analyzeFailure(
                    error as Error,
                    failureContext
                  );
                  failureAnalyses.push(analysis);
                }
                return {
                  success: false,
                  error: error instanceof Error ? error.message : 'Conversion failed'
                };
              }
            }
          },
          mergedConfig.partialFailureConfig
        );

        appliedStrategies.push(...partialResult.recoveryActions.map(a => a.type));

        // Convert partial results to ConversionResult format
        const successfulBlocks = partialResult.results
          .filter(r => r.success)
          .map(r => r.data);

        const errors: ConversionError[] = partialResult.results
          .filter(r => !r.success)
          .map((r, index) => ({
            type: 'conversion_error',
            message: r.error || 'Unknown error',
            lineNumber: r.originalItem.metadata?.lineNumber,
            element: r.originalItem,
            severity: 'error' as const
          }));

        recoveredFailures = partialResult.results.filter(r => r.attempts > 1 && r.success).length;

        conversionResult = {
          success: partialResult.overallSuccess,
          notionBlocks: successfulBlocks,
          errors,
          warnings: [],
          statistics: {
            totalElements: partialResult.totalCount,
            converted: partialResult.successCount,
            skipped: 0,
            failed: partialResult.failureCount
          }
        };

        // Attempt recovery for failed elements
        if (errors.length > 0 && mergedConfig.enableGracefulDegradation) {
          this.logger.info('Attempting fallback format conversion for failed elements', {
            failedCount: errors.length
          });

          const failedElements = errors.map(e => e.element).filter(Boolean) as MarkdownElement[];
          const fallbackResult = await this.gracefulDegradation.convertToFallbackFormat(
            failedElements,
            errors
          );

          if (fallbackResult.success) {
            // Re-attempt conversion of fallback elements
            const fallbackBlocks = await Promise.allSettled(
              fallbackResult.data!.map(element => this.convertSingleElement(element))
            );

            const additionalSuccesses = fallbackBlocks
              .filter(result => result.status === 'fulfilled')
              .map(result => (result as PromiseFulfilledResult<any>).value);

            conversionResult.notionBlocks.push(...additionalSuccesses);
            conversionResult.statistics.converted += additionalSuccesses.length;
            conversionResult.statistics.failed -= additionalSuccesses.length;

            appliedStrategies.push(...fallbackResult.appliedStrategies);
            degradationLevel = this.gracefulDegradation.getHigherDegradationLevel(degradationLevel, fallbackResult.degradationLevel);

            recoveryActions.push({
              description: `Converted ${additionalSuccesses.length} failed elements to fallback formats`,
              automated: true,
              success: additionalSuccesses.length > 0
            });

            recoveredFailures += additionalSuccesses.length;
          }
        }

      } else {
        // Standard conversion without partial failure handling
        conversionResult = this.baseConverter.convertToNotion(processedElements);
      }

      const processingTime = Date.now() - startTime;
      const finalSuccessRate = conversionResult.statistics.totalElements > 0
        ? (conversionResult.statistics.converted / conversionResult.statistics.totalElements) * 100
        : 100;

      // Calculate overall reliability score
      const overallReliability = this.calculateReliabilityScore(
        finalSuccessRate,
        totalRetryAttempts,
        recoveredFailures,
        degradationLevel,
        processingTime
      );

      const result: EnhancedConversionResult = {
        ...conversionResult,
        reliability: {
          overallReliability,
          degradationLevel,
          appliedStrategies: [...new Set(appliedStrategies)],
          failureAnalyses,
          recoveryActions,
          performanceMetrics: {
            processingTime,
            retryAttempts: totalRetryAttempts,
            recoveredFailures,
            finalSuccessRate
          }
        }
      };

      this.logger.info('Reliability-enhanced conversion completed', {
        success: result.success,
        reliability: result.reliability.overallReliability,
        degradationLevel,
        strategiesUsed: appliedStrategies.length,
        recoveredFailures
      });

      return result;

    } catch (error) {
      this.logger.error('Reliability-enhanced conversion failed completely', error as Error);

      // Emergency fallback
      const emergencyResult: EnhancedConversionResult = {
        success: false,
        notionBlocks: [],
        errors: [{
          type: 'system_error',
          message: `Complete conversion failure: ${error instanceof Error ? error.message : 'Unknown error'}`,
          severity: 'error' as const
        }],
        warnings: [],
        statistics: {
          totalElements: elements.length,
          converted: 0,
          skipped: 0,
          failed: elements.length
        },
        reliability: {
          overallReliability: 0,
          degradationLevel: DegradationLevel.EMERGENCY,
          appliedStrategies: ['emergency_fallback'],
          failureAnalyses,
          recoveryActions: [{
            description: 'Emergency fallback - conversion completely failed',
            automated: true,
            success: false
          }],
          performanceMetrics: {
            processingTime: Date.now() - startTime,
            retryAttempts: totalRetryAttempts,
            recoveredFailures,
            finalSuccessRate: 0
          }
        }
      };

      return emergencyResult;
    }
  }

  /**
   * Convert single element (wrapper for base converter)
   */
  private async convertSingleElement(element: MarkdownElement): Promise<any> {
    // Use the base converter's method for single element conversion
    const result = this.baseConverter.convertToNotion([element]);

    if (result.errors.length > 0) {
      throw new Error(result.errors[0].message);
    }

    return result.notionBlocks[0];
  }

  /**
   * Calculate overall reliability score
   */
  private calculateReliabilityScore(
    successRate: number,
    retryAttempts: number,
    recoveredFailures: number,
    degradationLevel: DegradationLevel,
    processingTime: number
  ): number {
    let score = successRate; // Base score from success rate

    // Bonus for recovery capabilities
    if (recoveredFailures > 0) {
      score += Math.min(10, recoveredFailures * 2); // Up to 10 bonus points
    }

    // Penalty for excessive retries
    const retryPenalty = Math.min(15, retryAttempts * 2);
    score -= retryPenalty;

    // Penalty for degradation
    const degradationPenalty = {
      [DegradationLevel.NONE]: 0,
      [DegradationLevel.MINOR]: 2,
      [DegradationLevel.MODERATE]: 5,
      [DegradationLevel.AGGRESSIVE]: 10,
      [DegradationLevel.EMERGENCY]: 20
    }[degradationLevel];
    score -= degradationPenalty;

    // Small penalty for slow processing (over 30 seconds)
    if (processingTime > 30000) {
      score -= Math.min(10, (processingTime - 30000) / 5000);
    }

    return Math.max(0, Math.min(100, Math.round(score)));
  }

  /**
   * Get current reliability statistics
   */
  getReliabilityStats(): {
    retryStats: Record<string, { failures: number; circuitBreakerOpen: boolean }>;
    cacheStats: { size: number; hitRate: number };
  } {
    return {
      retryStats: this.retryManager.getFailureStats(),
      cacheStats: {
        size: 0, // Would implement cache size tracking
        hitRate: 0 // Would implement hit rate tracking
      }
    };
  }

  /**
   * Reset all reliability statistics
   */
  resetReliabilityStats(): void {
    this.retryManager.resetAll();
    this.logger.info('Reliability statistics reset');
  }
}