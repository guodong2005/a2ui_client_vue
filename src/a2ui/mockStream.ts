import type { A2UITransportStream, A2UIV09ServerMessage, StreamProgress } from './types';
import { SurfaceManager } from './surfaceManager';
import { isUpdateComponents } from './typeGuards';

interface MockStreamOptions {
  url: string;
  surfaceId: string;
  gapSeconds: number;
  stream: A2UITransportStream;
  shouldContinue?: () => boolean;
}

interface ProgressState {
  receivedComponents: number;
}

const progressBySurface = new Map<string, ProgressState>();

export async function simulateStreamingFromJsonl(options: MockStreamOptions): Promise<void> {
  const { url, surfaceId, gapSeconds, stream, shouldContinue } = options;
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

      SurfaceManager.processV09Message(message);
      const progress = updateProgress(surfaceId, message);
      stream.onMessage?.(message, progress);
    }

    SurfaceManager.completeStreaming(surfaceId);
    progressBySurface.delete(surfaceId);
    stream.onComplete?.(surfaceId);
  } catch (error) {
    progressBySurface.delete(surfaceId);
    stream.onError?.(error as Error);
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function safeParseMessage(line: string): A2UIV09ServerMessage | null {
  try {
    return JSON.parse(line) as A2UIV09ServerMessage;
  } catch (error) {
    console.error('[A2UI] Failed to parse JSONL line', error, line);
    return null;
  }
}

function updateProgress(surfaceId: string, message: A2UIV09ServerMessage): StreamProgress {
  let progress = progressBySurface.get(surfaceId);
  if (!progress) {
    progress = { receivedComponents: 0 };
    progressBySurface.set(surfaceId, progress);
  }

  if (isUpdateComponents(message)) {
    progress.receivedComponents += message.updateComponents.components.length;
  }

  return {
    surfaceId,
    totalComponents: progress.receivedComponents,
    receivedComponents: progress.receivedComponents,
    isComplete: false
  };
}
