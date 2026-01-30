import type { A2UIValueType, DataBindingContext } from './types';
import type { VNodeChild } from 'vue';

export interface BuilderContext {
  surfaceId?: string;
  dataBindingContext?: DataBindingContext;
  onEvent?: (eventId: string, payload?: A2UIValueType) => void;
  renderChildren?: (childIds: string[]) => VNodeChild[];
}

export type ComponentBuilder = (
  props: Record<string, A2UIValueType>,
  context: BuilderContext
) => VNodeChild;

export interface CatalogItem {
  type: string;
  componentBuilder: ComponentBuilder;
}

export class Catalog {
  private static items = new Map<string, CatalogItem>();

  static register(item: CatalogItem): void {
    if (!item || typeof item !== 'object') {
      console.error('Catalog: invalid item', item);
      return;
    }
    if (!item.type || typeof item.type !== 'string') {
      console.error('Catalog: invalid component type', item.type);
      return;
    }

    const normalizedType = item.type.toLowerCase();
    if (item.type !== normalizedType) {
      console.warn(`Component type ${item.type} normalized to ${normalizedType}`);
    }

    if (Catalog.items.has(normalizedType)) {
      console.warn(`Component type ${normalizedType} already registered; overwriting`);
    }

    Catalog.items.set(normalizedType, {
      type: normalizedType,
      componentBuilder: item.componentBuilder
    });
  }

  static get(type: string): CatalogItem | undefined {
    if (!type || typeof type !== 'string') {
      console.error('Catalog get: invalid component type', type);
      return undefined;
    }
    return Catalog.items.get(type.toLowerCase());
  }

  static getAllTypes(): string[] {
    return Array.from(Catalog.items.keys());
  }

  static clear(): void {
    Catalog.items.clear();
  }
}
