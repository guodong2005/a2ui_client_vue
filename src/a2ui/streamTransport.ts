import type { A2UITransportStream, SimpleMessage, StreamProgress } from './types';
import { SurfaceManager } from './surfaceManager';

interface SendStreamingOptions {
  url: string;
  method?: 'POST' | 'GET';
  headers?: Record<string, string>;
  body?: unknown;
  surfaceId?: number;
  stream: A2UITransportStream;
  signal?: AbortSignal;
}

interface ProgressState {
  receivedComponents: number;
}

const progressBySurface = new Map<number, ProgressState>();

export async function sendStreamingRequest(options: SendStreamingOptions): Promise<void> {
  const { url, method = 'POST', headers = {}, body, stream, signal, surfaceId } = options;
  const activeSurfaceId = surfaceId ?? SurfaceManager.defaultSurfaceId;

  try {
    const response = await fetch(url, {
      method,
      headers: {
        Accept: 'text/event-stream',
        'Content-Type': 'application/json',
        ...headers
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal
    });

    if (!response.ok || !response.body) {
      throw new Error(`A2UI streaming request failed: ${response.status}`);
    }

    const decoder = new TextDecoder('utf-8');
    const reader = response.body.getReader();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = normalizeStreamLine(rawLine);
        if (!line) {
          continue;
        }
        if (line === '[DONE]') {
          continue;
        }

        const message = safeParseMessage(line);
        if (!message) {
          continue;
        }

        if (message.surfaceId === undefined || message.surfaceId === null) {
          message.surfaceId = activeSurfaceId;
        }
        SurfaceManager.processSimpleMessage(message);
        const progress = updateProgress(activeSurfaceId);
        stream.onMessage?.(message, progress);
      }
    }

    SurfaceManager.completeStreaming(activeSurfaceId);
    progressBySurface.delete(activeSurfaceId);
    stream.onComplete?.(activeSurfaceId);
  } catch (error) {
    progressBySurface.delete(activeSurfaceId);
    stream.onError?.(error as Error);
  }
}

function normalizeStreamLine(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.startsWith('data:')) {
    const payload = trimmed.slice(5).trim();
    return payload.length ? payload : null;
  }
  return trimmed;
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
