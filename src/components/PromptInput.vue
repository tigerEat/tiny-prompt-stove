<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PromptMode } from '../prompts/optimizer';

const props = defineProps<{
  modelValue: string;
  canOptimize: boolean;
  canAnalyze: boolean;
  optimizing: boolean;
  analyzing: boolean;
  keyMissing: boolean;
  mode: PromptMode;
  taskAvailable: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: string];
  'update:mode': [value: PromptMode];
  optimize: [];
  analyze: [];
  example: [];
  clear: [];
  'open-settings': [];
}>();

const { t } = useI18n();

/** Counts Unicode code points without allocating an array for the whole input. */
function countCodePoints(value: string): number {
  let count = 0;
  for (let index = 0; index < value.length; index += 1) {
    const unit = value.charCodeAt(index);
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) index += 1;
    }
    count += 1;
  }
  return count;
}

const charCount = computed(() => countCodePoints(props.modelValue));
const countLabel = computed(() =>
  charCount.value === 1
    ? t('input.countOne', { n: 1 })
    : t('input.count', { n: charCount.value }),
);

function onInput(event: Event): void {
  emit('update:modelValue', (event.target as HTMLTextAreaElement).value);
}

function selectMode(next: PromptMode): void {
  if (next === 'task' && !props.taskAvailable) return;
  if (next !== props.mode) emit('update:mode', next);
}

function onKeydown(event: KeyboardEvent): void {
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
    event.preventDefault();
    if (props.canOptimize && !props.optimizing) emit('optimize');
  }
}
</script>

<template>
  <section class="pane prompt-pane" data-testid="prompt-pane">
    <div class="pane-head">
      <label class="pane-title" for="prompt-input">{{ t('input.title') }}</label>
      <div class="head-tools">
        <div class="mode-switch" role="group" :aria-label="t('mode.label')" data-testid="mode-switch">
          <button
            type="button"
            data-testid="mode-expression"
            :class="{ selected: mode === 'expression' }"
            :aria-pressed="mode === 'expression'"
            :title="t('mode.expressionHint')"
            @click="selectMode('expression')"
          >
            {{ t('mode.expression') }}
          </button>
          <button
            type="button"
            data-testid="mode-task"
            :class="{ selected: mode === 'task' }"
            :aria-pressed="mode === 'task'"
            :disabled="!taskAvailable"
            :title="taskAvailable ? t('mode.taskHint') : t('mode.taskPending')"
            @click="selectMode('task')"
          >
            {{ t('mode.task') }}
          </button>
        </div>
      </div>
    </div>

    <div class="prompt-field">
      <textarea
        id="prompt-input"
        data-testid="prompt-input"
        :value="modelValue"
        :placeholder="t('input.placeholder')"
        spellcheck="false"
        aria-describedby="prompt-count"
        @input="onInput"
        @keydown="onKeydown"
      ></textarea>
    </div>

    <div class="pane-foot">
      <div class="foot-links">
        <button v-if="!modelValue" type="button" class="link-btn" data-testid="input-reset" @click="emit('example')">
          {{ t('input.example') }}
        </button>
        <button v-else type="button" class="link-btn" data-testid="input-reset" @click="emit('clear')">
          {{ t('input.clear') }}
        </button>
      </div>

      <div class="foot-end">
        <span id="prompt-count" class="pane-count" data-testid="char-count">{{ countLabel }}</span>

        <div class="optimize-group">
          <template v-if="keyMissing && !optimizing">
            <span class="hint" data-testid="key-hint">{{ t('input.keyHint') }}</span>
            <button type="button" class="link-btn" @click="emit('open-settings')">
              {{ t('input.openSettings') }}
            </button>
          </template>
          <span v-else-if="!modelValue.trim() && !optimizing" class="hint" data-testid="empty-hint">
            {{ t('input.emptyHint') }}
          </span>
          <span v-else-if="canOptimize && !optimizing" class="shortcut">{{ t('input.shortcut') }}</span>
          <button
            v-if="mode === 'task'"
            type="button"
            class="btn btn-secondary btn-lg analyze-button"
            data-testid="analyze-button"
            :disabled="analyzing || !canAnalyze"
            @click="emit('analyze')"
          >
            {{ analyzing ? t('analysis.analyzingLabel') : t('analysis.trigger') }}
          </button>
          <button
            type="button"
            class="btn btn-primary btn-lg"
            data-testid="optimize-button"
            :disabled="!canOptimize || optimizing"
            aria-keyshortcuts="Control+Enter Meta+Enter"
            @click="emit('optimize')"
          >
            {{ optimizing ? t('input.optimizing') : t('input.optimize') }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.prompt-pane {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.head-tools {
  display: flex;
  align-items: stretch;
  align-self: stretch;
  min-width: 0;
}

.mode-switch {
  display: flex;
  align-items: stretch;
  height: 100%;
}

.mode-switch button {
  position: relative;
  display: inline-flex;
  align-items: center;
  height: 100%;
  padding: 0 2px;
  border: 0;
  background: transparent;
  color: var(--tabs-text);
  font-size: var(--text-xs);
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  transition: color var(--dur-fast) var(--ease);
}

.mode-switch button + button {
  margin-left: 16px;
}

.mode-switch button::after {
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

.mode-switch button:hover:not(:disabled):not(.selected) {
  color: var(--tabs-text-hover);
}

.mode-switch button.selected {
  color: var(--tabs-text-active);
}

.mode-switch button.selected::after {
  transform: scaleX(1);
}

.mode-switch button:disabled {
  color: var(--text-disabled);
  cursor: not-allowed;
}

.prompt-field {
  position: relative;
  display: flex;
  flex: 1;
  min-height: 0;
  margin: 18px var(--layout-pane-pad) var(--space-3);
  border: 1px solid var(--input-border);
  border-radius: var(--radius-xs);
  background: var(--input-bg);
  box-shadow:
    var(--input-inset-shadow),
    var(--input-highlight);
  transition:
    border-color var(--dur-fast) var(--ease),
    background-color var(--dur-fast) var(--ease),
    box-shadow var(--dur-fast) var(--ease);
}

.prompt-field::before,
.prompt-field::after {
  content: '';
  position: absolute;
  z-index: 1;
  width: 16px;
  height: 16px;
  pointer-events: none;
  opacity: 0.46;
  transition: opacity var(--dur-fast) var(--ease);
}

.prompt-field::before {
  top: -1px;
  left: -1px;
  border-top: 1px solid var(--sig-border);
  border-left: 1px solid var(--sig-border);
  transform: translate(
    calc(var(--sig-frame-shift) * -1),
    calc(var(--sig-frame-shift) * -1)
  );
}

.prompt-field::after {
  right: -1px;
  bottom: -1px;
  border-right: 1px solid var(--sig-border-alt);
  border-bottom: 1px solid var(--sig-border-alt);
  transform: translate(var(--sig-frame-shift), var(--sig-frame-shift));
}

.prompt-field:hover {
  border-color: var(--input-border-hover);
}

.prompt-field:focus-within {
  border-color: var(--input-border-focus);
  background: var(--input-bg);
  box-shadow:
    var(--input-inset-shadow-soft),
    0 0 0 2px var(--input-ring);
}

.prompt-field:focus-within::before,
.prompt-field:focus-within::after {
  opacity: 1;
}

textarea {
  flex: 1;
  width: 100%;
  min-height: 0;
  padding: 18px 18px 20px;
  border: 0;
  outline: 0;
  resize: none;
  background-color: transparent;
  color: var(--input-text);
  font-family: var(--font-body);
  font-size: var(--text-body);
  line-height: 1.75;
  caret-color: var(--input-caret);
}

textarea::placeholder {
  color: var(--input-placeholder);
  opacity: 0.82;
}

.pane-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px var(--layout-pane-pad) 20px;
  border-top: 1px solid var(--border-hairline);
}

.foot-links {
  display: flex;
  align-items: center;
  gap: 12px;
}

.foot-end {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.optimize-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.hint {
  color: var(--text-muted);
  font-size: var(--text-xs);
}

.shortcut {
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  letter-spacing: 0.02em;
}

.analyze-button {
  height: 44px;
  padding: 0 18px;
  font-size: var(--text-sm);
}

@media (max-width: 767px) {
  .prompt-field {
    flex: none;
    min-height: 186px;
    margin: 14px var(--layout-pane-pad-mobile) var(--space-3);
  }

  .prompt-field::before,
  .prompt-field::after {
    width: 12px;
    height: 12px;
  }

  textarea {
    padding: 15px 14px;
    font-size: var(--text-body);
    line-height: 1.7;
  }

  .pane-foot {
    padding: 12px var(--layout-pane-pad-mobile) 16px;
  }

  .optimize-group {
    display: none;
  }
}
</style>
