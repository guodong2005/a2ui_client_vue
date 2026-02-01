import type { A2UITransportStream, SimpleMessage, StreamProgress } from './types';
import { SurfaceManager } from './surfaceManager';

interface MockStreamOptions {
  url: string;
  gapSeconds: number;
  surfaceId?: number;
  stream: A2UITransportStream;
  shouldContinue?: () => boolean;
}

interface ProgressState {
  receivedComponents: number;
}

const progressBySurface = new Map<number, ProgressState>();

export async function simulateStreamingFromJsonl(options: MockStreamOptions): Promise<void> {
  const { url, gapSeconds, stream, shouldContinue, surfaceId } = options;
  const activeSurfaceId = surfaceId ?? SurfaceManager.defaultSurfaceId;
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load mock JSONL: ${response.status}`);
    }
    const text = await response.text();
    const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);

    for (const rawLine of lines) {
      const line = rawLine.trim();
      await delay(gapSeconds * 1000);

      if (shouldContinue && !shouldContinue()) {
        return;
      }

      const message = safeParseMessage(line);
      if (!message) {
        continue;
      }

      if (shouldContinue && !shouldContinue()) {
        return;
      }

      if (message.surfaceId === undefined || message.surfaceId === null) {
        message.surfaceId = activeSurfaceId;
      }
      SurfaceManager.processSimpleMessage(message);
      const progress = updateProgress(activeSurfaceId);
      stream.onMessage?.(message, progress);
    }

    SurfaceManager.completeStreaming(activeSurfaceId);
    progressBySurface.delete(activeSurfaceId);
    stream.onComplete?.(activeSurfaceId);
  } catch (error) {
    progressBySurface.delete(activeSurfaceId);
    stream.onError?.(error as Error);
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function safeParseMessage(line: string): SimpleMessage | null {
  try {
    return JSON.parse(line) as SimpleMessage;
  } catch (error) {
    console.error('[A2UI] Failed to parse JSONL line', error, line);
    return null;
  }
}

function updateProgress(surfaceId: number): StreamProgress {
  let progress = progressBySurface.get(surfaceId);
  if (!progress) {
    progress = { receivedComponents: 0 };
    progressBySurface.set(surfaceId, progress);
  }

  progress.receivedComponents += 1;

  return {
    surfaceId,
    totalComponents: progress.receivedComponents,
    receivedComponents: progress.receivedComponents,
    isComplete: false
  };
}
