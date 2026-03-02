<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import {
  A2UIRenderer,
  registerDefaultComponents,
  simulateStreamingFromJsonl,
  SurfaceManager
} from './a2ui';
import type { A2UIV09Component, A2UIValueType, SimpleMessage } from './a2ui';

const rootSurfaceId = SurfaceManager.defaultSurfaceId;
const currentSurfaceId = ref<number>(rootSurfaceId);
const surfaceCounter = ref(rootSurfaceId + 1);
const rootPath = '/root';
const currentPath = ref(rootPath);
const gapSeconds = ref(0.1);
const panel = ref<'mock' | 'components' | 'debug'>('debug');
const mockFile = ref('/mock_data.jsonl');
const mockJsonl = ref('');
const streamStatus = ref<'idle' | 'streaming' | 'complete' | 'error'>('idle');
const debugEndpoint = ref('http://localhost:8000/chat');
const debugToken = ref('');
const onlinePrompt = ref('');
const onlineSessionId = ref<string>(createSessionId());
const streamToken = ref(0);
const rendererKey = ref(0);
const debugModeEnabled = ref(true);

interface SurfaceNode {
  id: number;
  parentId: number | null;
  children: number[];
}

interface SurfaceRuntimeState {
  status: 'idle' | 'streaming' | 'complete' | 'error';
  elapsedMs: number | null;
  error: string;
  usage: OnlineUsage | null;
  jsonlLog: string[];
  abortController: AbortController | null;
  promptSentAt: number | null;
  sseFirstChunkAt: number | null;
  sseLastChunkAt: number | null;
}

const surfaceNodes = ref<Record<number, SurfaceNode>>({
  [rootSurfaceId]: { id: rootSurfaceId, parentId: null, children: [] }
});
const surfaceRuntime = ref<Record<number, SurfaceRuntimeState>>({});
const surfacePathById = ref<Record<number, string>>({
  [rootSurfaceId]: rootPath
});
const surfaceIdByPath = ref<Record<string, number>>({
  [rootPath]: rootSurfaceId
});

const ensureSurfaceRuntime = (surfaceId: number): SurfaceRuntimeState => {
  if (!surfaceRuntime.value[surfaceId]) {
    surfaceRuntime.value[surfaceId] = {
      status: 'idle',
      elapsedMs: null,
      error: '',
      usage: null,
      jsonlLog: [],
      abortController: null,
      promptSentAt: null,
      sseFirstChunkAt: null,
      sseLastChunkAt: null
    };
  }
  return surfaceRuntime.value[surfaceId];
};

const currentRuntime = computed(() => ensureSurfaceRuntime(currentSurfaceId.value));
const currentOnlineStatus = computed(() => currentRuntime.value.status);
const currentOnlineElapsedMs = computed(() => currentRuntime.value.elapsedMs);
const currentOnlineUsage = computed(() => currentRuntime.value.usage);
const currentOnlineError = computed(() => currentRuntime.value.error);
const currentOnlineJsonlLog = computed(() => currentRuntime.value.jsonlLog);
const canGoBack = computed(() => {
  const node = surfaceNodes.value[currentSurfaceId.value];
  return node?.parentId !== null && node?.parentId !== undefined;
});

interface OnlineUsage {
  completionTokens?: number;
  promptTokens?: number;
  totalTokens?: number;
  cachedTokens?: number;
  reasoningTokens?: number;
}

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `session_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function createSurfaceId(): number {
  const nextId = surfaceCounter.value;
  surfaceCounter.value += 1;
  return nextId;
}

const ensureSurfaceNode = (surfaceId: number): SurfaceNode => {
  if (!surfaceNodes.value[surfaceId]) {
    surfaceNodes.value[surfaceId] = { id: surfaceId, parentId: null, children: [] };
  }
  return surfaceNodes.value[surfaceId];
};

const ensureSurfaceInManager = (surfaceId: number): void => {
  if (!SurfaceManager.getSurface(surfaceId)) {
    SurfaceManager.createSurface(surfaceId, {
      id: surfaceId,
      components: [],
      dataModel: {},
      lastUpdate: Date.now()
    });
  }
};

const resetSurfaceForStream = (surfaceId: number): void => {
  ensureSurfaceInManager(surfaceId);
  SurfaceManager.resetSurface(surfaceId, {});
  if (surfaceId === currentSurfaceId.value) {
    rendererKey.value += 1;
  }
};

const createChildSurface = (parentId: number, path: string): number => {
  const newId = createSurfaceId();
  const parentNode = ensureSurfaceNode(parentId);
  parentNode.children.push(newId);
  surfaceNodes.value[newId] = { id: newId, parentId, children: [] };
  surfacePathById.value[newId] = path;
  surfaceIdByPath.value[path] = newId;
  ensureSurfaceRuntime(newId);
  ensureSurfaceInManager(newId);
  return newId;
};

const moveToSurface = (surfaceId: number): void => {
  currentSurfaceId.value = surfaceId;
  const path = surfacePathById.value[surfaceId];
  if (path) {
    currentPath.value = path;
  }
  rendererKey.value += 1;
};

const isSurfaceEmpty = (surfaceId: number): boolean => {
  const surface = SurfaceManager.getSurface(surfaceId);
  const runtime = surfaceRuntime.value[surfaceId];
  if (!surface) {
    return !(runtime && runtime.status === 'streaming');
  }
  const hasComponents = Array.isArray(surface.components) && surface.components.length > 0;
  const hasData = surface.dataModel && Object.keys(surface.dataModel).length > 0;
  const isStreaming = SurfaceManager.isStreamingActive(surfaceId);
  return !hasComponents && !hasData && !isStreaming && runtime?.status !== 'streaming';
};

const startSurfaceRuntime = (surfaceId: number): void => {
  const runtime = ensureSurfaceRuntime(surfaceId);
  runtime.status = 'streaming';
  runtime.error = '';
  runtime.elapsedMs = null;
  runtime.usage = null;
  runtime.jsonlLog = [];
  runtime.promptSentAt = null;
  runtime.sseFirstChunkAt = null;
  runtime.sseLastChunkAt = null;
};

const resetSurfaceRuntime = (surfaceId: number): void => {
  const runtime = ensureSurfaceRuntime(surfaceId);
  runtime.status = 'idle';
  runtime.error = '';
  runtime.elapsedMs = null;
  runtime.usage = null;
  runtime.jsonlLog = [];
  runtime.promptSentAt = null;
  runtime.sseFirstChunkAt = null;
  runtime.sseLastChunkAt = null;
};

const buildDemoComponents = (): A2UIV09Component[] => {
  const rootId = 'shot4-root';
  return [
    {
      id: rootId,
      component: 'column',
      children: [
        'shot4-title',
        'shot4-subtitle',
        'shot4-actioncard',
        'shot4-choice',
        'shot4-primary',
        'shot4-feedback'
      ]
    },
    { id: 'shot4-title', component: 'title', text: '购买页面' },
    { id: 'shot4-subtitle', component: 'subtitle', text: '巴西波旁咖啡（咖啡豆/粉可选）' },
    {
      id: 'shot4-actioncard',
      component: 'actioncard',
      extraProperties: {
        title: '商品信息',
        items: [
          { title: '商品名称', reason: '巴西波旁咖啡（咖啡豆/粉可选）' },
          { title: '价格', reason: '128元/250g' }
        ]
      }
    },
    {
      id: 'shot4-choice',
      component: 'choicegroup',
      extraProperties: {
        title: '规格选项',
        selected: '咖啡豆（中度烘焙）',
        items: [
          { label: '咖啡豆（中度烘焙）', value: '咖啡豆（中度烘焙）' },
          { label: '咖啡粉（细粉）', value: '咖啡粉（细粉）' },
          { label: '咖啡粉（中粉）', value: '咖啡粉（中粉）' },
          { label: '咖啡粉（粗粉）', value: '咖啡粉（粗粉）' }
        ]
      }
    },
    { id: 'shot4-primary', component: 'button', text: '立即购买' },
    {
      id: 'shot4-feedback',
      component: 'row',
      children: ['shot4-secondary', 'shot4-tertiary']
    },
    { id: 'shot4-secondary', component: 'button', text: '想了解优惠活动' },
    { id: 'shot4-tertiary', component: 'button', text: '想换其他咖啡' }
  ];
};

const buildMockDetailComponents = (label: string): A2UIV09Component[] => {
  const rootId = 'mock-detail-root';
  return [
    {
      id: rootId,
      component: 'column',
      children: ['mock-detail-title', 'mock-detail-subtitle', 'mock-detail-note']
    },
    { id: 'mock-detail-title', component: 'title', text: label },
    { id: 'mock-detail-subtitle', component: 'subtitle', text: 'Mock detail page' },
    { id: 'mock-detail-note', component: 'text', text: '本地 mock 预览未连接服务端。' }
  ];
};

const showMockDetail = (label: string): void => {
  const components = buildMockDetailComponents(label);
  const nextPath = `${currentPath.value}/${label}`;
  const existing = surfaceIdByPath.value[nextPath];
  if (existing !== undefined) {
    moveToSurface(existing);
    return;
  }
  const childSurfaceId = createChildSurface(currentSurfaceId.value, nextPath);
  SurfaceManager.createSurface(childSurfaceId, { id: childSurfaceId, components });
  moveToSurface(childSurfaceId);
};

const showDemo = () => {
  const components = buildDemoComponents();
  const targetSurfaceId = currentSurfaceId.value;
  resetSurfaceForStream(targetSurfaceId);
  SurfaceManager.createSurface(targetSurfaceId, { id: targetSurfaceId, components });
  rendererKey.value += 1;
};

const startStream = () => {
  streamToken.value += 1;
  const token = streamToken.value;
  streamStatus.value = 'streaming';
  const targetSurfaceId = currentSurfaceId.value;
  resetSurfaceForStream(targetSurfaceId);
  simulateStreamingFromJsonl({
    url: mockFile.value,
    gapSeconds: gapSeconds.value,
    surfaceId: targetSurfaceId,
    shouldContinue: () => panel.value === 'mock' && token === streamToken.value,
    stream: {
      onMessage: () => {
        if (token !== streamToken.value) {
          return;
        }
        rendererKey.value += 1;
      },
      onComplete: () => {
        if (token !== streamToken.value) {
          return;
        }
        streamStatus.value = 'complete';
        console.log('mock stream complete');
      },
      onError: (err) => {
        if (token !== streamToken.value) {
          return;
        }
        streamStatus.value = 'error';
        console.error(err);
      }
    }
  });
};

const loadMockJsonl = async (): Promise<void> => {
  try {
    const response = await fetch(mockFile.value);
    if (!response.ok) {
      throw new Error(`Failed to load ${mockFile.value}: ${response.status}`);
    }
    mockJsonl.value = await response.text();
  } catch (error) {
    console.error(error);
    mockJsonl.value = '';
  }
};

const sendOnlinePrompt = async (
  prompt: string,
  options?: { surfaceId?: number; createChild?: boolean; path?: string; forceRefresh?: boolean }
): Promise<void> => {
  const trimmed = prompt.trim();
  if (!trimmed) {
    return;
  }
  const baseSurfaceId = options?.surfaceId ?? currentSurfaceId.value;
  const surfaceState = SurfaceManager.getSurface(baseSurfaceId)?.dataModel ?? null;
  const hasSurfaceState = !!surfaceState && Object.keys(surfaceState).length > 0;
  const prefix = hasSurfaceState ? `【surface state】${JSON.stringify(surfaceState)}\n` : '';
  const composedPrompt = `${prefix}${trimmed}`;
  const nextPath = options?.path ?? currentPath.value;
  const existing = surfaceIdByPath.value[nextPath];
  const shouldCreateChild = options?.createChild ?? !isSurfaceEmpty(baseSurfaceId);
  const targetSurfaceId = existing !== undefined
    ? existing
    : shouldCreateChild
      ? createChildSurface(baseSurfaceId, nextPath)
      : baseSurfaceId;

  moveToSurface(targetSurfaceId);
  if (existing !== undefined && !options?.forceRefresh) {
    return;
  }
  resetSurfaceForStream(targetSurfaceId);
  startSurfaceRuntime(targetSurfaceId);

  const endpoint = debugEndpoint.value.trim() || 'http://localhost:8000/chat';
  const controller = new AbortController();
  const runtime = ensureSurfaceRuntime(targetSurfaceId);
  runtime.abortController = controller;
  runtime.promptSentAt = performance.now();
  const startTime = runtime.promptSentAt;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream, application/json',
        ...(debugToken.value.trim() ? { Authorization: debugToken.value.trim() } : {})
      },
      body: JSON.stringify({
        session_id: onlineSessionId.value,
        surface_id: targetSurfaceId,
        user_prompt: composedPrompt,
        stream: true
      })
    });

    if (!response.ok) {
      throw new Error(`Online debug request failed: ${response.status}`);
    }

    const handledCount = await handleStreamingResponse(targetSurfaceId, response);

    if (handledCount === 0) {
      throw new Error('Online debug response did not contain A2UI messages.');
    }

    runtime.status = 'complete';
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      runtime.status = 'idle';
      return;
    }
    runtime.status = 'error';
    runtime.error = error instanceof Error ? error.message : String(error);
    console.error(error);
  } finally {
    if (runtime.abortController === controller) {
      runtime.abortController = null;
    }
    runtime.elapsedMs = Math.round(performance.now() - startTime);
  }
};

const sendOnlineRequest = async () => {
  await sendOnlinePrompt(onlinePrompt.value, { path: currentPath.value, forceRefresh: true });
};

const handleStreamingResponse = async (surfaceId: number, response: Response): Promise<number> => {
  if (!response.body) {
    const text = await response.text();
    return handleOnlinePayload(surfaceId, text);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let handled = 0;
  let sseActive = false;
  let sseDataBuffer: string[] = [];
  let jsonlBuffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmedLine = line.trimEnd();
      if (trimmedLine.startsWith('data:')) {
        sseActive = true;
        sseDataBuffer.push(trimmedLine.slice(5).trimStart());
        continue;
      }

      if (sseActive) {
        if (trimmedLine === '') {
          const payload = sseDataBuffer.join('\n');
          sseDataBuffer = [];
          if (payload && payload !== '[DONE]') {
            markSseChunk(surfaceId);
            handled += handleSsePayload(surfaceId, payload, (chunk) => {
              return processOnlineTextChunk(surfaceId, chunk, () => jsonlBuffer, (next) => {
                jsonlBuffer = next;
              });
            });
          }
        }
        continue;
      }

      if (!trimmedLine) {
        continue;
      }
      recordOnlineLine(surfaceId, trimmedLine);
      handled += handleOnlinePayload(surfaceId, trimmedLine);
    }
  }

  if (sseActive && sseDataBuffer.length > 0) {
    const payload = sseDataBuffer.join('\n');
    if (payload && payload !== '[DONE]') {
      markSseChunk(surfaceId);
      handled += handleSsePayload(surfaceId, payload, (chunk) => {
        return processOnlineTextChunk(surfaceId, chunk, () => jsonlBuffer, (next) => {
          jsonlBuffer = next;
        });
      });
    }
  } else if (!sseActive && buffer.trim().length > 0) {
    handled += processOnlineTextChunk(surfaceId, buffer, () => jsonlBuffer, (next) => {
      jsonlBuffer = next;
    });
  }

  if (jsonlBuffer.trim().length > 0) {
    handled += handleOnlinePayload(surfaceId, jsonlBuffer);
    jsonlBuffer = '';
  }

  return handled;
};

const markSseChunk = (surfaceId: number): void => {
  const runtime = ensureSurfaceRuntime(surfaceId);
  const now = performance.now();
  if (runtime.sseFirstChunkAt === null) {
    runtime.sseFirstChunkAt = now;
  }
  runtime.sseLastChunkAt = now;
};

const handleSsePayload = (
  surfaceId: number,
  payload: string,
  onTextChunk: (chunk: string) => number
): number => {
  const parsed = tryParseJson(payload);
  if (parsed !== null && parsed && typeof parsed === 'object') {
    const typedPayload = parsed as Record<string, unknown>;
    const usage = extractUsage(typedPayload);
    if (usage) {
      ensureSurfaceRuntime(surfaceId).usage = usage;
    }
    const streamingText = extractStreamingContent(typedPayload);
    if (streamingText) {
      return onTextChunk(streamingText);
    }
    return handleParsedPayload(surfaceId, parsed);
  }

  return onTextChunk(payload);
};

const processOnlineTextChunk = (
  surfaceId: number,
  chunk: string,
  getBuffer: () => string,
  setBuffer: (next: string) => void
): number => {
  let handled = 0;
  const combined = getBuffer() + chunk;
  const lines = combined.split(/\r?\n/);
  setBuffer(lines.pop() ?? '');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    recordOnlineLine(surfaceId, trimmed);
    handled += handleOnlinePayload(surfaceId, trimmed);
  }
  return handled;
};

const handleOnlinePayload = (surfaceId: number, rawText: string): number => {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return 0;
  }

  const parsed = tryParseJson(trimmed);
  if (parsed !== null) {
    return handleParsedPayload(surfaceId, parsed);
  }

  return handleJsonlPayload(surfaceId, trimmed);
};

const tryParseJson = (text: string): unknown | null => {
  try {
    return JSON.parse(text);
  } catch (error) {
    return null;
  }
};

const handleParsedPayload = (surfaceId: number, payload: unknown): number => {
  if (Array.isArray(payload)) {
    return handleMessageArray(surfaceId, payload);
  }

  if (payload && typeof payload === 'object') {
    const typedPayload = payload as Record<string, unknown>;
    const usage = extractUsage(typedPayload);
    if (usage) {
      ensureSurfaceRuntime(surfaceId).usage = usage;
    }
    const contentFromChoices = extractContentFromChoices(typedPayload);
    if (contentFromChoices) {
      return handleOnlinePayload(surfaceId, contentFromChoices);
    }
    if (Array.isArray(typedPayload.messages)) {
      return handleMessageArray(surfaceId, typedPayload.messages);
    }
    if (Array.isArray(typedPayload.a2ui)) {
      return handleMessageArray(surfaceId, typedPayload.a2ui);
    }
    if (typeof typedPayload.jsonl === 'string') {
      return handleJsonlPayload(surfaceId, typedPayload.jsonl);
    }
    if (typeof typedPayload.data === 'string') {
      return handleJsonlPayload(surfaceId, typedPayload.data);
    }
    if (isSimpleMessage(payload)) {
      if (payload.surfaceId === undefined || payload.surfaceId === null) {
        payload.surfaceId = surfaceId;
      }
      const handled = SurfaceManager.processSimpleMessage(payload);
      if (handled && payload.surfaceId === currentSurfaceId.value) {
        rendererKey.value += 1;
      }
      return handled ? 1 : 0;
    }
  }

  return 0;
};

const extractUsage = (payload: Record<string, unknown>): OnlineUsage | null => {
  const usage = payload.usage;
  if (!usage || typeof usage !== 'object') {
    return null;
  }
  const usageRecord = usage as Record<string, unknown>;
  const promptTokens = getNumber(usageRecord.prompt_tokens);
  const completionTokens = getNumber(usageRecord.completion_tokens);
  const totalTokens = getNumber(usageRecord.total_tokens);
  const promptDetails = usageRecord.prompt_tokens_details;
  const completionDetails = usageRecord.completion_tokens_details;

  const cachedTokens = promptDetails && typeof promptDetails === 'object'
    ? getNumber((promptDetails as Record<string, unknown>).cached_tokens)
    : undefined;
  const reasoningTokens = completionDetails && typeof completionDetails === 'object'
    ? getNumber((completionDetails as Record<string, unknown>).reasoning_tokens)
    : undefined;

  return {
    completionTokens,
    promptTokens,
    totalTokens,
    cachedTokens,
    reasoningTokens
  };
};

const getNumber = (value: unknown): number | undefined => {
  return typeof value === 'number' ? value : undefined;
};

const extractContentFromChoices = (payload: Record<string, unknown>): string | null => {
  const choices = payload.choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    return null;
  }
  const first = choices[0] as Record<string, unknown>;
  if (first && typeof first.message === 'object') {
    const message = first.message as Record<string, unknown>;
    if (typeof message.content === 'string') {
      return message.content;
    }
  }
  if (typeof first.content === 'string') {
    return first.content;
  }
  return null;
};

const extractStreamingContent = (payload: Record<string, unknown>): string | null => {
  const choices = payload.choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    return null;
  }
  const first = choices[0] as Record<string, unknown>;
  const delta = first.delta;
  if (delta && typeof delta === 'object') {
    const deltaRecord = delta as Record<string, unknown>;
    if (typeof deltaRecord.content === 'string') {
      return deltaRecord.content;
    }
  }
  return extractContentFromChoices(payload);
};

const handleMessageArray = (surfaceId: number, messages: unknown[]): number => {
  let handled = 0;
  for (const entry of messages) {
    if (isSimpleMessage(entry)) {
      if (entry.surfaceId === undefined || entry.surfaceId === null) {
        entry.surfaceId = surfaceId;
      }
      if (SurfaceManager.processSimpleMessage(entry)) {
        handled += 1;
      }
      continue;
    }
    if (typeof entry === 'string') {
      const parsed = tryParseJson(entry);
      if (parsed && isSimpleMessage(parsed)) {
        if (parsed.surfaceId === undefined || parsed.surfaceId === null) {
          parsed.surfaceId = surfaceId;
        }
        if (SurfaceManager.processSimpleMessage(parsed)) {
          handled += 1;
        }
      }
    }
  }
  if (handled > 0 && surfaceId === currentSurfaceId.value) {
    rendererKey.value += handled;
  }
  return handled;
};

const handleJsonlPayload = (surfaceId: number, jsonlText: string): number => {
  const lines = jsonlText.split(/\r?\n/).filter((line) => line.trim().length > 0);
  let handled = 0;
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    recordOnlineLine(surfaceId, trimmed);
    const message = tryParseJson(trimmed);
    if (message && isSimpleMessage(message)) {
      if (message.surfaceId === undefined || message.surfaceId === null) {
        message.surfaceId = surfaceId;
      }
      if (SurfaceManager.processSimpleMessage(message)) {
        handled += 1;
      }
    }
  }
  if (handled > 0 && surfaceId === currentSurfaceId.value) {
    rendererKey.value += handled;
  }
  return handled;
};

const recordOnlineLine = (surfaceId: number, line: string): void => {
  ensureSurfaceRuntime(surfaceId).jsonlLog.push(line);
};

const pieRadius = 18;
const pieCircumference = 2 * Math.PI * pieRadius;

const formatMaybeMs = (value: number | null): string => {
  if (value === null || Number.isNaN(value)) {
    return '-';
  }
  return `${value} ms`;
};

const buildPieData = (planningMs: number | null, drawingMs: number | null) => {
  if (planningMs === null || drawingMs === null) {
    return null;
  }
  const total = planningMs + drawingMs;
  if (total <= 0) {
    return null;
  }
  const planningLength = (planningMs / total) * pieCircumference;
  const drawingLength = (drawingMs / total) * pieCircumference;
  return {
    total,
    planningDash: `${planningLength} ${pieCircumference - planningLength}`,
    drawingDash: `${drawingLength} ${pieCircumference - drawingLength}`,
    drawingOffset: -planningLength
  };
};

const surfaceTimingRows = computed(() => {
  const ids = new Set<number>();
  Object.keys(surfaceNodes.value).forEach((key) => {
    const id = Number(key);
    if (!Number.isNaN(id)) {
      ids.add(id);
    }
  });
  Object.keys(surfaceRuntime.value).forEach((key) => {
    const id = Number(key);
    if (!Number.isNaN(id)) {
      ids.add(id);
    }
  });

  return Array.from(ids)
    .sort((a, b) => a - b)
    .map((surfaceId) => {
      const runtime = surfaceRuntime.value[surfaceId];
      const promptSentAt = runtime?.promptSentAt ?? null;
      const sseFirstChunkAt = runtime?.sseFirstChunkAt ?? null;
      const sseLastChunkAt = runtime?.sseLastChunkAt ?? null;
      const planningMs = promptSentAt !== null && sseFirstChunkAt !== null
        ? Math.max(0, Math.round(sseFirstChunkAt - promptSentAt))
        : null;
      const drawingMs = sseFirstChunkAt !== null && sseLastChunkAt !== null
        ? Math.max(0, Math.round(sseLastChunkAt - sseFirstChunkAt))
        : null;
      return {
        surfaceId,
        path: surfacePathById.value[surfaceId] ?? '',
        planningMs,
        drawingMs,
        pie: buildPieData(planningMs, drawingMs)
      };
    });
});

const isSimpleMessage = (message: unknown): message is SimpleMessage => {
  if (!message || typeof message !== 'object') {
    return false;
  }
  const typed = message as SimpleMessage;
  if (typeof typed.id !== 'string' || typeof typed.type !== 'string') {
    return false;
  }
  if (typed.type.trim().length === 0) {
    return false;
  }
  if (typed.surfaceId !== undefined && typeof typed.surfaceId !== 'number') {
    return false;
  }
  if (typed.children !== undefined && !Array.isArray(typed.children)) {
    return false;
  }
  return true;
};

const resolveClickLabel = (payload?: A2UIValueType): string | null => {
  if (typeof payload === 'string') {
    const trimmed = payload.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }
  const record = payload as Record<string, A2UIValueType>;
  const label = record.label ?? record.name ?? record.text;
  if (typeof label === 'string') {
    const trimmed = label.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
};

const resolveClickComponent = (payload?: A2UIValueType): string | null => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }
  const record = payload as Record<string, A2UIValueType>;
  return typeof record.component === 'string' ? record.component : null;
};

const handleComponentEvent = (_eventId: string, payload?: A2UIValueType): void => {
  if (_eventId && typeof _eventId === 'string') {
    const updated = SurfaceManager.updateSurfaceDataModel(currentSurfaceId.value, {
      [_eventId]: payload ?? true
    });
    if (updated) {
      rendererKey.value += 1;
    }
  }
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const record = payload as Record<string, A2UIValueType>;
    if (record.component === 'choicegroup') {
      if (panel.value !== 'debug') {
        return;
      }
      const title = typeof record.title === 'string' ? record.title : '';
      const labels = Array.isArray(record.labels)
        ? record.labels.map((item) => String(item)).filter((item) => item.length > 0)
        : typeof record.selected === 'string'
          ? [record.selected]
          : Array.isArray(record.selected)
            ? record.selected.map((item) => String(item)).filter((item) => item.length > 0)
            : [];
      const selectionText = labels.length > 0 ? labels.join('、') : '（未选择）';
      const prompt = title
        ? `用户在${title}中选择了：${selectionText}`
        : `用户选择了：${selectionText}`;
      const nextPath = `${currentPath.value}/${title || 'choice'}/${selectionText}`;
      void sendOnlinePrompt(prompt, { createChild: true, path: nextPath });
      return;
    }
  }
  const componentType = resolveClickComponent(payload);
  if (componentType !== 'button' && componentType !== 'recommendgrid' && componentType !== 'grid-item') {
    return;
  }
  const label = resolveClickLabel(payload);
  if (!label) {
    return;
  }
  if (panel.value !== 'debug') {
    showMockDetail(label);
    return;
  }
  const prompt = `用户点击了${label}`;
  const nextPath = `${currentPath.value}/${label}`;
  void sendOnlinePrompt(prompt, { createChild: true, path: nextPath });
};

const handleBack = (): void => {
  const node = surfaceNodes.value[currentSurfaceId.value];
  if (node?.parentId !== null && node?.parentId !== undefined) {
    moveToSurface(node.parentId);
  }
};

onMounted(() => {
  registerDefaultComponents();
  if (panel.value === 'mock') {
    startStream();
    loadMockJsonl();
  } else if (panel.value === 'debug') {
    onlinePrompt.value = '';
    resetSurfaceRuntime(currentSurfaceId.value);
  }
});

watch(panel, (nextPanel) => {
  if (nextPanel === 'mock') {
    startStream();
    loadMockJsonl();
    return;
  }
  streamToken.value += 1;
  streamStatus.value = 'idle';
  if (nextPanel === 'components') {
    showDemo();
  }
  if (nextPanel === 'debug') {
    onlinePrompt.value = '';
    resetSurfaceRuntime(currentSurfaceId.value);
  }
});

watch(mockFile, () => {
  if (panel.value === 'mock') {
    loadMockJsonl();
  }
});
</script>

<template>
  <div class="a2ui-root">
    <div class="a2ui-shell">
      <aside class="a2ui-sidebar a2ui-card">
        <div class="a2ui-sidebar-header">
          <h1 class="a2ui-title">A2UI Monitor</h1>
          <p class="a2ui-metadata">Local preview, components, online debug</p>
          <button class="a2ui-button a2ui-button-secondary" type="button" @click="debugModeEnabled = !debugModeEnabled">
            Debug Mode: {{ debugModeEnabled ? 'On' : 'Off' }}
          </button>
        </div>

        <div class="a2ui-tabs">
          <button
            class="a2ui-tab"
            :class="{ 'a2ui-tab-active': panel === 'mock' }"
            @click="panel = 'mock'"
          >
            Local Mock
          </button>
          <button
            class="a2ui-tab"
            :class="{ 'a2ui-tab-active': panel === 'components' }"
            @click="panel = 'components'"
          >
            Components
          </button>
          <button
            class="a2ui-tab"
            :class="{ 'a2ui-tab-active': panel === 'debug' }"
            @click="panel = 'debug'"
          >
            Online Debug
          </button>
        </div>

        <div v-if="panel === 'mock'" class="a2ui-panel a2ui-column">
          <div class="a2ui-field">
            <label class="a2ui-label">Mock source</label>
            <select v-model="mockFile" class="a2ui-textfield">
              <option value="/mock_data.jsonl">mock_data.jsonl</option>
            </select>
          </div>
          <div class="a2ui-field">
            <label class="a2ui-label">Streaming gap (seconds)</label>
            <input
              class="a2ui-textfield"
              type="number"
              min="0.1"
              step="0.1"
              v-model.number="gapSeconds"
            />
          </div>
          <button class="a2ui-button" @click="startStream">Restart Stream</button>
          <div class="a2ui-status" :data-status="streamStatus">
            Status: {{ streamStatus }}
          </div>
          <div class="a2ui-field">
            <label class="a2ui-label">Mock JSONL</label>
            <textarea class="a2ui-console-body a2ui-console-textarea" :value="mockJsonl" readonly></textarea>
          </div>
        </div>

        <div v-else-if="panel === 'components'" class="a2ui-panel a2ui-column">
          <p class="a2ui-text">Demo page renders all components in a mobile-style layout.</p>
          <button class="a2ui-button" @click="showDemo">Refresh Demo</button>
          <p class="a2ui-metadata">Switch back to Local Mock to replay JSONL streams.</p>
        </div>

        <div v-else class="a2ui-panel a2ui-column">
          <div class="a2ui-field">
            <label class="a2ui-label">Debug endpoint</label>
            <input
              class="a2ui-textfield"
              type="text"
              placeholder="https://your-debug-endpoint"
              v-model="debugEndpoint"
            />
          </div>
          <div class="a2ui-field">
            <label class="a2ui-label">User prompt</label>
            <textarea
              class="a2ui-textfield"
              rows="4"
              placeholder="Type your prompt"
              v-model="onlinePrompt"
              @keydown.enter.exact.prevent="sendOnlineRequest"
            />
          </div>
          <div class="a2ui-field">
            <label class="a2ui-label">Auth token</label>
            <input
              class="a2ui-textfield"
              type="password"
              placeholder="Bearer token"
              v-model="debugToken"
            />
          </div>
          <button
            class="a2ui-button"
            :disabled="onlinePrompt.trim().length === 0"
            @click="sendOnlineRequest"
          >
            Send
          </button>
          <div class="a2ui-status" :data-status="currentOnlineStatus">
            Status: {{ currentOnlineStatus }}
          </div>
          <p v-if="currentOnlineElapsedMs !== null" class="a2ui-metadata">
            Elapsed: {{ currentOnlineElapsedMs }} ms
          </p>
          <p v-if="currentOnlineUsage" class="a2ui-metadata">
            Tokens: total {{ currentOnlineUsage.totalTokens ?? '-' }},
            prompt {{ currentOnlineUsage.promptTokens ?? '-' }},
            completion {{ currentOnlineUsage.completionTokens ?? '-' }},
            cached {{ currentOnlineUsage.cachedTokens ?? '-' }},
            reasoning {{ currentOnlineUsage.reasoningTokens ?? '-' }}
          </p>
          <p v-if="currentOnlineError" class="a2ui-metadata">Error: {{ currentOnlineError }}</p>
          <p class="a2ui-metadata">
            Use this panel for online debug sessions when transport is wired.
          </p>
          <div class="a2ui-timing">
            <div class="a2ui-timing-title">Surface timing</div>
            <div v-if="surfaceTimingRows.length === 0" class="a2ui-metadata">
              No surfaces recorded yet.
            </div>
            <div v-for="row in surfaceTimingRows" :key="row.surfaceId" class="a2ui-timing-row">
              <div class="a2ui-timing-chart">
                <svg
                  v-if="row.pie"
                  class="a2ui-pie"
                  :width="pieRadius * 2 + 8"
                  :height="pieRadius * 2 + 8"
                  viewBox="0 0 44 44"
                >
                  <g transform="rotate(-90 22 22)">
                    <circle class="a2ui-pie-base" cx="22" cy="22" :r="pieRadius" />
                    <circle
                      class="a2ui-pie-planning"
                      cx="22"
                      cy="22"
                      :r="pieRadius"
                      :stroke-dasharray="row.pie.planningDash"
                    />
                    <circle
                      class="a2ui-pie-drawing"
                      cx="22"
                      cy="22"
                      :r="pieRadius"
                      :stroke-dasharray="row.pie.drawingDash"
                      :stroke-dashoffset="row.pie.drawingOffset"
                    />
                  </g>
                </svg>
                <div v-else class="a2ui-pie-empty">--</div>
              </div>
              <div class="a2ui-timing-info">
                <div class="a2ui-text">Surface {{ row.surfaceId }}</div>
                <div v-if="row.path" class="a2ui-metadata">{{ row.path }}</div>
                <div class="a2ui-metadata">Planning: {{ formatMaybeMs(row.planningMs) }}</div>
                <div class="a2ui-metadata">Drawing: {{ formatMaybeMs(row.drawingMs) }}</div>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <main class="a2ui-main">
        <div class="a2ui-phone">
          <div class="a2ui-phone-frame">
            <div class="a2ui-phone-notch"></div>
            <div class="a2ui-phone-screen">
              <A2UIRenderer
                :key="rendererKey"
                :surface-id="currentSurfaceId"
                :on-event="handleComponentEvent"
                :debug-missing="debugModeEnabled"
              />
              <button
                v-if="canGoBack"
                class="a2ui-back-button"
                type="button"
                aria-label="Back"
                @click="handleBack"
              >
                <span class="a2ui-back-icon"></span>
              </button>
            </div>
          </div>
          <div class="a2ui-phone-label">Phone preview</div>
        </div>
        <div v-if="panel === 'debug'" class="a2ui-console a2ui-card">
          <div class="a2ui-console-title">JSONL Console</div>
          <pre class="a2ui-console-body">{{ currentOnlineJsonlLog.join('\n') }}</pre>
        </div>
      </main>
    </div>
  </div>
</template>
