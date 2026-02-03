import type {
  A2UIV09ServerMessage,
  CreateSurfaceMessage,
  UpdateComponentsMessage,
  UpdateDataModelMessage,
  DeleteSurfaceMessage,
  WatchDataModelMessage
} from './types';

export function isCreateSurface(msg: A2UIV09ServerMessage): msg is CreateSurfaceMessage {
  return (
    (msg as CreateSurfaceMessage).createSurface !== undefined &&
    typeof (msg as CreateSurfaceMessage).createSurface.surfaceId === 'number'
  );
}

export function isUpdateComponents(msg: A2UIV09ServerMessage): msg is UpdateComponentsMessage {
  return (
    (msg as UpdateComponentsMessage).updateComponents !== undefined
  );
}

export function isUpdateDataModel(msg: A2UIV09ServerMessage): msg is UpdateDataModelMessage {
  return (
    (msg as UpdateDataModelMessage).updateDataModel !== undefined &&
    typeof (msg as UpdateDataModelMessage).updateDataModel.surfaceId === 'number'
  );
}

export function isDeleteSurface(msg: A2UIV09ServerMessage): msg is DeleteSurfaceMessage {
  return (
    (msg as DeleteSurfaceMessage).deleteSurface !== undefined &&
    typeof (msg as DeleteSurfaceMessage).deleteSurface.surfaceId === 'number'
  );
}

export function isWatchDataModel(msg: A2UIV09ServerMessage): msg is WatchDataModelMessage {
  return (
    (msg as WatchDataModelMessage).watchDataModel !== undefined &&
    typeof (msg as WatchDataModelMessage).watchDataModel.surfaceId === 'number'
  );
}
