<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import {
  A2UIRenderer,
  registerDefaultComponents,
  simulateStreamingFromJsonl,
  SurfaceManager
} from './a2ui';
import {
  isCreateSurface,
  isDeleteSurface,
  isUpdateComponents,
  isUpdateDataModel,
  isWatchDataModel
} from './a2ui/typeGuards';
import type { A2UIV09Component } from './a2ui';

const surfaceId = 'main';
const gapSeconds = ref(0.6);
const panel = ref<'mock' | 'components' | 'shots' | 'debug'>('mock');
const mockFile = ref('/mock_data.jsonl');
const streamStatus = ref<'idle' | 'streaming' | 'complete' | 'error'>('idle');
const debugEndpoint = ref('http://localhost:8000/chat');
const debugToken = ref('');
const onlinePrompt = ref('');
const onlineStatus = ref<'idle' | 'streaming' | 'complete' | 'error'>('idle');
const onlineElapsedMs = ref<number | null>(null);
const onlineError = ref('');
const streamToken = ref(0);
const rendererKey = ref(0);

const buildDemoComponents = (): A2UIV09Component[] => {
  const rootId = 'shot1-root';
  return [
    {
      id: rootId,
      component: 'column',
      children: [
        'shot1-title',
        'shot1-subtitle',
        'shot1-card',
        'shot1-actions'
      ]
    },
    { id: 'shot1-title', component: 'title', text: '准备原材料' },
    { id: 'shot1-subtitle', component: 'subtitle', text: '番茄炒蛋前置准备' },
    {
      id: 'shot1-card',
      component: 'card',
      children: ['shot1-card-title', 'shot1-list']
    },
    { id: 'shot1-card-title', component: 'title', text: '检查清单' },
    {
      id: 'shot1-list',
      component: 'list',
      children: ['shot1-item-1', 'shot1-item-2', 'shot1-item-3', 'shot1-item-4', 'shot1-item-5']
    },
    { id: 'shot1-item-1', component: 'checkbox', text: '西红柿2个（约300g）' },
    { id: 'shot1-item-2', component: 'checkbox', text: '鸡蛋3个' },
    { id: 'shot1-item-3', component: 'checkbox', text: '葱花5g' },
    { id: 'shot1-item-4', component: 'checkbox', text: '盐少许' },
    { id: 'shot1-item-5', component: 'checkbox', text: '食用油1勺' },
    {
      id: 'shot1-actions',
      component: 'row',
      children: ['shot1-secondary', 'shot1-primary']
    },
    { id: 'shot1-secondary', component: 'button', text: '我要购买' },
    { id: 'shot1-primary', component: 'button', text: '下一步' },
    { id: 'shot1-hint', component: 'text', text: '' }
  ];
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
    surfaceId,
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

const sendOnlineRequest = async () => {
  if (onlineStatus.value === 'streaming') {
    return;
  }
  const prompt = onlinePrompt.value.trim();
  if (!prompt) {
    return;
  }

  onlineStatus.value = 'streaming';
  onlineError.value = '';
  onlineElapsedMs.value = null;
  const startTime = performance.now();
  const endpoint = debugEndpoint.value.trim() || 'http://localhost:8000/chat';

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(debugToken.value.trim() ? { Authorization: debugToken.value.trim() } : {})
      },
      body: JSON.stringify({
        session_id: 'debug1',
        user_prompt: prompt,
        stream: false
      })
    });

    if (!response.ok) {
      throw new Error(`Online debug request failed: ${response.status}`);
    }

    const text = await response.text();
    const handledCount = handleOnlinePayload(text);

    if (handledCount === 0) {
      throw new Error('Online debug response did not contain A2UI messages.');
    }

    onlineStatus.value = 'complete';
    rendererKey.value += 1;
  } catch (error) {
    onlineStatus.value = 'error';
    onlineError.value = error instanceof Error ? error.message : String(error);
    console.error(error);
  } finally {
    onlineElapsedMs.value = Math.round(performance.now() - startTime);
  }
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
    if (isV09Message(payload)) {
      SurfaceManager.processV09Message(payload);
      return 1;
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
  }

  return 0;
};

const handleMessageArray = (messages: unknown[]): number => {
  let handled = 0;
  for (const entry of messages) {
    if (isV09Message(entry)) {
      SurfaceManager.processV09Message(entry);
      handled += 1;
      continue;
    }
    if (typeof entry === 'string') {
      const parsed = tryParseJson(entry);
      if (parsed && isV09Message(parsed)) {
        SurfaceManager.processV09Message(parsed);
        handled += 1;
      }
    }
  }
  return handled;
};

const handleJsonlPayload = (jsonlText: string): number => {
  const lines = jsonlText.split(/\r?\n/).filter((line) => line.trim().length > 0);
  let handled = 0;
  for (const rawLine of lines) {
    const message = tryParseJson(rawLine.trim());
    if (message && isV09Message(message)) {
      SurfaceManager.processV09Message(message);
      handled += 1;
    }
  }
  return handled;
};

const isV09Message = (message: unknown): message is Parameters<typeof SurfaceManager.processV09Message>[0] => {
  if (!message || typeof message !== 'object') {
    return false;
  }
  const typed = message as Parameters<typeof SurfaceManager.processV09Message>[0];
  return (
    isCreateSurface(typed) ||
    isUpdateComponents(typed) ||
    isUpdateDataModel(typed) ||
    isDeleteSurface(typed) ||
    isWatchDataModel(typed)
  );
};

onMounted(() => {
  registerDefaultComponents();
  startStream();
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
              <A2UIRenderer :key="rendererKey" :surface-id="surfaceId" />
            </div>
          </div>
          <div class="a2ui-phone-label">Phone preview</div>
        </div>
      </main>
    </div>
  </div>
</template>
