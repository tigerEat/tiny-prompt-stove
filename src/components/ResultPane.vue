<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { OptimizePhase } from '../composables/useOptimizer';
import type { PromptMode } from '../prompts/optimizer';
import type { OptimizeResult, ProviderId } from '../providers/types';
import type { AppError } from '../utils/errors';
import { useCopyFeedback } from '../composables/useCopyFeedback';
import { formatTime } from '../utils/format';
import Icon from './Icon.vue';
import MarkdownPreview from './MarkdownPreview.vue';

const props = defineProps<{
  phase: OptimizePhase;
  result: OptimizeResult | null;
  error: AppError | null;
  hasInput: boolean;
  /** Whether the editor text differs from the prompt behind this result. */
  originalChanged: boolean;
  keyMissing: boolean;
  modelId: ProviderId;
  modelName?: string;
  resultModelId: ProviderId;
  resultModelName?: string;
  resultMode: PromptMode;
  /** Frozen prompt version used for this result; absent for pre-v3 history. */
  resultPromptVersion?: string;
  resultAt: number | null;
  saveStatus: 'none' | 'saved' | 'failed' | 'fromHistory';
  /** Reasoning received so far while the request is still streaming. */
  streamReasoning: string;
  /** Answer received so far while the request is still streaming. */
  streamText: string;
}>();

const emit = defineEmits<{
  retry: [];
  cancel: [];
  'open-settings': [];
}>();

const { t, locale } = useI18n();

const { copyState, copyLabel, copyIcon, copy } = useCopyFeedback({
  text: () => props.result?.text ?? '',
  keys: { idle: 'result.copy', copied: 'result.copied', failed: 'result.copyFailed' },
  resetOn: () => props.result,
});

/** Success results can be read as rendered Markdown or as the exact source. */
const view = ref<'preview' | 'raw'>('preview');

const copyAnnouncement = computed(() => {
  if (copyState.value === 'copied') return t('result.copied');
  if (copyState.value === 'failed') return t('result.copyFailed');
  return '';
});

watch(
  () => props.result,
  async () => {
    // A new result starts at the top of the leaf, even when the previous one
    // was scrolled deep into its reasoning. Stop auto-following the stream so
    // the last chunks cannot push the view back to the bottom.
    stickToBottom.value = false;
    await nextTick();
    if (streamScroll.value) streamScroll.value.scrollTop = 0;
  },
);

function withModelName(id: ProviderId, name?: string): string {
  const base = t('models.' + id);
  return name ? `${base} · ${name}` : base;
}

const modelLabel = computed(() => withModelName(props.resultModelId, props.resultModelName));

const displayTime = computed(() =>
  props.resultAt !== null ? formatTime(props.resultAt, locale.value) : '',
);

const promptVersionLabel = computed(() =>
  props.resultPromptVersion
    ? t('prompt.version', { version: props.resultPromptVersion })
    : t('prompt.versionUnknown'),
);

const metaText = computed(() => {
  // The loading row already names the activity; the head names the model.
  if (props.phase === 'loading') return withModelName(props.modelId, props.modelName);
  if (props.phase === 'error') {
    return props.error?.status ? `HTTP ${props.error.status}` : t('result.metaError');
  }
  if (props.phase === 'success') {
    if (props.originalChanged) return t('result.changed');
    const parts = [modelLabel.value];
    if (displayTime.value) parts.push(displayTime.value);
    if (props.saveStatus === 'fromHistory') parts.push(t('result.fromHistory'));
    parts.push(promptVersionLabel.value);
    return parts.join(' · ');
  }
  return t('result.metaEmpty');
});

/** Label for the loading row; it reflects which stream is arriving. */
const loadingLabel = computed(() => {
  if (props.streamText) return t('result.metaStreaming');
  if (props.streamReasoning) return t('result.metaThinking');
  return t('result.metaLoading');
});

/**
 * Live regions announce every mutation; during streaming that would read each
 * token aloud, so only the status row keeps `role="status"`.
 */
const liveMode = computed(() => (props.phase === 'loading' ? 'off' : 'polite'));

const streamScroll = ref<HTMLElement | null>(null);
const stickToBottom = ref(true);

function onStreamScroll(): void {
  const element = streamScroll.value;
  if (!element) return;
  stickToBottom.value = element.scrollHeight - element.scrollTop - element.clientHeight < 32;
}

watch(
  () => props.phase,
  (value) => {
    if (value === 'loading') stickToBottom.value = true;
  },
);

watch([() => props.streamReasoning, () => props.streamText], async () => {
  if (!stickToBottom.value) return;
  await nextTick();
  const element = streamScroll.value;
  if (element) element.scrollTop = element.scrollHeight;
});

const errorMessage = computed(() => (props.error ? t('errors.' + props.error.code) : ''));

const errorDetails = computed(() => {
  const parts: string[] = [];
  if (props.error?.status) parts.push(`HTTP ${props.error.status}`);
  if (props.error?.detail) parts.push(props.error.detail);
  return parts.join('\n');
});

const showSettingsAction = computed(
  () => props.phase === 'error' && (props.error?.code === 'auth' || props.error?.code === 'balance'),
);

const canRetry = computed(() => props.hasInput && !props.keyMissing);

async function onCopy(): Promise<void> {
  if (!props.result || props.phase !== 'success') return;
  await copy();
}
</script>

<template>
  <section class="pane result-pane" aria-labelledby="result-title" data-testid="result-pane">
    <div class="pane-head result-head">
      <div class="result-title-block">
        <div class="result-title-line">
          <h2 id="result-title" class="pane-title">{{ t('result.title') }}</h2>
          <span
            v-if="phase === 'success'"
            class="mode-chip"
            data-testid="result-mode-chip"
            :class="{ 'is-task': resultMode === 'task' }"
          >
            {{ t('mode.' + resultMode) }}
          </span>
        </div>
        <span class="result-meta" data-testid="result-meta">{{ metaText }}</span>
      </div>

      <div class="result-actions">
        <div
          v-if="phase === 'success'"
          class="view-switch"
          role="group"
          :aria-label="t('result.viewLabel')"
          data-testid="result-view-switch"
        >
          <button
            type="button"
            data-testid="result-view-preview"
            :class="{ selected: view === 'preview' }"
            :aria-pressed="view === 'preview'"
            @click="view = 'preview'"
          >
            {{ t('result.preview') }}
          </button>
          <button
            type="button"
            data-testid="result-view-raw"
            :class="{ selected: view === 'raw' }"
            :aria-pressed="view === 'raw'"
            @click="view = 'raw'"
          >
            {{ t('result.raw') }}
          </button>
        </div>

        <button
          type="button"
          class="btn btn-ghost btn-sm copy-btn"
          data-testid="copy-button"
          :class="{ 'is-copied': copyState === 'copied', 'is-failed': copyState === 'failed' }"
          :disabled="phase !== 'success' || !result"
          :aria-label="copyLabel"
          :title="copyLabel"
          @click="onCopy"
        >
          <Icon :name="copyIcon" :size="15" />
          <span class="copy-label">{{ copyLabel }}</span>
        </button>
      </div>
    </div>

    <div class="result-body">
      <div class="result-scroll" :aria-live="liveMode" ref="streamScroll" tabindex="0" @scroll="onStreamScroll">
        <div v-if="phase === 'idle'" class="state state-empty" data-testid="result-empty">
          <div class="empty-seal" aria-hidden="true"></div>
          <h3>
            <span class="empty-title-wide">{{ t('result.emptyTitle') }}</span>
            <span class="empty-title-narrow">{{ t('result.emptyTitleNarrow') }}</span>
          </h3>
          <p>{{ t('result.emptyBody') }}</p>
          <button
            v-if="keyMissing"
            type="button"
            class="btn btn-secondary btn-sm empty-link"
            data-testid="result-open-settings"
            @click="emit('open-settings')"
          >
            {{ t('result.openSettings') }}
          </button>
        </div>

        <div v-else-if="phase === 'loading'" class="state state-loading" aria-busy="true" data-testid="result-loading">
          <div class="loading-row" role="status" aria-live="polite">
            <span class="spinner" aria-hidden="true"></span>
            <span data-testid="loading-label">{{ loadingLabel }}</span>
          </div>

          <div v-if="streamReasoning" class="stream-reasoning" data-testid="stream-reasoning">
            <div class="stream-head">
              <span>{{ t('result.reasoning') }}</span>
              <span class="stream-badge">{{ t('result.liveBadge') }}</span>
            </div>
            <pre class="reasoning-text is-live" data-testid="stream-reasoning-text">{{ streamReasoning }}</pre>
          </div>

          <pre v-if="streamText" class="stream-text is-live" data-testid="stream-text">{{ streamText }}</pre>

          <div v-else class="skeleton-lines" aria-hidden="true">
            <span class="skel w92"></span>
            <span class="skel w86"></span>
            <span class="skel w96"></span>
            <span class="skel w72"></span>
            <span class="skel w82"></span>
            <span class="skel w40"></span>
          </div>

          <button type="button" class="btn btn-secondary btn-sm loading-cancel" data-testid="cancel-button" aria-keyshortcuts="Escape" @click="emit('cancel')">
            {{ t('result.cancel') }}
          </button>
        </div>

        <div v-else-if="phase === 'success' && result" class="state state-success" data-testid="result-success">
          <pre v-show="view === 'raw'" class="result-text" data-testid="result-text">{{ result.text }}</pre>
          <!-- Keep v-show on a plain element: a directive on the component
               would force Vue to re-render the whole preview whenever the
               result pane updates for an unrelated reason. -->
          <div v-show="view === 'preview'">
            <MarkdownPreview :source="result.text" />
          </div>

          <p v-if="result.truncated" class="warning-line" role="status" data-testid="truncated-warning">
            <Icon name="alert" :size="14" />
            <span>{{ t('result.truncated') }}</span>
          </p>

          <p v-if="saveStatus === 'saved'" class="save-note" data-testid="save-status" data-status="saved">
            <Icon name="check" :size="14" />
            <span>{{ t('result.saved') }}</span>
          </p>
          <p v-else-if="saveStatus === 'failed'" class="save-note is-warning" role="status" data-testid="save-status" data-status="failed">
            <Icon name="alert" :size="14" />
            <span>{{ t('result.saveFailed') }}</span>
          </p>

          <details v-if="result.reasoning" class="reasoning" data-testid="reasoning">
            <summary data-testid="reasoning-toggle">
              <span>{{ t('result.reasoning') }}</span>
              <Icon name="chevron" :size="15" />
            </summary>
            <pre class="reasoning-text" data-testid="reasoning-text">{{ result.reasoning }}</pre>
          </details>
        </div>

        <div v-else-if="phase === 'error' && error" class="state state-error" data-testid="result-error">
          <h3 class="error-title">
            <Icon name="alert" :size="17" />
            <span>{{ t('result.errorTitle') }}</span>
          </h3>
          <p class="error-message" data-testid="error-message">{{ errorMessage }}</p>

          <details v-if="errorDetails" class="error-details" data-testid="error-details">
            <summary data-testid="error-details-toggle">{{ t('result.details') }}</summary>
            <pre data-testid="error-details-text">{{ errorDetails }}</pre>
          </details>

          <div class="error-actions">
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              data-testid="retry-button"
              :disabled="!canRetry"
              @click="emit('retry')"
            >
              {{ t('result.retry') }}
            </button>
            <button
              v-if="showSettingsAction"
              type="button"
              class="btn btn-primary btn-sm"
              data-testid="result-open-settings"
              @click="emit('open-settings')"
            >
              {{ t('result.openSettings') }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <span class="sr-only" role="status" aria-live="polite">{{ copyAnnouncement }}</span>
  </section>
</template>

<style scoped>
.result-pane {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.result-head {
  flex-wrap: wrap;
  row-gap: var(--space-2);
}

.result-actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex: 0 0 auto;
  margin-left: auto;
}

.view-switch {
  display: flex;
  align-items: flex-end;
  border-bottom: 1px solid var(--tabs-rule);
}

.view-switch button {
  position: relative;
  height: 26px;
  padding: 0 2px 7px;
  border: 0;
  background: transparent;
  color: var(--tabs-text);
  font-size: var(--text-xs);
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  transition: color var(--dur-fast) var(--ease);
}

.view-switch button + button {
  margin-left: 14px;
}

.view-switch button::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 1px;
  background: var(--tabs-indicator);
  transform: scaleX(0);
  transform-origin: left center;
  transition: transform var(--dur-base) var(--ease);
}

.view-switch button:hover:not(.selected) {
  color: var(--tabs-text-hover);
}

.view-switch button.selected {
  color: var(--tabs-text-active);
}

.view-switch button.selected::after {
  transform: scaleX(1);
}

.result-title-block {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.result-title-line {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}

.result-meta {
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  letter-spacing: 0.01em;
  font-variant-numeric: tabular-nums;
}

.mode-chip {
  padding: 1px 5px;
  border: 1px solid var(--badge-sealed-border);
  border-radius: var(--radius-xs);
  background: var(--badge-sealed-bg);
  color: var(--badge-sealed-text);
  font-family: var(--font-mono);
  font-size: 9.5px;
  line-height: 1.5;
  white-space: nowrap;
}

.mode-chip.is-task {
  border-color: var(--badge-taboo-border);
  background: var(--badge-taboo-bg);
  color: var(--badge-taboo-text);
}

.copy-btn {
  height: 28px;
  gap: 5px;
  padding: 0 8px;
  border-color: var(--border);
  color: var(--text-muted);
}

.copy-btn:hover:not(:disabled) {
  border-color: var(--border-strong);
}

.copy-btn.is-copied {
  border-color: var(--success-border);
  color: var(--success);
  animation: copy-stamp 200ms var(--ease);
}

@keyframes copy-stamp {
  50% {
    transform: scale(0.965);
  }
}

.copy-btn.is-failed {
  border-color: var(--danger-border);
  color: var(--danger);
}

.result-body {
  display: flex;
  flex: 1;
  min-height: 0;
  margin: 0 var(--layout-pane-pad) 20px;
}

.result-scroll {
  flex: 1;
  min-width: 0;
  padding: 18px 0 0 12px;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

/* Keyboard users can scroll a long result without hunting for a link. */
.result-scroll:focus-visible {
  outline-offset: -2px;
}

.state-empty {
  position: relative;
  max-width: 520px;
  padding-top: 4px;
}

.empty-title-narrow {
  display: none;
}

.state-success {
  animation: result-in 260ms var(--ease) both;
}

@keyframes result-in {
  from {
    opacity: 0;
    transform: translateY(5px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.empty-seal {
  position: absolute;
  top: -2px;
  right: -8px;
  width: 118px;
  height: 118px;
  border: 2px double var(--sig-accent);
  opacity: 0.11;
  transform: rotate(var(--sig-art-rotation));
  pointer-events: none;
}

.empty-seal::before {
  content: '';
  position: absolute;
  inset: 11px;
  border: 1px solid var(--sig-accent);
}

.empty-seal::after {
  content: '';
  position: absolute;
  top: 24px;
  bottom: 24px;
  left: 50%;
  width: 1px;
  background: var(--sig-accent);
  box-shadow: 15px 0 0 var(--sig-accent), -15px 0 0 var(--sig-accent);
}

.state-empty h3,
.state-error h3 {
  margin: 0 0 8px;
  font-family: var(--font-heading);
  font-size: 23px;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.state-empty h3 {
  position: relative;
  z-index: 1;
  padding-bottom: 12px;
}

.state-empty h3::after {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
  width: 34px;
  height: 1px;
  background: var(--brand);
  opacity: 0.72;
}

.state-empty p,
.state-error p {
  margin: 0;
  max-width: 42ch;
  color: var(--text-muted);
  font-size: var(--text-sm);
  line-height: 1.72;
}

.empty-link {
  margin-top: 18px;
}

.loading-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 20px;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  letter-spacing: 0.02em;
}

.skeleton-lines {
  display: flex;
  flex-direction: column;
  gap: 11px;
  margin-bottom: 20px;
}

.skel {
  display: block;
  height: 11px;
  border-radius: 1px;
  background: linear-gradient(90deg, var(--interactive-active), var(--atmos-skeleton));
  animation: ink-pulse 1.9s var(--ease-ink) infinite;
}

.skel:nth-child(2n) {
  animation-delay: 260ms;
}

.skel.w92 {
  width: 92%;
}

.skel.w86 {
  width: 86%;
}

.skel.w96 {
  width: 96%;
}

.skel.w72 {
  width: 72%;
}

.skel.w82 {
  width: 82%;
}

.skel.w40 {
  width: 40%;
}

.stream-reasoning {
  margin-bottom: 20px;
  padding: 11px 13px;
  border: 1px dashed var(--seam);
  border-radius: var(--radius-xs);
  background: var(--surface-inset);
  box-shadow: var(--stream-inset);
}

.stream-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  letter-spacing: 0.02em;
}

.stream-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--brand-text);
}

.stream-badge::before {
  content: '';
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--brand);
  animation: ink-breathe 1.9s var(--ease-ink) infinite;
}

.stream-reasoning .reasoning-text {
  margin-top: 9px;
}

.is-live::after {
  content: '';
  display: inline-block;
  width: 6px;
  height: 0.92em;
  margin-left: 3px;
  vertical-align: -2px;
  background: var(--brand);
  opacity: 0.8;
  animation: ink-pulse 1.1s var(--ease-ink) infinite;
}

.result-text {
  margin: 0;
  color: var(--text-primary);
  font-family: var(--font-body);
  font-size: var(--text-body);
  line-height: 1.75;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.stream-text {
  margin: 0 0 14px;
  color: var(--text-primary);
  font-family: var(--font-body);
  font-size: var(--text-body);
  line-height: 1.75;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.warning-line,
.save-note {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin-top: 18px;
  padding: 4px 8px;
  border: 1px solid var(--success-border);
  border-radius: var(--radius-xs);
  background: var(--success-soft);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  letter-spacing: 0.01em;
}

.warning-line {
  border-color: var(--warning-border);
  background: var(--warning-soft);
  color: var(--warning);
}

.save-note {
  color: var(--success);
  animation: note-in 260ms 80ms var(--ease) both;
}

@keyframes note-in {
  from {
    opacity: 0;
    transform: translateY(3px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.save-note.is-warning {
  border-color: var(--warning-border);
  background: var(--warning-soft);
  color: var(--warning);
}

.reasoning {
  margin-top: 22px;
  padding-top: 13px;
  border-top: 1px solid var(--border-hairline);
}

.reasoning summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  cursor: pointer;
  list-style: none;
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  letter-spacing: 0.02em;
}

.reasoning summary::-webkit-details-marker {
  display: none;
}

.reasoning summary :deep(svg) {
  transition: transform var(--dur-base) var(--ease);
}

.reasoning[open] summary :deep(svg) {
  transform: rotate(180deg);
}

.reasoning-text {
  margin: 11px 0 0;
  color: var(--text-muted);
  font-family: var(--font-body);
  font-size: var(--text-sm);
  line-height: 1.75;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.error-title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--danger);
  font-size: 19px;
  letter-spacing: 0.03em;
}

.error-title :deep(svg) {
  flex: 0 0 auto;
}

.error-message {
  color: var(--text-secondary) !important;
}

.error-details {
  margin-top: 16px;
}

.error-details summary {
  cursor: pointer;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-xs);
}

.error-details pre {
  margin: 9px 0 0;
  padding: 9px;
  max-height: 140px;
  overflow: auto;
  border: 1px solid var(--border);
  border-radius: var(--radius-xs);
  background: var(--surface-inset);
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  line-height: 1.65;
  white-space: pre-wrap;
}

.error-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 20px;
}

@media (max-width: 899px) {
  .copy-btn {
    width: 34px;
    height: 32px;
    padding: 0;
    gap: 0;
  }

  .copy-label {
    display: none;
  }
}

@media (max-width: 767px) {
  .result-head {
    row-gap: 10px;
    padding-block: 10px;
  }

  .result-actions {
    width: 100%;
    justify-content: space-between;
    margin-left: 0;
  }

  /* Nothing to copy or switch until a result exists; drop the empty row. */
  .result-actions:empty {
    display: none;
  }

  .copy-btn:disabled {
    display: none;
  }

  .result-body {
    margin: 0 var(--layout-pane-pad-mobile) 16px;
  }

  .result-scroll {
    padding: 14px 0 0 12px;
    overflow: visible;
    scrollbar-gutter: auto;
  }

  .result-text {
    font-size: var(--text-body);
    line-height: 1.72;
  }

  .view-switch button {
    height: 32px;
    padding-bottom: 9px;
  }

  .copy-btn {
    height: 32px;
  }

  .empty-title-wide {
    display: none;
  }

  .empty-title-narrow {
    display: inline;
  }

  .empty-seal {
    width: 92px;
    height: 92px;
    right: 0;
    opacity: 0.07;
  }

  .state-empty h3,
  .state-error h3 {
    font-size: 21px;
  }

  .state-empty p,
  .state-error p {
    max-width: 36ch;
  }
}
</style>
