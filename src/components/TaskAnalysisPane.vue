<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useCopyFeedback } from '../composables/useCopyFeedback';
import { useTaskAnalysis } from '../composables/useTaskAnalysis';
import { useTextDiff } from '../composables/useTextDiff';
import type { AppError } from '../utils/errors';
import Icon from './Icon.vue';

const { t, locale } = useI18n();
const props = defineProps<{
  baseChanged?: boolean;
}>();
const emit = defineEmits<{
  adopt: [];
}>();

const {
  analyzing,
  analysisError,
  applying,
  applyError,
  draft,
  problems,
  original,
  modelLabel,
  revisionCount,
  selectedCount,
  canApply,
  retryAnalysis,
  cancelAnalysis,
  close,
  toggleProblem,
  updateSuggestion,
  resetSuggestion,
  applySelected,
  cancelApply,
  discardDraft,
} = useTaskAnalysis();

const focusedId = ref<string | null>(null);
const listEl = ref<HTMLElement | null>(null);

const { copyState, copyLabel, copyIcon, copy } = useCopyFeedback({
  text: () => draft.value ?? '',
  keys: {
    idle: 'analysis.copy',
    copied: 'analysis.copied',
    failed: 'analysis.copyFailed',
  },
  resetOn: () => draft.value,
});

const inReview = computed(
  () =>
    !analyzing.value &&
    !analysisError.value &&
    !applying.value &&
    draft.value === null,
);

const heading = computed(() =>
  applying.value || draft.value !== null
    ? t('analysis.revisionTitle')
    : t('analysis.title'),
);

const metaText = computed(() => {
  const model = modelLabel.value || '—';
  if (analyzing.value) return t('analysis.metaLoading', { model });
  if (analysisError.value) return t('analysis.metaError', { model });
  if (applying.value) {
    return t('analysis.metaApplying', { model, count: revisionCount.value });
  }
  if (draft.value !== null) return t('analysis.metaDraft', { count: revisionCount.value });
  if (problems.value.length === 0) return t('analysis.metaReviewEmpty', { model });
  return t('analysis.metaReview', {
    model,
    count: problems.value.length,
  });
});

const analysisErrorMessage = computed(() =>
  analysisError.value ? t(`errors.${analysisError.value.code}`) : '',
);
const analysisErrorDetails = computed(() => errorDetails(analysisError.value));
const revisionErrorMessage = computed(() =>
  applyError.value ? t('analysis.revisionError', { message: t(`errors.${applyError.value.code}`) }) : '',
);

const originalCharCount = computed(() => Array.from(original.value).length);
const editedCount = computed(
  () => problems.value.filter((problem) => problem.suggestion !== problem.originalSuggestion).length,
);
const selectionSummary = computed(() => {
  const selected = selectedCount.value;
  const total = problems.value.length;
  return editedCount.value > 0
    ? t('analysis.selectedSummaryEdited', { selected, total, edited: editedCount.value })
    : t('analysis.selectedSummary', { selected, total });
});

const selectedProblemsWithNumbers = computed(() =>
  problems.value
    .map((problem, index) => ({ ...problem, number: index + 1 }))
    .filter((problem) => problem.selected),
);
const omittedCount = computed(() => problems.value.length - selectedCount.value);

/**
 * Diffing runs in a worker. Until it finishes (or if it fails) the template
 * shows the plain draft text, so rendering a revision never blocks the UI.
 */
const { segments: draftSegments } = useTextDiff(original, draft);

function errorDetails(error: AppError | null): string {
  if (!error) return '';
  const parts: string[] = [];
  if (error.status) parts.push(`HTTP ${error.status}`);
  if (error.detail) parts.push(error.detail);
  return parts.join('\n');
}

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

function autoGrow(element: HTMLTextAreaElement): void {
  // Chromium grows these fields through CSS `field-sizing: content` without
  // dirtying layout here. Keep the JS fallback for browsers without it.
  if (CSS.supports('field-sizing', 'content')) return;
  element.style.height = 'auto';
  element.style.height = `${Math.max(element.scrollHeight, 30)}px`;
}

function resizeAllSuggestions(): void {
  if (!listEl.value) return;
  listEl.value
    .querySelectorAll<HTMLTextAreaElement>('textarea[data-autosize]')
    .forEach(autoGrow);
}

watch(
  () => problems.value.map((problem) => problem.id).join('|'),
  async () => {
    await nextTick();
    resizeAllSuggestions();
  },
);
watch([analyzing, applying], async () => {
  await nextTick();
  resizeAllSuggestions();
});

function onSuggestionInput(problemId: string, event: Event): void {
  const target = event.target as HTMLTextAreaElement;
  updateSuggestion(problemId, target.value);
  autoGrow(target);
}

function onSuggestionFocus(problemId: string): void {
  focusedId.value = problemId;
}

function onSuggestionBlur(problemId: string, event: FocusEvent): void {
  const next = event.relatedTarget;
  if (
    next instanceof Element &&
    next.closest('[data-editor-for]')?.getAttribute('data-editor-for') === problemId
  ) {
    return;
  }
  if (focusedId.value === problemId) focusedId.value = null;
}

function finishEditing(): void {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  focusedId.value = null;
}

function restoreSuggestion(problemId: string): void {
  resetSuggestion(problemId);
  void nextTick(() => {
    resizeAllSuggestions();
    document.getElementById(`suggestion-${problemId}`)?.focus();
  });
}

async function onCopy(): Promise<void> {
  if (draft.value === null) return;
  await copy();
}
</script>

<template>
  <section
    class="pane result-pane task-analysis-pane"
    aria-labelledby="analysis-title"
    data-testid="task-analysis-pane"
  >
    <div class="pane-head analysis-head">
      <div class="analysis-title-block">
        <div class="analysis-title-line">
          <h2 id="analysis-title" class="pane-title" data-testid="analysis-title">{{ heading }}</h2>
          <span class="analysis-chip is-task">{{ t('mode.short.task') }}</span>
          <template v-if="draft !== null">
            <span class="analysis-chip is-ink">{{ t('analysis.draftModelChip') }}</span>
            <span class="analysis-chip">{{ t('analysis.draftTempChip') }}</span>
          </template>
        </div>
        <span class="analysis-meta" data-testid="analysis-meta">{{ metaText }}</span>
      </div>

      <div class="analysis-actions">
        <template v-if="analyzing">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            data-testid="analysis-stop"
            aria-keyshortcuts="Escape"
            @click="cancelAnalysis"
          >
            {{ t('analysis.stopAnalyze') }}
          </button>
        </template>
        <template v-else-if="applying">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            data-testid="revision-stop"
            aria-keyshortcuts="Escape"
            @click="cancelApply"
          >
            {{ t('analysis.stopRevision') }}
          </button>
        </template>
        <template v-else-if="draft !== null">
          <button
            type="button"
            class="btn btn-ghost btn-sm copy-btn"
            :class="{ 'is-copied': copyState === 'copied', 'is-failed': copyState === 'failed' }"
            data-testid="analysis-copy"
            :data-copy-state="copyState"
            :aria-label="copyLabel"
            :title="copyLabel"
            @click="onCopy"
          >
            <Icon :name="copyIcon" :size="15" />
            <span>{{ copyLabel }}</span>
          </button>
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            data-testid="analysis-undo"
            @click="discardDraft"
          >
            {{ t('analysis.undoApply') }}
          </button>
          <button
            type="button"
            class="btn btn-primary btn-sm"
            data-testid="analysis-adopt"
            @click="emit('adopt')"
          >
            {{ t('analysis.adopt') }}
          </button>
        </template>
        <template v-else-if="inReview">
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            data-testid="analysis-reanalyze"
            @click="retryAnalysis"
          >
            {{ t('analysis.reanalyze') }}
          </button>
          <button
            type="button"
            class="icon-btn analysis-close"
            data-testid="analysis-close"
            :aria-label="t('analysis.close')"
            :title="t('analysis.close')"
            @click="close"
          >
            <Icon name="close" :size="16" />
          </button>
        </template>
        <template v-else-if="analysisError">
          <button
            type="button"
            class="icon-btn analysis-close"
            data-testid="analysis-close"
            :aria-label="t('analysis.close')"
            :title="t('analysis.close')"
            @click="close"
          >
            <Icon name="close" :size="16" />
          </button>
        </template>
      </div>
    </div>

    <div class="analysis-body">
      <div
        v-if="analyzing"
        class="analysis-state analysis-loading"
        data-testid="analysis-loading"
        aria-busy="true"
      >
        <div class="loading-row" role="status" aria-live="polite">
          <span class="spinner" aria-hidden="true"></span>
          <span>{{ t('analysis.analyzingStatus') }}</span>
        </div>
        <p class="state-hint">{{ t('analysis.analyzingHint') }}</p>
        <div class="skeleton-lines" aria-hidden="true">
          <span class="skel w52"></span>
          <span class="skel w92"></span>
          <span class="skel w86"></span>
          <span class="skel w72"></span>
          <span class="skel w52"></span>
          <span class="skel w88"></span>
        </div>
      </div>

      <div
        v-else-if="analysisError"
        class="analysis-state analysis-error"
        data-testid="analysis-error"
      >
        <h3 class="analysis-state-title">
          <Icon name="alert" :size="17" />
          <span>{{ t('analysis.errorTitle') }}</span>
        </h3>
        <p class="analysis-error-message" data-testid="analysis-error-message">
          {{ analysisErrorMessage }}
        </p>
        <details v-if="analysisErrorDetails" class="analysis-error-details">
          <summary>{{ t('analysis.details') }}</summary>
          <pre data-testid="analysis-error-details">{{ analysisErrorDetails }}</pre>
        </details>
        <div class="analysis-error-actions">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            data-testid="analysis-retry"
            @click="retryAnalysis"
          >
            {{ t('common.retry') }}
          </button>
        </div>
      </div>

      <div
        v-else-if="applying"
        class="analysis-state analysis-applying"
        data-testid="revision-loading"
        aria-busy="true"
      >
        <div class="loading-row" role="status" aria-live="polite">
          <span class="spinner" aria-hidden="true"></span>
          <span>{{ t('analysis.applyingStatus') }}</span>
        </div>
        <section class="sent-summary" :aria-label="t('analysis.sentToModel')">
          <h3 class="sent-title">{{ t('analysis.sentToModel') }}</h3>
          <div class="sent-row">
            <span class="sent-k">{{ t('analysis.originalLabel') }}</span>
            <span>{{ t('analysis.originalChars', { n: originalCharCount }) }}</span>
          </div>
          <div class="sent-row">
            <span class="sent-k">{{ t('analysis.selectedLabel') }}</span>
            <span class="sent-items">
              <span
                v-for="item in selectedProblemsWithNumbers"
                :key="item.id"
                class="sent-chip"
              >
                {{ twoDigits(item.number) }}
              </span>
            </span>
          </div>
          <div v-if="omittedCount > 0" class="sent-row">
            <span class="sent-k">{{ t('analysis.omittedLabel') }}</span>
            <span class="sent-muted">
              {{ t('analysis.omittedSummary', { count: omittedCount }) }}
            </span>
          </div>
        </section>
        <div class="skeleton-lines" aria-hidden="true">
          <span class="skel w72"></span>
          <span class="skel w96"></span>
          <span class="skel w88"></span>
          <span class="skel w40"></span>
        </div>
        <p class="state-hint">{{ t('analysis.revisionPending') }}</p>
      </div>

      <div
        v-else-if="draft !== null"
        class="analysis-state analysis-draft-wrap"
        data-testid="analysis-draft"
      >
        <p
          v-if="props.baseChanged"
          class="draft-base-changed"
          role="status"
          data-testid="analysis-base-changed"
        >
          {{ t('analysis.draftBaseChanged') }}
        </p>
        <div class="draft-card" tabindex="0" data-testid="analysis-draft-text">
          <p class="draft-content">
            <template v-if="draftSegments === null">{{ draft }}</template>
            <template v-else>
              <template v-for="(segment, index) in draftSegments" :key="index">
                <span v-if="segment.type === 'equal'" class="diff-equal">{{ segment.text }}</span>
                <del v-else-if="segment.type === 'delete'" class="diff-delete" data-testid="analysis-diff-delete">{{ segment.text }}</del>
                <ins v-else class="diff-insert" data-testid="analysis-diff-insert">{{ segment.text }}</ins>
              </template>
            </template>
          </p>
        </div>
        <p class="draft-legend">
          <span class="legend-swatch" aria-hidden="true"></span>
          {{ t('analysis.diffLegend') }}
        </p>
      </div>

      <div v-else class="analysis-state analysis-review" data-testid="analysis-review">
        <div v-if="problems.length === 0" class="analysis-empty" data-testid="analysis-empty">
          <h3>{{ t('analysis.emptyProblems') }}</h3>
          <p>{{ t('analysis.emptyProblemsHint') }}</p>
        </div>
        <div
          v-else
          ref="listEl"
          class="problem-list"
          data-testid="analysis-problems"
        >
          <article
            v-for="(problem, index) in problems"
            :key="problem.id"
            v-memo="[
              problem.problem,
              problem.suggestion,
              problem.originalSuggestion,
              problem.selected,
              index,
              focusedId === problem.id,
              applying,
              locale,
            ]"
            class="problem-card"
            :class="{ 'is-unselected': !problem.selected }"
            :data-selected="problem.selected"
            data-testid="analysis-problem"
          >
            <label class="problem-check">
              <input
                type="checkbox"
                data-testid="analysis-checkbox"
                :checked="problem.selected"
                :aria-label="t('analysis.selectLabel', { n: index + 1, problem: problem.problem })"
                :disabled="applying"
                @change="toggleProblem(problem.id)"
              />
            </label>
            <div class="problem-main">
              <header class="problem-head">
                <span class="problem-number">{{ twoDigits(index + 1) }}</span>
                <p class="problem-text">{{ problem.problem }}</p>
                <span
                  v-if="problem.suggestion !== problem.originalSuggestion"
                  class="edited-badge"
                  data-testid="analysis-edited"
                >
                  {{ t('analysis.edited') }}
                </span>
              </header>

              <div class="problem-field-row suggestion-row">
                <label class="field-label is-suggestion" :for="`suggestion-${problem.id}`">
                  {{ t('analysis.suggestion') }}
                </label>
                <div class="editor-wrap" :class="{ 'is-editing': focusedId === problem.id }">
                  <textarea
                    :id="`suggestion-${problem.id}`"
                    class="suggestion-input"
                    data-testid="analysis-suggestion-input"
                    data-autosize
                    rows="1"
                    spellcheck="false"
                    :value="problem.suggestion"
                    :aria-label="t('analysis.suggestionLabel', { n: index + 1 })"
                    :aria-invalid="problem.selected && problem.suggestion.trim().length === 0 ? 'true' : undefined"
                    @input="onSuggestionInput(problem.id, $event)"
                    @focus="onSuggestionFocus(problem.id)"
                    @blur="onSuggestionBlur(problem.id, $event)"
                  ></textarea>
                  <span class="editor-state" aria-hidden="true">
                    {{ focusedId === problem.id ? t('analysis.editing') : t('analysis.edit') }}
                  </span>
                </div>
              </div>

              <p
                v-if="problem.selected && problem.suggestion.trim().length === 0"
                class="field-error"
                role="alert"
                data-testid="analysis-empty-suggestion"
              >
                {{ t('analysis.emptySuggestion') }}
              </p>

              <div
                v-if="focusedId === problem.id || problem.suggestion !== problem.originalSuggestion"
                class="editor-actions"
                :data-editor-for="problem.id"
              >
                <button
                  v-if="problem.suggestion !== problem.originalSuggestion"
                  type="button"
                  class="link-btn reset-suggestion"
                  data-testid="analysis-restore"
                  @click="restoreSuggestion(problem.id)"
                >
                  {{ t('analysis.restore') }}
                </button>
                <span v-else></span>
                <button
                  v-if="focusedId === problem.id"
                  type="button"
                  class="btn btn-primary btn-sm mini-btn"
                  data-testid="analysis-done"
                  @click="finishEditing"
                >
                  {{ t('analysis.done') }}
                </button>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>

    <footer v-if="inReview && problems.length > 0" class="analysis-footer">
      <p
        v-if="applyError"
        class="apply-error"
        role="alert"
        data-testid="analysis-apply-error"
      >
        {{ revisionErrorMessage }}
      </p>
      <div class="analysis-footer-row">
        <div class="selection-summary">
          <span data-testid="analysis-selection-summary">{{ selectionSummary }}</span>
          <span class="apply-hint">{{ t('analysis.applyHint') }}</span>
        </div>
        <button
          type="button"
          class="btn btn-primary analysis-apply"
          data-testid="analysis-apply"
          :disabled="!canApply"
          @click="applySelected"
        >
          {{ t('analysis.apply', { count: selectedCount }) }}
        </button>
      </div>
    </footer>

    <footer v-if="draft !== null" class="analysis-draft-footer">
      <span>{{ t('analysis.draftNotice') }}</span>
      <span>{{ t('analysis.draftKeepHint') }}</span>
    </footer>

    <span class="sr-only" role="status" aria-live="polite">
      {{ copyState === 'copied' ? t('analysis.copied') : copyState === 'failed' ? t('analysis.copyFailed') : '' }}
    </span>
  </section>
</template>

<style scoped>
.task-analysis-pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.analysis-head {
  flex-wrap: wrap;
  row-gap: var(--space-2);
}

.analysis-title-block {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.analysis-title-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}

.analysis-meta {
  overflow: hidden;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  letter-spacing: 0.01em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.analysis-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: var(--space-2);
  margin-left: auto;
}

.analysis-chip {
  display: inline-flex;
  align-items: center;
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

.analysis-chip.is-task {
  border-color: var(--badge-taboo-border);
  background: var(--badge-taboo-bg);
  color: var(--badge-taboo-text);
}

.analysis-chip.is-ink {
  border-color: var(--badge-sealed-border);
  background: var(--badge-sealed-bg);
  color: var(--badge-sealed-text);
}

.copy-btn {
  height: 28px;
  gap: 5px;
  padding: 0 8px;
  border-color: var(--border);
  color: var(--text-muted);
}

.copy-btn.is-copied {
  border-color: var(--success-border);
  color: var(--success);
}

.copy-btn.is-failed {
  border-color: var(--danger-border);
  color: var(--danger);
}

.analysis-close {
  width: 28px;
  height: 28px;
  border-color: var(--border);
  border-radius: var(--radius-xs);
}

.analysis-body {
  flex: 1;
  min-height: 0;
  margin: 0 var(--layout-pane-pad);
  padding: 18px 0 12px 12px;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.analysis-state {
  padding-bottom: 10px;
}

.loading-row {
  display: flex;
  align-items: center;
  gap: 9px;
  color: var(--text-primary);
  font-size: var(--text-sm);
  font-weight: 600;
}

.spinner {
  width: 15px;
  height: 15px;
  border: 1.5px solid var(--border);
  border-top-color: var(--brand);
  border-radius: var(--radius-full);
  animation: analysis-spin 900ms linear infinite;
}

@keyframes analysis-spin {
  to {
    transform: rotate(360deg);
  }
}

.state-hint {
  max-width: 62ch;
  margin: 10px 0 0;
  color: var(--text-muted);
  font-size: var(--text-xs);
  line-height: 1.75;
}

.skeleton-lines {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 16px;
  padding: 16px;
  border: 1px dashed var(--border);
  border-radius: var(--radius-sm);
}

.skel {
  display: block;
  height: 9px;
  border-radius: var(--radius-full);
  background: var(--atmos-skeleton);
}

.skel.w40 { width: 40%; }
.skel.w52 { width: 52%; }
.skel.w72 { width: 72%; }
.skel.w86 { width: 86%; }
.skel.w88 { width: 88%; }
.skel.w92 { width: 92%; }
.skel.w96 { width: 96%; }

.analysis-state-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 8px;
  color: var(--text-primary);
  font-family: var(--font-heading);
  font-size: var(--text-title);
  font-weight: 600;
  letter-spacing: 0.04em;
}

.analysis-error-message {
  max-width: 48ch;
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--text-sm);
  line-height: 1.75;
}

.analysis-error-details {
  margin-top: 12px;
  color: var(--text-muted);
  font-size: var(--text-xs);
}

.analysis-error-details pre {
  margin: 8px 0 0;
  padding: 10px;
  overflow: auto;
  border: 1px solid var(--border);
  border-radius: var(--radius-xs);
  background: var(--surface-inset);
  font-family: var(--font-mono);
  white-space: pre-wrap;
  word-break: break-word;
}

.analysis-error-actions {
  margin-top: 14px;
}

.sent-summary {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 14px;
  padding: 12px 13px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface-raised);
}

.sent-title {
  margin: 0 0 4px;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  font-weight: 600;
  letter-spacing: 0.04em;
}

.sent-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  color: var(--text-secondary);
  font-size: var(--text-xs);
  line-height: 1.7;
}

.sent-k {
  flex: 0 0 auto;
  width: 3.2em;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
}

.sent-items {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.sent-chip {
  display: inline-flex;
  align-items: center;
  height: 21px;
  padding: 0 7px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-xs);
  color: var(--text-primary);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
}

.sent-muted {
  color: var(--text-muted);
}

.analysis-review {
  display: flex;
  flex-direction: column;
}

.problem-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 4px;
}

.problem-card {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
  gap: 8px;
  padding: 12px 14px 12px 10px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-sm);
  background: var(--surface-raised);
  transition: border-color var(--dur-fast) var(--ease), background-color var(--dur-fast) var(--ease);
}

.problem-card.is-unselected {
  border-color: var(--border);
  background: var(--surface);
}

.problem-check {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  margin: -5px 0 0 -5px;
  cursor: pointer;
}

.problem-check input {
  width: 18px;
  height: 18px;
  margin: 0;
  cursor: pointer;
}

.problem-check input:disabled {
  cursor: not-allowed;
}

.problem-main {
  min-width: 0;
}

.problem-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 8px;
}

.problem-number {
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  font-weight: 600;
  letter-spacing: 0.04em;
}

.problem-text {
  min-width: 120px;
  flex: 1;
  margin: 0;
  color: var(--text-primary);
  font-size: var(--text-sm);
  font-weight: 600;
  line-height: 1.6;
  word-break: break-word;
}

.edited-badge {
  margin-left: auto;
  padding: 1px 6px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-xs);
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
}

.problem-field-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 5px;
  font-size: var(--text-sm);
  line-height: 1.65;
}

.field-label {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 36px;
  min-height: 20px;
  margin-top: 1px;
  padding: 1px 3px;
  border: 1px solid var(--border);
  border-radius: var(--radius-xs);
  color: var(--text-muted);
  font-size: var(--text-2xs);
  line-height: 1.1;
  white-space: nowrap;
}

.field-label.is-suggestion {
  border-color: var(--border-strong);
  color: var(--text-primary);
  font-weight: 600;
}

.editor-wrap {
  position: relative;
  flex: 1;
  min-width: 0;
}

.suggestion-input {
  display: block;
  width: 100%;
  min-height: 31px;
  margin: 0;
  padding: 5px 3.2rem 5px 9px;
  overflow: hidden;
  border: 1px dashed var(--border-strong);
  border-radius: var(--radius-xs);
  outline: 0;
  background: var(--surface-inset);
  color: var(--text-primary);
  font-family: var(--font-body);
  font-size: var(--text-sm);
  line-height: 1.65;
  resize: none;
  field-sizing: content;
  transition: border-color var(--dur-fast) var(--ease), background-color var(--dur-fast) var(--ease);
}

.suggestion-input:hover {
  border-color: var(--input-border-hover);
}

.suggestion-input:focus {
  border-style: solid;
  border-color: var(--input-border-focus);
  background: var(--surface-raised);
  box-shadow: 0 0 0 2px var(--input-ring);
}

.suggestion-input[aria-invalid='true'] {
  border-color: var(--danger-border);
}

.editor-state {
  position: absolute;
  top: 8px;
  right: 8px;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  line-height: 1.2;
  pointer-events: none;
}

.editor-wrap.is-editing .editor-state {
  color: var(--text-secondary);
}

.field-error {
  margin: 5px 0 0 44px;
  color: var(--danger);
  font-size: var(--text-xs);
}

.editor-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 5px 0 0 44px;
  font-size: var(--text-xs);
}

.reset-suggestion {
  font-size: var(--text-xs);
}

.mini-btn {
  height: 28px;
  padding: 0 12px;
  font-size: var(--text-xs);
}

.analysis-empty {
  padding: 18px 0 8px;
}

.analysis-empty h3 {
  margin: 0 0 8px;
  color: var(--text-primary);
  font-family: var(--font-heading);
  font-size: var(--text-title);
  font-weight: 600;
  letter-spacing: 0.04em;
}

.analysis-empty p {
  margin: 0;
  color: var(--text-muted);
  font-size: var(--text-sm);
  line-height: 1.75;
}

.draft-card {
  padding: 20px 20px 22px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface-raised);
  box-shadow: var(--shadow-sm);
}

.draft-base-changed {
  margin: 0 0 10px;
  padding: 8px 10px;
  border: 1px solid var(--warning-border);
  border-radius: var(--radius-xs);
  background: var(--warning-soft);
  color: var(--warning);
  font-size: var(--text-xs);
  line-height: 1.65;
}

.draft-content {
  margin: 0;
  color: var(--text-primary);
  font-size: var(--text-body);
  line-height: 2;
  white-space: pre-wrap;
  word-break: break-word;
}

.diff-insert {
  padding: 1px 1px;
  border-bottom: 1px solid var(--success);
  background: var(--success-soft);
  color: var(--text-primary);
  text-decoration: none;
}

.diff-delete {
  padding: 1px 1px;
  border-bottom: 1px solid var(--danger);
  background: var(--danger-soft);
  color: var(--text-secondary);
  text-decoration: line-through;
}

.diff-equal {
  white-space: pre-wrap;
}

.draft-legend {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 12px 0 0;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  line-height: 1.6;
}

.legend-swatch {
  display: inline-block;
  flex: 0 0 auto;
  width: 20px;
  height: 10px;
  border: 1px solid var(--success-border);
  background: var(--success-soft);
}

.analysis-footer {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 8px;
  padding: 12px var(--layout-pane-pad) 16px;
  border-top: 1px solid var(--border);
  background: var(--surface);
}

.analysis-footer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.selection-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
  color: var(--text-secondary);
  font-size: var(--text-xs);
  line-height: 1.6;
}

.apply-hint {
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
}

.analysis-apply {
  min-height: 40px;
  padding: 0 18px;
  flex: 0 0 auto;
}

.apply-error {
  margin: 0;
  padding: 8px 10px;
  border: 1px solid var(--danger-border);
  border-radius: var(--radius-xs);
  background: var(--danger-soft);
  color: var(--danger);
  font-size: var(--text-xs);
  line-height: 1.6;
}

.analysis-draft-footer {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 16px;
  padding: 10px var(--layout-pane-pad) 14px;
  border-top: 1px dashed var(--border);
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  line-height: 1.6;
}

@media (max-width: 767px) {
  .analysis-body {
    margin: 0 var(--layout-pane-pad-mobile);
    padding: 14px 0 10px 2px;
  }

  .analysis-head {
    padding-top: 8px;
    padding-bottom: 8px;
  }

  .analysis-meta {
    max-width: 100%;
    white-space: normal;
  }

  .analysis-actions {
    margin-left: 0;
  }

  .problem-card {
    grid-template-columns: 40px minmax(0, 1fr);
    padding-left: 10px;
  }

  .problem-check {
    width: 44px;
    height: 44px;
    margin: -10px -2px -8px -4px;
  }

  .analysis-footer {
    display: none;
  }

  .analysis-draft-footer {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .spinner {
    animation: none;
  }
}
</style>
