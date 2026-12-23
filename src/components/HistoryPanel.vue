<script setup lang="ts">
import { computed, ref, type ComponentPublicInstance } from 'vue';
import { useI18n } from 'vue-i18n';
import { useVirtualList } from '../composables/useVirtualList';
import type { HistoryEntry } from '../db/database';
import { formatTime } from '../utils/format';
import Icon from './Icon.vue';

const props = withDefaults(
  defineProps<{
    entries: HistoryEntry[];
    activeId: string | null;
    variant?: 'rail' | 'sheet';
    dismissible?: boolean;
  }>(),
  { variant: 'rail', dismissible: false },
);

defineEmits<{
  select: [entry: HistoryEntry];
  delete: [id: string];
  clear: [];
  close: [];
}>();

const { t, locale } = useI18n();

const listRef = ref<HTMLElement | null>(null);
const { virtualWindow, measureRow } = useVirtualList(listRef, () => props.entries.length);
const visibleEntries = computed(() =>
  props.entries.slice(virtualWindow.value.start, virtualWindow.value.end),
);

const countLabel = computed(() =>
  props.entries.length === 1
    ? t('history.countOne', { n: 1 })
    : t('history.count', { n: props.entries.length }),
);

function onRowRef(el: Element | ComponentPublicInstance | null): void {
  measureRow(el instanceof HTMLElement ? el : null);
}

function format(createdAt: number): string {
  return formatTime(createdAt, locale.value);
}

function modelLabel(id: HistoryEntry['modelId'], model?: string): string {
  const base = t('models.' + id);
  return model ? `${base} · ${model}` : base;
}

function promptVersionShort(entry: HistoryEntry): string {
  return entry.promptVersion
    ? t('prompt.versionShort', { version: entry.promptVersion })
    : t('prompt.versionUnknownShort');
}

function promptVersionTitle(entry: HistoryEntry): string {
  return entry.promptVersion
    ? t('prompt.version', { version: entry.promptVersion })
    : t('prompt.versionUnknown');
}
</script>

<template>
  <div class="history-panel" :class="variant" data-testid="history-panel" :data-variant="variant">
    <div class="history-head pane-head">
      <div class="history-title-row">
        <h2 class="pane-title">{{ t('history.title') }}</h2>
        <span class="history-count pane-count" data-testid="history-count">{{ countLabel }}</span>
      </div>
      <button
        v-if="dismissible"
        type="button"
        class="icon-btn"
        data-testid="history-close"
        :aria-label="t('history.close')"
        @click="$emit('close')"
      >
        <Icon name="close" :size="16" />
      </button>
    </div>

    <div v-if="entries.length" ref="listRef" class="history-list" role="list" data-testid="history-list">
      <div
        v-if="virtualWindow.topPad"
        class="history-spacer"
        :style="{ height: `${virtualWindow.topPad}px` }"
        aria-hidden="true"
      ></div>
      <div
        v-for="(entry, index) in visibleEntries"
        :key="entry.id"
        :ref="onRowRef"
        class="history-item"
        data-testid="history-item"
        :data-history-id="entry.id"
        :data-active="entry.id === activeId ? 'true' : 'false'"
        :data-from-analysis="entry.fromAnalysis ? 'true' : 'false'"
        :class="{ 'is-active': entry.id === activeId }"
        role="listitem"
        :aria-setsize="entries.length"
        :aria-posinset="virtualWindow.start + index + 1"
      >
        <button type="button" class="history-open" data-testid="history-item-open" :aria-current="entry.id === activeId ? 'true' : undefined" @click="$emit('select', entry)">
          <span class="history-index" aria-hidden="true">{{
            String(virtualWindow.start + index + 1).padStart(2, '0')
          }}</span>
          <span class="history-main">
            <span class="history-meta">
              <time :datetime="new Date(entry.createdAt).toISOString()">{{ format(entry.createdAt) }}</time>
              <span aria-hidden="true">·</span>
              <span class="history-model">{{ modelLabel(entry.modelId, entry.model) }}</span>
              <span
                class="mode-badge"
                :class="{ 'is-task': (entry.mode ?? 'expression') === 'task' }"
                :title="t('mode.' + (entry.mode ?? 'expression'))"
              >
                {{ t('mode.short.' + (entry.mode ?? 'expression')) }}
              </span>
              <span
                v-if="entry.fromAnalysis"
                class="analysis-badge"
                data-testid="history-analysis-badge"
                :title="t('history.analysisBadgeTitle')"
              >{{ t('history.analysisBadge') }}</span>
              <span
                class="prompt-version"
                data-testid="history-prompt-version"
                :data-prompt-version="entry.promptVersion ?? ''"
                :title="promptVersionTitle(entry)"
                :aria-label="promptVersionTitle(entry)"
              >{{ promptVersionShort(entry) }}</span>
              <span v-if="entry.reasoning" class="reason-badge">{{ t('history.reasoningBadge') }}</span>
            </span>
            <span class="history-text">{{ entry.original }}</span>
          </span>
        </button>
        <button
          type="button"
          class="history-delete"
          data-testid="history-delete"
          :aria-label="t('history.delete')"
          :title="t('history.delete')"
          @click.stop="$emit('delete', entry.id)"
        >
          <Icon name="trash" :size="15" />
        </button>
      </div>
      <div
        v-if="virtualWindow.bottomPad"
        class="history-spacer"
        :style="{ height: `${virtualWindow.bottomPad}px` }"
        aria-hidden="true"
      ></div>
    </div>

    <div v-else class="history-empty" data-testid="history-empty">
      <h3>{{ t('history.emptyTitle') }}</h3>
      <p>{{ t('history.emptyBody') }}</p>
    </div>

    <div v-if="entries.length" class="history-foot">
      <button type="button" class="link-btn" data-testid="history-clear" @click="$emit('clear')">
        {{ t('history.clearAll') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.history-panel {
  /* Row floor; useVirtualList calibrates the real height from the first row. */
  --history-row-height: 88px;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.history-head {
  padding: 0 16px;
}

.history-title-row {
  display: flex;
  align-items: baseline;
  gap: 9px;
  min-width: 0;
}

.history-count {
  opacity: 0.9;
}

.history-list {
  /* height: 0 keeps the box from sizing to the windowed content. */
  flex: 1;
  height: 0;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.history-item {
  position: relative;
  display: flex;
  align-items: stretch;
  /* A floor, not a clamp: wrapped meta or larger fonts must never hide text. */
  min-height: var(--history-row-height);
  border-bottom: 1px solid var(--table-row-border);
  transition: background-color var(--dur-fast) var(--ease);
}

.history-item::before {
  content: '';
  position: absolute;
  left: 0;
  top: 12px;
  bottom: 12px;
  width: 1px;
  background: var(--brand);
  opacity: 0;
  transform: scaleY(0.55);
  transform-origin: center;
  transition:
    opacity var(--dur-fast) var(--ease),
    transform var(--dur-base) var(--ease);
}

.history-item:hover {
  background: var(--table-row-hover);
}

.history-item.is-active {
  background: var(--atmos-item-active-bg);
}

.history-item.is-active::before {
  opacity: 0.9;
  transform: scaleY(1);
}

.history-open {
  display: flex;
  flex: 1;
  gap: 10px;
  min-width: 0;
  padding: 13px 4px 13px 13px;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
}

.history-index {
  flex: 0 0 18px;
  width: 18px;
  padding-top: 1px;
  color: var(--text-faint);
  font-family: var(--font-mono);
  font-size: 9.5px;
  line-height: 1.4;
  letter-spacing: 0.04em;
  opacity: 0.72;
}

.history-item.is-active .history-index {
  color: var(--danger);
  opacity: 1;
}

.history-main {
  display: block;
  min-width: 0;
}

.history-meta {
  display: flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* Only the model label may shrink; time and badges keep their size. */
.history-model {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.reason-badge {
  padding: 0 4px;
  border: 1px solid var(--info-border);
  border-radius: var(--radius-xs);
  background: var(--info-soft);
  color: var(--info);
  font-family: var(--font-mono);
  font-size: 9px;
  line-height: 1.45;
}

.mode-badge {
  padding: 0 4px;
  border: 1px solid var(--badge-sealed-border);
  border-radius: var(--radius-xs);
  background: var(--badge-sealed-bg);
  color: var(--badge-sealed-text);
  font-family: var(--font-mono);
  font-size: 9px;
  line-height: 1.45;
}

.mode-badge.is-task {
  border-color: var(--badge-taboo-border);
  background: var(--badge-taboo-bg);
  color: var(--badge-taboo-text);
}

.analysis-badge {
  padding: 0 4px;
  border: 1px solid var(--info-border);
  border-radius: var(--radius-xs);
  background: var(--info-soft);
  color: var(--info);
  font-family: var(--font-mono);
  font-size: 9px;
  line-height: 1.45;
}

.prompt-version {
  flex: 0 0 auto;
  color: var(--text-faint);
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.02em;
  opacity: 0.85;
}

.history-text {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  /* Reserve both clamped lines so one-line prompts keep the row rhythm. */
  min-height: 2.9em;
  margin-top: 5px;
  color: var(--text-secondary);
  font-size: var(--text-sm);
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.history-item.is-active .history-text {
  color: var(--text-primary);
}

.history-delete {
  display: grid;
  place-items: center;
  width: 34px;
  flex: 0 0 34px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text-muted);
  opacity: 0;
  transition:
    color var(--dur-fast) var(--ease),
    background-color var(--dur-fast) var(--ease),
    opacity var(--dur-fast) var(--ease);
}

.history-item:hover .history-delete,
.history-item:focus-within .history-delete,
.history-delete:focus-visible {
  opacity: 1;
}

/* Touch has no hover: keep the control visible at rest. */
@media (hover: none) {
  .history-delete {
    opacity: 0.72;
  }
}

.history-delete:hover {
  background: var(--interactive-hover);
  color: var(--danger);
}

.history-empty {
  position: relative;
  margin: 20px 14px;
  padding: 24px 16px 22px;
  border: 1px dashed var(--border-strong);
  background: var(--atmos-card-sheen);
}

.history-empty::before {
  content: '';
  position: absolute;
  top: 7px;
  right: 7px;
  width: 17px;
  height: 17px;
  border-top: 1px solid var(--sig-border);
  border-right: 1px solid var(--sig-border);
  opacity: 0.8;
}

.history-empty h3 {
  margin: 0 0 7px;
  font-family: var(--font-heading);
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.history-empty p {
  margin: 0;
  max-width: 34ch;
  color: var(--text-muted);
  font-size: var(--text-sm);
  line-height: 1.65;
}

.history-foot {
  padding: 12px 16px;
  border-top: 1px solid var(--border);
}

.sheet .history-head {
  padding: 18px 18px 13px;
}

.sheet .history-item:last-child {
  border-bottom: 0;
}

@media (max-width: 767px) {
  .history-head {
    min-height: 56px;
    padding: 17px 18px 13px;
  }

  .sheet .history-item {
    min-height: 84px;
  }

  .history-delete {
    opacity: 0.85;
  }
}
</style>
