/**
 * Notion Adapter Factory
 *
 * Central factory for creating Notion SDK adapters.
 * This makes it easy to add support for new SDKs in the future.
 */

import type {
  INotionAdapter,
  INotionAdapterFactory,
  NotionAdapterOptions
} from '../core/interfaces/notion-adapter.js';

import { NotionOfficialAdapterFactory } from './notion-official/index.js';

// Registry of available adapter factories
const adapterFactories: Map<string, INotionAdapterFactory> = new Map([
  ['notion-official', new NotionOfficialAdapterFactory()],
  ['default', new NotionOfficialAdapterFactory()] // Default adapter
]);

/**
 * Create a Notion adapter instance
 */
export function createNotionAdapter(
  adapterName: string = 'default',
  options: NotionAdapterOptions
): INotionAdapter {
  const factory = adapterFactories.get(adapterName);

  if (!factory) {
    const availableAdapters = Array.from(adapterFactories.keys()).join(', ');
    throw new Error(
      `Unknown Notion adapter: "${adapterName}". Available adapters: ${availableAdapters}`
    );
  }

  return factory.createAdapter(options);
}

/**
 * Register a new adapter factory
 */
export function registerAdapterFactory(name: string, factory: INotionAdapterFactory): void {
  adapterFactories.set(name, factory);
}

/**
 * Get list of available adapters
 */
export function getAvailableAdapters(): string[] {
  return Array.from(adapterFactories.keys()).filter(name => name !== 'default');
}

/**
 * Get adapter info
 */
export function getAdapterInfo(adapterName: string): {
  name: string;
  supportedVersions: string[];
} | null {
  const factory = adapterFactories.get(adapterName);
  if (!factory) return null;

  return {
    name: factory.getAdapterName(),
    supportedVersions: factory.getSupportedVersions()
  };
}