export type A2UIValueType =
  | string
  | number
  | boolean
  | null
  | undefined
  | A2UIValueType[]
  | Record<string, A2UIValueType>;

export interface SimpleUpdateMessage {
  surfaceId?: number;
  id: string;
  type: string;
  props?: Record<string, A2UIValueType>;
  children?: string[];
}

export type SimpleMessage = SimpleUpdateMessage;

export interface A2UIV09Component {
  id: string;
  component?: string;
  type?: string;
  weight?: number;
  parent?: string;
  extraProperties?: Record<string, A2UIValueType>;
  children?: A2UIValueType;
  child?: A2UIValueType;
  text?: A2UIValueType;
  content?: A2UIValueType;
  justify?: A2UIValueType;
  align?: A2UIValueType;
  space?: A2UIValueType;
  padding?: A2UIValueType;
  action?: A2UIValueType;
  onPress?: A2UIValueType;
  sourceComponentId?: A2UIValueType;
  tabs?: A2UIValueType;
}

export interface CreateSurfaceMessage {
  createSurface: {
    surfaceId: number;
    catalogId: string;
    components?: A2UIV09Component[];
  };
}

export interface UpdateComponentsMessage {
  updateComponents: {
    surfaceId?: number;
    components: A2UIV09Component[];
  };
}

export interface DataUpdate {
  path: string;
  value?: A2UIValueType;
  hlc: string;
  pos?: string;
}

export interface UpdateDataModelMessage {
  updateDataModel: {
    surfaceId: number;
    actorId: string;
    updates: DataUpdate[];
    versions: Record<string, string>;
  };
}

export interface DeleteSurfaceMessage {
  deleteSurface: {
    surfaceId: number;
  };
}

export interface WatchDataModelMessage {
  watchDataModel: {
    surfaceId: number;
    configurations: Array<{
      path: string;
      mode: 'onAction' | 'onChanged';
      timeoutMs?: number;
    }>;
  };
}

export type A2UIV09ServerMessage =
  | CreateSurfaceMessage
  | UpdateComponentsMessage
  | UpdateDataModelMessage
  | DeleteSurfaceMessage
  | WatchDataModelMessage;

export interface ClientErrorMessage {
  error: {
    code: string;
    surfaceId: number;
    path: string;
    message: string;
  };
}

export interface StreamProgress {
  surfaceId: number;
  totalComponents: number;
  receivedComponents: number;
  isComplete: boolean;
}

export interface SurfaceData {
  id?: number;
  components?: A2UIV09Component[];
  rootComponentIds?: string[];
  dataModel?: Record<string, A2UIValueType>;
  lastUpdate?: number;
}

export interface DataBindingContext {
  dataModel: Record<string, A2UIValueType>;
  updateData: (path: string, value: A2UIValueType) => void;
}

export interface A2UITransportStream {
  onMessage?: (message: SimpleMessage, progress: StreamProgress) => void;
  onComplete?: (surfaceId: number) => void;
  onError?: (error: Error) => void;
}
