import type {
  A2UIV09Component,
  A2UIV09ServerMessage,
  A2UIValueType,
  ClientErrorMessage,
  SimpleMessage,
  SimpleNode,
  StreamProgress,
  SurfaceData
} from './types';
import {
  isCreateSurface,
  isDeleteSurface,
  isUpdateComponents,
  isUpdateDataModel,
  isWatchDataModel
} from './typeGuards';

export type ClientErrorCallback = (message: ClientErrorMessage) => void;
export type StreamProgressCallback = (progress: StreamProgress) => void;

interface ComponentProps {
  children?: A2UIValueType;
  child?: A2UIValueType;
  text?: A2UIValueType;
  content?: A2UIValueType;
  justify?: A2UIValueType;
  align?: A2UIValueType;
  justifyContent?: A2UIValueType;
  alignItems?: A2UIValueType;
  action?: A2UIValueType;
  onPress?: A2UIValueType;
  sourceComponentId?: A2UIValueType;
}

interface ActionPayload {
  name?: A2UIValueType;
}

export class SurfaceManager {
  static readonly defaultSurfaceId = 0;
  private static surfaces = new Map<number, SurfaceData>();
  private static clientErrorCallbacks: ClientErrorCallback[] = [];
  private static streamProgressCallbacks = new Map<number, StreamProgressCallback[]>();
  private static componentBuffers = new Map<number, A2UIV09Component[]>();
  private static componentMaps = new Map<number, Map<string, A2UIV09Component>>();
  private static componentOrder = new Map<number, string[]>();
  private static streamingActive = new Map<number, boolean>();
  private static lastSurfaceIdFromStream: number | null = null;
  private static buttonVariantOverrides = new Map<string, string>();

  static onClientError(callback: ClientErrorCallback): void {
    if (typeof callback !== 'function') {
      console.error('SurfaceManager: invalid error callback', callback);
      return;
    }
    SurfaceManager.clientErrorCallbacks.push(callback);
  }

  static reportClientError(message: ClientErrorMessage): void {
    if (!message || !message.error) {
      console.error('SurfaceManager: invalid client error message', message);
      return;
    }
    for (const callback of SurfaceManager.clientErrorCallbacks) {
      try {
        callback(message);
      } catch (error) {
        console.error('SurfaceManager: client error callback failed', error);
      }
    }
  }

  static createSurface(surfaceId: number, initialData: SurfaceData): void {
    if (surfaceId === null || surfaceId === undefined || typeof surfaceId !== 'number') {
      console.error('SurfaceManager: invalid surfaceId', surfaceId);
      return;
    }
    SurfaceManager.surfaces.set(surfaceId, initialData);
    SurfaceManager.componentMaps.set(surfaceId, new Map());
    SurfaceManager.componentOrder.set(surfaceId, []);
    SurfaceManager.streamingActive.set(surfaceId, false);

    if (initialData.components && initialData.components.length > 0) {
      SurfaceManager.applyComponents(surfaceId, initialData.components);
    }
  }

  static ensureDefaultSurface(): void {
    if (!SurfaceManager.getSurface(SurfaceManager.defaultSurfaceId)) {
      SurfaceManager.createSurface(SurfaceManager.defaultSurfaceId, {
        id: SurfaceManager.defaultSurfaceId,
        components: [],
        dataModel: {},
        lastUpdate: Date.now()
      });
    }
  }

  static getSurface(surfaceId: number): SurfaceData | null {
    if (surfaceId === null || surfaceId === undefined || typeof surfaceId !== 'number') {
      return null;
    }
    return SurfaceManager.surfaces.get(surfaceId) || null;
  }

  static resetSurface(surfaceId: number, dataModel: Record<string, A2UIValueType> = {}): void {
    if (surfaceId === null || surfaceId === undefined || typeof surfaceId !== 'number') {
      console.error('SurfaceManager: invalid surfaceId', surfaceId);
      return;
    }
    const surface = SurfaceManager.surfaces.get(surfaceId);
    if (!surface) {
      console.error(`Surface ${surfaceId} does not exist`);
      return;
    }
    SurfaceManager.componentMaps.set(surfaceId, new Map());
    SurfaceManager.componentOrder.set(surfaceId, []);
    SurfaceManager.componentBuffers.set(surfaceId, []);
    SurfaceManager.streamingActive.set(surfaceId, false);
    surface.components = [];
    surface.rootComponentIds = [];
    surface.dataModel = { ...dataModel };
    surface.lastUpdate = Date.now();
  }

  static replaceSurface(surfaceId: number, surfaceData: SurfaceData): void {
    if (surfaceId === null || surfaceId === undefined || typeof surfaceId !== 'number') {
      console.error('SurfaceManager: invalid surfaceId', surfaceId);
      return;
    }
    if (!surfaceData || typeof surfaceData !== 'object') {
      console.error('SurfaceManager: invalid surface data', surfaceData);
      return;
    }
    if (!SurfaceManager.surfaces.has(surfaceId)) {
      SurfaceManager.surfaces.set(surfaceId, { id: surfaceId, components: [] });
    }
    SurfaceManager.componentMaps.set(surfaceId, new Map());
    SurfaceManager.componentOrder.set(surfaceId, []);
    SurfaceManager.componentBuffers.set(surfaceId, []);
    SurfaceManager.streamingActive.set(surfaceId, false);

    const components = Array.isArray(surfaceData.components) ? surfaceData.components : [];
    if (components.length > 0) {
      SurfaceManager.applyComponents(surfaceId, components);
    } else {
      const surface = SurfaceManager.surfaces.get(surfaceId);
      if (surface) {
        surface.components = [];
        surface.rootComponentIds = [];
      }
    }
    const surface = SurfaceManager.surfaces.get(surfaceId);
    if (surface) {
      surface.dataModel = surfaceData.dataModel ? { ...surfaceData.dataModel } : {};
      surface.lastUpdate = Date.now();
    }
  }

  static getRootComponentIds(surfaceId: number): string[] {
    const surface = SurfaceManager.getSurface(surfaceId);
    if (!surface?.rootComponentIds) {
      return [];
    }
    return [...surface.rootComponentIds];
  }

  static getComponentById(surfaceId: number, componentId: string): A2UIV09Component | null {
    if (surfaceId === null || surfaceId === undefined || typeof surfaceId !== 'number') {
      return null;
    }
    if (!componentId || typeof componentId !== 'string') {
      return null;
    }
    const componentMap = SurfaceManager.componentMaps.get(surfaceId);
    return componentMap?.get(componentId) || null;
  }

  static normalizeComponentType(componentType: string): string {
    if (!componentType || typeof componentType !== 'string') {
      return '';
    }
    return componentType.toLowerCase();
  }

  static getComponentProps(surfaceId: number, component: A2UIV09Component): Record<string, A2UIValueType> {
    const props = SurfaceManager.buildRawProps(component);
    const typedProps = props as ComponentProps;
    const type = SurfaceManager.normalizeComponentType(component.component ?? component.type ?? '');

    const hasChildProp = typedProps.children !== undefined || typedProps.child !== undefined;
    const childIds = SurfaceManager.collectChildIdsFromProps(typedProps);
    if (hasChildProp) {
      typedProps.children = childIds;
    }
    if (typedProps.child !== undefined) {
      typedProps.child = undefined;
    }
    if (component.id) {
      typedProps.componentId = component.id;
    }

    if (type === 'text') {
      const textVal = typedProps.text;
      if (typedProps.content === undefined && textVal !== undefined) {
        typedProps.content = typeof textVal === 'string' ? textVal : String(textVal);
      }
      if (typedProps.content !== undefined && typeof typedProps.content !== 'string') {
        typedProps.content = String(typedProps.content);
      }
    }

    if (type === 'row' || type === 'column') {
      const justifyVal = typedProps.justify;
      const alignVal = typedProps.align;
      if (typedProps.justifyContent === undefined && justifyVal !== undefined) {
        typedProps.justifyContent = justifyVal;
      }
      if (typedProps.alignItems === undefined && alignVal !== undefined) {
        typedProps.alignItems = alignVal;
      }

      if (childIds.length > 0) {
        const buttonChildren: A2UIV09Component[] = [];
        let allButtons = true;
        for (const childId of childIds) {
          const child = SurfaceManager.getComponentById(surfaceId, childId);
          if (!child) {
            allButtons = false;
            break;
          }
          const childType = SurfaceManager.normalizeComponentType(child.component ?? child.type ?? '');
          if (childType !== 'button') {
            allButtons = false;
            break;
          }
          buttonChildren.push(child);
        }

        if (allButtons && buttonChildren.length > 0) {
          const priorityMap: Record<string, number> = {
            primary: 0,
            secondary: 1,
            link: 2,
            text: 2,
            info: 3
          };
          const sortedChildIds = buttonChildren
            .map((child, index) => {
              const raw = SurfaceManager.buildRawProps(child) as Record<string, A2UIValueType>;
              const variantRaw = raw.variant;
              const variant =
                typeof variantRaw === 'string' && variantRaw.trim() ? variantRaw.trim().toLowerCase() : 'primary';
              const priority = priorityMap[variant] ?? 99;
              return { id: child.id, index, priority };
            })
            .sort((a, b) => (a.priority !== b.priority ? a.priority - b.priority : a.index - b.index))
            .map((item) => item.id)
            .filter((id): id is string => typeof id === 'string');

          if (sortedChildIds.length > 0) {
            typedProps.children = sortedChildIds;
            childIds.splice(0, childIds.length, ...sortedChildIds);
          }

          if (type === 'row') {
            (typedProps as Record<string, A2UIValueType>).__forceColumn = true;
          }
          const variants = ['primary', 'secondary', 'link'];
          buttonChildren.slice(0, variants.length).forEach((child, index) => {
            const raw = SurfaceManager.buildRawProps(child) as Record<string, A2UIValueType>;
            if (raw.variant === undefined || raw.variant === null || raw.variant === '') {
              SurfaceManager.buttonVariantOverrides.set(child.id, variants[index]);
            }
          });
        }
      }
    }

    if (type === 'button') {
      const actionVal = typedProps.action;
      if (
        typedProps.onPress === undefined &&
        actionVal &&
        typeof actionVal === 'object' &&
        !Array.isArray(actionVal)
      ) {
        const action = actionVal as ActionPayload;
        const name = action.name;
        if (typeof name === 'string') {
          typedProps.onPress = name;
        }
      }
      if (typedProps.text === undefined && typedProps.content !== undefined) {
        typedProps.text = typeof typedProps.content === 'string'
          ? typedProps.content
          : String(typedProps.content);
      }
      if (typedProps.sourceComponentId === undefined && component.id) {
        typedProps.sourceComponentId = component.id;
      }
      if (typedProps.text === undefined && childIds.length > 0) {
        const childComp = SurfaceManager.getComponentById(surfaceId, childIds[0]);
        if (childComp) {
          const childProps = SurfaceManager.buildRawProps(childComp);
          const childType = SurfaceManager.normalizeComponentType(childComp.component);
          if (childType === 'text') {
            const childData = childProps as ComponentProps;
            const childText = childData.text !== undefined ? childData.text : childData.content;
            if (childText !== undefined) {
              typedProps.text = typeof childText === 'string' ? childText : String(childText);
            }
          }
        }
      }
      if (typedProps.variant === undefined || typedProps.variant === null || typedProps.variant === '') {
        const override = SurfaceManager.buttonVariantOverrides.get(component.id ?? '');
        if (override) {
          typedProps.variant = override as A2UIValueType;
        }
      }
    }

    return props;
  }

  static processJsonlLine(line: string): boolean {
    if (!line || typeof line !== 'string') {
      console.error('[SurfaceManager] invalid JSONL line');
      return false;
    }
    try {
      const message = JSON.parse(line) as A2UIV09ServerMessage;
      if (!message || typeof message !== 'object') {
        console.error('[SurfaceManager] parsed message invalid');
        return false;
      }
      return SurfaceManager.processV09Message(message);
    } catch (error) {
      console.error('[SurfaceManager] JSONL parse failed:', error);
      return false;
    }
  }

  static onStreamProgress(surfaceId: number, callback: StreamProgressCallback): void {
    if (surfaceId === null || surfaceId === undefined || typeof surfaceId !== 'number') {
      console.error('SurfaceManager: invalid surfaceId', surfaceId);
      return;
    }
    if (typeof callback !== 'function') {
      console.error('SurfaceManager: invalid progress callback', callback);
      return;
    }
    if (!SurfaceManager.streamProgressCallbacks.has(surfaceId)) {
      SurfaceManager.streamProgressCallbacks.set(surfaceId, []);
    }
    SurfaceManager.streamProgressCallbacks.get(surfaceId)!.push(callback);
  }

  static removeStreamProgressCallback(surfaceId: number, callback: StreamProgressCallback): void {
    if (surfaceId === null || surfaceId === undefined || typeof surfaceId !== 'number') {
      return;
    }
    const callbacks = SurfaceManager.streamProgressCallbacks.get(surfaceId);
    if (callbacks) {
      const index = callbacks.indexOf(callback);
      if (index !== -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  static isStreamingActive(surfaceId: number): boolean {
    return SurfaceManager.streamingActive.get(surfaceId) ?? false;
  }

  static completeStreaming(surfaceId: number): void {
    SurfaceManager.streamingActive.set(surfaceId, false);
    SurfaceManager.notifyStreamProgress({
      surfaceId,
      totalComponents: SurfaceManager.componentBuffers.get(surfaceId)?.length || 0,
      receivedComponents: SurfaceManager.componentBuffers.get(surfaceId)?.length || 0,
      isComplete: true
    });
  }

  static processV09Message(message: A2UIV09ServerMessage): boolean {
    if (!message || typeof message !== 'object') {
      console.error('SurfaceManager: invalid v0.9 message');
      return false;
    }

    try {
      if (isCreateSurface(message)) {
        const surfaceId = message.createSurface.surfaceId ?? SurfaceManager.defaultSurfaceId;
        SurfaceManager.ensureDefaultSurface();
        SurfaceManager.lastSurfaceIdFromStream = surfaceId;
        if (!SurfaceManager.getSurface(surfaceId)) {
          SurfaceManager.createSurface(surfaceId, {
            id: surfaceId,
            components: [],
            dataModel: {},
            lastUpdate: Date.now()
          });
        }
        if (message.createSurface.components && message.createSurface.components.length > 0) {
          SurfaceManager.applyComponents(surfaceId, message.createSurface.components);
          SurfaceManager.attachParentChildren(surfaceId, message.createSurface.components);
        }
        return true;
      }

      if (isUpdateComponents(message)) {
        const surfaceId = message.updateComponents.surfaceId
          ?? SurfaceManager.lastSurfaceIdFromStream
          ?? SurfaceManager.defaultSurfaceId;
        if (surfaceId === null || surfaceId === undefined) {
          console.error('SurfaceManager: updateComponents missing surfaceId');
          return false;
        }
        if (!SurfaceManager.getSurface(surfaceId)) {
          SurfaceManager.createSurface(surfaceId, {
            id: surfaceId,
            components: [],
            dataModel: {},
            lastUpdate: Date.now()
          });
        }
        SurfaceManager.lastSurfaceIdFromStream = surfaceId;
        const components = message.updateComponents.components;
        SurfaceManager.streamingActive.set(surfaceId, true);

        const surface = SurfaceManager.getSurface(surfaceId);
        if (!surface) {
          console.error(`Surface ${surfaceId} does not exist`);
          return false;
        }

        let buffer = SurfaceManager.componentBuffers.get(surfaceId);
        if (!buffer) {
          buffer = [];
          SurfaceManager.componentBuffers.set(surfaceId, buffer);
        }

        for (const component of components) {
          buffer.push(component);
        }

        SurfaceManager.applyComponents(surfaceId, components);
        SurfaceManager.attachParentChildren(surfaceId, components);

        SurfaceManager.notifyStreamProgress({
          surfaceId,
          totalComponents: buffer.length,
          receivedComponents: buffer.length,
          isComplete: false
        });
        return true;
      }

      if (isUpdateDataModel(message)) {
        const surfaceId = message.updateDataModel.surfaceId ?? SurfaceManager.defaultSurfaceId;
        const updates = message.updateDataModel.updates;

        const dataMap: Record<string, A2UIValueType> = {};
        for (const update of updates) {
          dataMap[update.path] = update.value as A2UIValueType;
        }

        if (!SurfaceManager.getSurface(surfaceId)) {
          SurfaceManager.createSurface(surfaceId, {
            id: surfaceId,
            components: [],
            dataModel: {},
            lastUpdate: Date.now()
          });
        }
        return SurfaceManager.updateSurfaceData(surfaceId, dataMap);
      }

      if (isDeleteSurface(message)) {
        const surfaceId = message.deleteSurface.surfaceId ?? SurfaceManager.defaultSurfaceId;
        SurfaceManager.componentBuffers.delete(surfaceId);
        SurfaceManager.streamingActive.delete(surfaceId);
        SurfaceManager.streamProgressCallbacks.delete(surfaceId);
        return SurfaceManager.removeSurface(surfaceId);
      }

      if (isWatchDataModel(message)) {
        return true;
      }

      console.warn('SurfaceManager: unknown A2UI v0.9 message type');
      return false;
    } catch (error) {
      console.error('SurfaceManager: failed to handle v0.9 message:', error);
      return false;
    }
  }

  static processSimpleMessage(message: SimpleMessage): boolean {
    if (!message || typeof message !== 'object') {
      console.error('SurfaceManager: invalid simple message');
      return false;
    }

    const surfaceId = message.surfaceId ?? SurfaceManager.defaultSurfaceId;
    if (!SurfaceManager.getSurface(surfaceId)) {
      SurfaceManager.createSurface(surfaceId, {
        id: surfaceId,
        components: [],
        dataModel: {},
        lastUpdate: Date.now()
      });
    }

    const updated = SurfaceManager.applySimpleUpdate(surfaceId, message, message.children);
    if (updated) {
      const componentCount = SurfaceManager.componentMaps.get(surfaceId)?.size ?? 0;
      SurfaceManager.notifyStreamProgress({
        surfaceId,
        totalComponents: componentCount,
        receivedComponents: componentCount,
        isComplete: false
      });
    }
    return updated;
  }

  private static ensureComponentIndex(surfaceId: number): void {
    if (!SurfaceManager.componentMaps.has(surfaceId)) {
      SurfaceManager.componentMaps.set(surfaceId, new Map());
    }
    if (!SurfaceManager.componentOrder.has(surfaceId)) {
      SurfaceManager.componentOrder.set(surfaceId, []);
    }
  }

  private static applyComponents(surfaceId: number, components: A2UIV09Component[]): void {
    SurfaceManager.ensureComponentIndex(surfaceId);
    const componentMap = SurfaceManager.componentMaps.get(surfaceId)!;
    const order = SurfaceManager.componentOrder.get(surfaceId)!;
    for (const comp of components) {
      if (!comp || typeof comp.id !== 'string') {
        continue;
      }
      if (!comp.component && comp.type) {
        comp.component = comp.type;
      }
      const existing = componentMap.get(comp.id);
      const merged: A2UIV09Component = existing
        ? {
          ...existing,
          ...comp,
          component: comp.component || comp.type || existing.component || existing.type,
          type: comp.type || existing.type,
          parent: comp.parent ?? existing.parent,
          children: comp.children ?? existing.children,
          extraProperties: {
            ...(existing.extraProperties ?? {}),
            ...(comp.extraProperties ?? {})
          }
        }
        : comp;
      if (!componentMap.has(comp.id)) {
        order.push(comp.id);
      }
      componentMap.set(comp.id, merged);
    }
    const surface = SurfaceManager.surfaces.get(surfaceId);
    if (surface) {
      surface.components = Array.from(componentMap.values());
      surface.rootComponentIds = SurfaceManager.computeRootComponentIds(componentMap, order);
      surface.lastUpdate = Date.now();
    }
  }

  private static applySimpleUpdate(
    surfaceId: number,
    node: SimpleMessage,
    children?: string[]
  ): boolean {
    if (!node || typeof node !== 'object') {
      console.error('SurfaceManager: invalid node update', node);
      return false;
    }
    if (!node.id || typeof node.id !== 'string') {
      console.error('SurfaceManager: node missing id', node);
      return false;
    }
    if (!node.type || typeof node.type !== 'string' || node.type.trim().length === 0) {
      console.error('SurfaceManager: node missing type', node);
      return false;
    }

    SurfaceManager.ensureComponentIndex(surfaceId);
    const componentMap = SurfaceManager.componentMaps.get(surfaceId)!;
    const existing = componentMap.get(node.id);
    const component: A2UIV09Component = existing ? { ...existing } : { id: node.id };
    component.component = node.type;

    const nodeRecord = node as Record<string, A2UIValueType>;
    const extraFromNode: Record<string, A2UIValueType> = {};
    for (const [key, value] of Object.entries(nodeRecord)) {
      if (key === 'id' || key === 'type' || key === 'props' || key === 'children') {
        continue;
      }
      if (value !== undefined) {
        extraFromNode[key] = value;
      }
    }

    if (node.props !== undefined) {
      component.extraProperties = {
        ...extraFromNode,
        ...node.props
      };
    } else if (Object.keys(extraFromNode).length > 0) {
      component.extraProperties = { ...extraFromNode };
    } else if (existing?.extraProperties) {
      component.extraProperties = { ...existing.extraProperties };
    }

    if (Array.isArray(children)) {
      component.children = [...children];
    }

    SurfaceManager.applyComponents(surfaceId, [component]);
    return true;
  }

  private static computeRootComponentIds(
    componentMap: Map<string, A2UIV09Component>,
    order: string[]
  ): string[] {
    const referenced = new Set<string>();
    const components = Array.from(componentMap.values());
    for (const comp of components) {
      const rawProps = SurfaceManager.buildRawProps(comp) as ComponentProps;
      const childIds = SurfaceManager.collectChildIdsFromProps(rawProps);
      for (const childId of childIds) {
        referenced.add(childId);
      }
      if (typeof comp.parent === 'string' && comp.parent.length > 0) {
        referenced.add(comp.id);
      }
    }

    const roots: string[] = [];
    const orderedIds = order.length > 0 ? order : Array.from(componentMap.keys());
    for (const id of orderedIds) {
      if (componentMap.has(id) && !referenced.has(id)) {
        roots.push(id);
      }
    }
    return roots;
  }

  private static buildRawProps(component: A2UIV09Component): Record<string, A2UIValueType> {
    const propEntries: Array<[string, A2UIValueType]> = [];
    const extraProps = component.extraProperties;
    if (extraProps && typeof extraProps === 'object' && !Array.isArray(extraProps)) {
      const entries = Object.entries(extraProps as Record<string, A2UIValueType>);
      for (const entry of entries) {
        propEntries.push(entry as [string, A2UIValueType]);
      }
    }

    const fields: Array<keyof A2UIV09Component> = [
      'children',
      'child',
      'text',
      'content',
      'justify',
      'align',
      'space',
      'padding',
      'action',
      'onPress',
      'sourceComponentId',
      'tabs'
    ];

    for (const field of fields) {
      const value = component[field];
      if (value !== undefined) {
        propEntries.push([field, value as A2UIValueType]);
      }
    }

    const props: Record<string, A2UIValueType> = {};
    for (const [key, value] of propEntries) {
      props[key] = value;
    }
    return props;
  }

  private static attachParentChildren(surfaceId: number, components: A2UIV09Component[]): void {
    const componentMap = SurfaceManager.componentMaps.get(surfaceId);
    if (!componentMap) {
      return;
    }

    for (const comp of components) {
      if (!comp || typeof comp.id !== 'string') {
        continue;
      }
      const parentId = comp.parent;
      if (!parentId || typeof parentId !== 'string') {
        continue;
      }
      const parent = componentMap.get(parentId);
      if (!parent) {
        continue;
      }
      const existingChildren = Array.isArray(parent.children)
        ? (parent.children as A2UIValueType[])
        : parent.children !== undefined
          ? [parent.children]
          : [];
      if (!existingChildren.includes(comp.id)) {
        existingChildren.push(comp.id);
      }
      parent.children = existingChildren;
      componentMap.set(parentId, parent);
    }
  }

  private static collectChildIdsFromProps(props: ComponentProps): string[] {
    const ids: string[] = [];
    const seen = new Set<string>();
    const pushId = (val: A2UIValueType): void => {
      if (typeof val !== 'string' || val.length === 0) {
        return;
      }
      if (seen.has(val)) {
        return;
      }
      seen.add(val);
      ids.push(val);
    };

    const childrenVal = props.children;
    if (Array.isArray(childrenVal)) {
      for (const child of childrenVal as A2UIValueType[]) {
        pushId(child);
      }
    } else if (childrenVal !== undefined) {
      pushId(childrenVal);
    }

    const childVal = props.child;
    if (childVal !== undefined) {
      pushId(childVal);
    }

    const tabsVal = (props as Record<string, A2UIValueType>).tabs;
    if (Array.isArray(tabsVal)) {
      for (const tabItem of tabsVal as A2UIValueType[]) {
        if (!tabItem || typeof tabItem !== 'object') {
          continue;
        }
        const tabRecord = tabItem as Record<string, A2UIValueType>;
        if (tabRecord.child !== undefined) {
          pushId(tabRecord.child);
        }
        const tabChildren = tabRecord.children;
        if (Array.isArray(tabChildren)) {
          for (const child of tabChildren as A2UIValueType[]) {
            pushId(child);
          }
        }
      }
    }

    return ids;
  }

  private static notifyStreamProgress(progress: StreamProgress): void {
    const callbacks = SurfaceManager.streamProgressCallbacks.get(progress.surfaceId);
    if (callbacks) {
      for (const callback of callbacks) {
        try {
          callback(progress);
        } catch (error) {
          console.error('SurfaceManager: progress callback failed', error);
        }
      }
    }
  }

  private static updateSurfaceData(surfaceId: number, data: Record<string, A2UIValueType>): boolean {
    if (surfaceId === null || surfaceId === undefined || typeof surfaceId !== 'number') {
      console.error('SurfaceManager: invalid surfaceId', surfaceId);
      return false;
    }
    if (!data || typeof data !== 'object') {
      console.error('SurfaceManager: invalid data payload', data);
      return false;
    }

    const surface = SurfaceManager.surfaces.get(surfaceId);
    if (!surface) {
      console.error(`Surface ${surfaceId} does not exist`);
      return false;
    }

    if (!surface.dataModel) {
      surface.dataModel = {};
    }
    for (const [key, value] of Object.entries(data)) {
      surface.dataModel[key] = value;
    }
    surface.lastUpdate = Date.now();
    return true;
  }

  static updateSurfaceDataModel(surfaceId: number, data: Record<string, A2UIValueType>): boolean {
    return SurfaceManager.updateSurfaceData(surfaceId, data);
  }

  private static removeSurface(surfaceId: number): boolean {
    if (!SurfaceManager.surfaces.has(surfaceId)) {
      return false;
    }
    SurfaceManager.surfaces.delete(surfaceId);
    SurfaceManager.componentMaps.delete(surfaceId);
    SurfaceManager.componentOrder.delete(surfaceId);
    SurfaceManager.componentBuffers.delete(surfaceId);
    SurfaceManager.streamingActive.delete(surfaceId);
    return true;
  }
}
