<script setup lang="ts">
import { computed, onMounted, ref, toRaw, watch } from 'vue';
import {
  A2UIRenderer,
  registerDefaultComponents,
  simulateStreamingFromJsonl,
  SurfaceManager
} from './a2ui';
import type { A2UIV09Component, A2UIValueType, SimpleMessage, SurfaceData } from './a2ui';

const surfaceId = SurfaceManager.defaultSurfaceId;
const gapSeconds = ref(0.6);
const panel = ref<'mock' | 'components' | 'shots' | 'debug'>('debug');
const mockFile = ref('/mock_data.jsonl');
const streamStatus = ref<'idle' | 'streaming' | 'complete' | 'error'>('idle');
const debugEndpoint = ref('http://localhost:8000/chat');
const debugToken = ref('');
const onlinePrompt = ref('');
const onlineStatus = ref<'idle' | 'streaming' | 'complete' | 'error'>('idle');
const onlineElapsedMs = ref<number | null>(null);
const onlineError = ref('');
const onlineUsage = ref<OnlineUsage | null>(null);
const onlineSessionId = ref<string>(createSessionId());
const onlineJsonlLog = ref<string[]>([]);
const streamToken = ref(0);
const rendererKey = ref(0);
const surfaceStack = ref<SurfaceData[]>([]);
const canGoBack = computed(() => surfaceStack.value.length > 0);
const onlineAbortController = ref<AbortController | null>(null);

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

const resetOnlineState = () => {
  onlinePrompt.value = '';
  onlineStatus.value = 'idle';
  onlineElapsedMs.value = null;
  onlineError.value = '';
  onlineUsage.value = null;
  onlineJsonlLog.value = [];
};

const resetOnlineRequestState = () => {
  onlineStatus.value = 'streaming';
  onlineError.value = '';
  onlineElapsedMs.value = null;
  onlineUsage.value = null;
  onlineJsonlLog.value = [];
};

const abortOnlineRequest = () => {
  const controller = onlineAbortController.value;
  if (controller) {
    controller.abort();
    onlineAbortController.value = null;
  }
  if (onlineStatus.value === 'streaming') {
    onlineStatus.value = 'idle';
  }
};

const sanitizeForClone = (value: unknown, seen: WeakMap<object, unknown>): unknown => {
  if (!value || typeof value !== 'object') {
    return value;
  }
  const raw = toRaw(value as object) as Record<string, unknown>;
  const existing = seen.get(raw as object);
  if (existing) {
    return existing;
  }
  const output: Record<string, unknown> | unknown[] = Array.isArray(raw) ? [] : {};
  seen.set(raw as object, output);
  for (const [key, val] of Object.entries(raw)) {
    if (typeof val === 'function') {
      continue;
    }
    const cleaned = sanitizeForClone(val, seen);
    if (cleaned !== undefined) {
      (output as Record<string, unknown>)[key] = cleaned;
    }
  }
  return output;
};

const cloneSurfaceData = (surface: SurfaceData): SurfaceData => {
  return sanitizeForClone(surface, new WeakMap()) as SurfaceData;
};

const pushSurfaceSnapshot = (): void => {
  const surface = SurfaceManager.getSurface(surfaceId);
  if (!surface) {
    return;
  }
  const hasComponents = Array.isArray(surface.components) && surface.components.length > 0;
  const hasData = surface.dataModel && Object.keys(surface.dataModel).length > 0;
  if (!hasComponents && !hasData) {
    return;
  }
  surfaceStack.value.push(cloneSurfaceData(surface));
};

const resetSurfaceForStream = (): void => {
  SurfaceManager.resetSurface(surfaceId, {});
  rendererKey.value += 1;
};

const restorePreviousSurface = (): void => {
  const previous = surfaceStack.value.pop();
  if (!previous) {
    return;
  }
  SurfaceManager.replaceSurface(surfaceId, previous);
  rendererKey.value += 1;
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
  SurfaceManager.createSurface(surfaceId, { id: surfaceId, components });
  rendererKey.value += 1;
};

const showDemo = () => {
  const components = buildDemoComponents();
  SurfaceManager.createSurface(surfaceId, { id: surfaceId, components });
  rendererKey.value += 1;
};

const startStream = () => {
  streamToken.value += 1;
  const token = streamToken.value;
  streamStatus.value = 'streaming';
  rendererKey.value += 1;
  SurfaceManager.createSurface(surfaceId, { id: surfaceId, components: [] });
  simulateStreamingFromJsonl({
    url: mockFile.value,
    gapSeconds: gapSeconds.value,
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

const sendOnlinePrompt = async (prompt: string, options?: { pushStack?: boolean }): Promise<void> => {
  if (onlineStatus.value === 'streaming') {
    abortOnlineRequest();
  }
  const trimmed = prompt.trim();
  if (!trimmed) {
    return;
  }

  if (options?.pushStack !== false) {
    pushSurfaceSnapshot();
  }
  resetSurfaceForStream();
  resetOnlineRequestState();

  const startTime = performance.now();
  const endpoint = debugEndpoint.value.trim() || 'http://localhost:8000/chat';
  const controller = new AbortController();
  onlineAbortController.value = controller;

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
        user_prompt: trimmed,
        stream: true
      })
    });

    if (!response.ok) {
      throw new Error(`Online debug request failed: ${response.status}`);
    }

    const handledCount = await handleStreamingResponse(response);

    if (handledCount === 0) {
      throw new Error('Online debug response did not contain A2UI messages.');
    }

    onlineStatus.value = 'complete';
    rendererKey.value += 1;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      onlineStatus.value = 'idle';
      return;
    }
    onlineStatus.value = 'error';
    onlineError.value = error instanceof Error ? error.message : String(error);
    console.error(error);
  } finally {
    if (onlineAbortController.value === controller) {
      onlineAbortController.value = null;
    }
    onlineElapsedMs.value = Math.round(performance.now() - startTime);
  }
};

const sendOnlineRequest = async () => {
  await sendOnlinePrompt(onlinePrompt.value);
};

const handleStreamingResponse = async (response: Response): Promise<number> => {
  if (!response.body) {
    const text = await response.text();
    return handleOnlinePayload(text);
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
            handled += handleSsePayload(payload, (chunk) => {
              return processOnlineTextChunk(chunk, () => jsonlBuffer, (next) => {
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
      recordOnlineLine(trimmedLine);
      handled += handleOnlinePayload(trimmedLine);
    }
  }

  if (sseActive && sseDataBuffer.length > 0) {
    const payload = sseDataBuffer.join('\n');
    if (payload && payload !== '[DONE]') {
      handled += handleSsePayload(payload, (chunk) => {
        return processOnlineTextChunk(chunk, () => jsonlBuffer, (next) => {
          jsonlBuffer = next;
        });
      });
    }
  } else if (!sseActive && buffer.trim().length > 0) {
    handled += processOnlineTextChunk(buffer, () => jsonlBuffer, (next) => {
      jsonlBuffer = next;
    });
  }

  if (jsonlBuffer.trim().length > 0) {
    handled += handleOnlinePayload(jsonlBuffer);
    jsonlBuffer = '';
  }

  return handled;
};

const handleSsePayload = (payload: string, onTextChunk: (chunk: string) => number): number => {
  const parsed = tryParseJson(payload);
  if (parsed !== null && parsed && typeof parsed === 'object') {
    const typedPayload = parsed as Record<string, unknown>;
    const usage = extractUsage(typedPayload);
    if (usage) {
      onlineUsage.value = usage;
    }
    const streamingText = extractStreamingContent(typedPayload);
    if (streamingText) {
      return onTextChunk(streamingText);
    }
    return handleParsedPayload(parsed);
  }

  return onTextChunk(payload);
};

const processOnlineTextChunk = (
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
    recordOnlineLine(trimmed);
    handled += handleOnlinePayload(trimmed);
  }
  return handled;
};

const handleOnlinePayload = (rawText: string): number => {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return 0;
  }

  const parsed = tryParseJson(trimmed);
  if (parsed !== null) {
    return handleParsedPayload(parsed);
  }

  return handleJsonlPayload(trimmed);
};

const tryParseJson = (text: string): unknown | null => {
  try {
    return JSON.parse(text);
  } catch (error) {
    return null;
  }
};

const handleParsedPayload = (payload: unknown): number => {
  if (Array.isArray(payload)) {
    return handleMessageArray(payload);
  }

  if (payload && typeof payload === 'object') {
    const typedPayload = payload as Record<string, unknown>;
    const usage = extractUsage(typedPayload);
    if (usage) {
      onlineUsage.value = usage;
    }
    const contentFromChoices = extractContentFromChoices(typedPayload);
    if (contentFromChoices) {
      return handleOnlinePayload(contentFromChoices);
    }
    if (Array.isArray(typedPayload.messages)) {
      return handleMessageArray(typedPayload.messages);
    }
    if (Array.isArray(typedPayload.a2ui)) {
      return handleMessageArray(typedPayload.a2ui);
    }
    if (typeof typedPayload.jsonl === 'string') {
      return handleJsonlPayload(typedPayload.jsonl);
    }
    if (typeof typedPayload.data === 'string') {
      return handleJsonlPayload(typedPayload.data);
    }
    if (isSimpleMessage(payload)) {
      const handled = SurfaceManager.processSimpleMessage(payload);
      if (handled) {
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

const handleMessageArray = (messages: unknown[]): number => {
  let handled = 0;
  for (const entry of messages) {
    if (isSimpleMessage(entry)) {
      if (SurfaceManager.processSimpleMessage(entry)) {
        handled += 1;
      }
      continue;
    }
    if (typeof entry === 'string') {
      const parsed = tryParseJson(entry);
      if (parsed && isSimpleMessage(parsed)) {
        if (SurfaceManager.processSimpleMessage(parsed)) {
          handled += 1;
        }
      }
    }
  }
  if (handled > 0) {
    rendererKey.value += handled;
  }
  return handled;
};

const handleJsonlPayload = (jsonlText: string): number => {
  const lines = jsonlText.split(/\r?\n/).filter((line) => line.trim().length > 0);
  let handled = 0;
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    recordOnlineLine(trimmed);
    const message = tryParseJson(trimmed);
    if (message && isSimpleMessage(message)) {
      if (SurfaceManager.processSimpleMessage(message)) {
        handled += 1;
      }
    }
  }
  if (handled > 0) {
    rendererKey.value += handled;
  }
  return handled;
};

const recordOnlineLine = (line: string): void => {
  onlineJsonlLog.value.push(line);
};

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
  const componentType = resolveClickComponent(payload);
  if (componentType !== 'button' && componentType !== 'recommendgrid' && componentType !== 'grid-item') {
    return;
  }
  const label = resolveClickLabel(payload);
  if (!label) {
    return;
  }
  if (panel.value !== 'debug') {
    pushSurfaceSnapshot();
    showMockDetail(label);
    return;
  }
  const prompt = `用户点击了${label}`;
  void sendOnlinePrompt(prompt, { pushStack: true });
};

const handleBack = (): void => {
  abortOnlineRequest();
  restorePreviousSurface();
};

onMounted(() => {
  registerDefaultComponents();
  if (panel.value === 'mock') {
    startStream();
  } else if (panel.value === 'debug') {
    resetOnlineState();
  }
});

watch(panel, (nextPanel) => {
  if (nextPanel === 'mock') {
    startStream();
    return;
  }
  streamToken.value += 1;
  streamStatus.value = 'idle';
  if (nextPanel === 'components') {
    showDemo();
  }
  if (nextPanel === 'debug') {
    resetOnlineState();
  }
  if (nextPanel === 'shots') {
    showDemo();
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
            :class="{ 'a2ui-tab-active': panel === 'shots' }"
            @click="panel = 'shots'"
          >
            Shots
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
        </div>

        <div v-else-if="panel === 'components'" class="a2ui-panel a2ui-column">
          <p class="a2ui-text">Demo page renders all components in a mobile-style layout.</p>
          <button class="a2ui-button" @click="showDemo">Refresh Demo</button>
          <p class="a2ui-metadata">Switch back to Local Mock to replay JSONL streams.</p>
        </div>

        <div v-else-if="panel === 'shots'" class="a2ui-panel a2ui-column">
          <p class="a2ui-text">Shots preview (shot1).</p>
          <button class="a2ui-button" @click="showDemo">Refresh Shot</button>
          <p class="a2ui-metadata">Use this for composing prompt-ready shots.</p>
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
            :disabled="onlineStatus === 'streaming' || onlinePrompt.trim().length === 0"
            @click="sendOnlineRequest"
          >
            Send
          </button>
          <div class="a2ui-status" :data-status="onlineStatus">
            Status: {{ onlineStatus }}
          </div>
          <p v-if="onlineElapsedMs !== null" class="a2ui-metadata">
            Elapsed: {{ onlineElapsedMs }} ms
          </p>
          <p v-if="onlineUsage" class="a2ui-metadata">
            Tokens: total {{ onlineUsage.totalTokens ?? '-' }},
            prompt {{ onlineUsage.promptTokens ?? '-' }},
            completion {{ onlineUsage.completionTokens ?? '-' }},
            cached {{ onlineUsage.cachedTokens ?? '-' }},
            reasoning {{ onlineUsage.reasoningTokens ?? '-' }}
          </p>
          <p v-if="onlineError" class="a2ui-metadata">Error: {{ onlineError }}</p>
          <p class="a2ui-metadata">
            Use this panel for online debug sessions when transport is wired.
          </p>
        </div>
      </aside>

      <main class="a2ui-main">
        <div class="a2ui-phone">
          <div class="a2ui-phone-frame">
            <div class="a2ui-phone-notch"></div>
            <div class="a2ui-phone-screen">
              <A2UIRenderer :key="rendererKey" :surface-id="surfaceId" :on-event="handleComponentEvent" />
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
          <pre class="a2ui-console-body">{{ onlineJsonlLog.join('\n') }}</pre>
        </div>
      </main>
    </div>
  </div>
</template>
