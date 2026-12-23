<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useCopyFeedback } from '../composables/useCopyFeedback';
import { resolveCodeLanguage } from '../utils/code-language';
import type { CodeToken } from '../utils/highlighter';
import Icon from './Icon.vue';

interface HighlightedSource {
  code: string;
  lang: string;
  lines: CodeToken[][];
}

/** Beyond these bounds syntax highlighting costs more than it is worth. */
const MAX_HIGHLIGHT_CHARS = 100_000;
const MAX_HIGHLIGHT_LINES = 1_000;

const props = withDefaults(
  defineProps<{
    /** Verbatim source between the fences; never re-parsed as Markdown. */
    code: string;
    /** Fence info string, e.g. `sql` or `js title=demo`. */
    lang?: string;
  }>(),
  { lang: '' },
);

const { t } = useI18n();

const language = computed(() => resolveCodeLanguage(props.lang));
const languageLabel = computed(() => {
  const lang = language.value;
  if (lang.id) return t(`code.languages.${lang.id}`);
  return lang.label || (lang.plain ? t('code.plain') : '');
});

/** Rendering normalizes line endings; the clipboard keeps the source's own. */
const displayCode = computed(() => props.code.replace(/\r\n?/g, '\n'));

/**
 * Very large fenced blocks render as one plain text node. Shiki would turn
 * them into tens of thousands of styled spans, which mainly slows scrolling.
 */
const tooLarge = computed(() => {
  const code = displayCode.value;
  if (code.length > MAX_HIGHLIGHT_CHARS) return true;
  let lines = 1;
  for (let index = code.indexOf('\n'); index !== -1; index = code.indexOf('\n', index + 1)) {
    lines += 1;
    if (lines > MAX_HIGHLIGHT_LINES) return true;
  }
  return false;
});

const highlighted = shallowRef<HighlightedSource | null>(null);
let requestId = 0;

watch(
  [() => displayCode.value, () => language.value.id, tooLarge],
  async ([code, lang, large]) => {
    const current = ++requestId;
    if (!lang || large) {
      highlighted.value = null;
      return;
    }

    try {
      const { highlightCode } = await import('../utils/highlighter');
      const tokens = await highlightCode(code, lang);
      if (current !== requestId) return;
      highlighted.value = { code, lang, lines: tokens };
    } catch {
      // A grammar/engine failure must never hide the source; fall back to plain.
      if (current === requestId) highlighted.value = null;
    }
  },
  { immediate: true },
);

const lines = computed<CodeToken[][]>(() => {
  const active = highlighted.value;
  if (active && active.code === displayCode.value && active.lang === language.value.id) {
    return active.lines.length > 0 ? active.lines : [[]];
  }
  return displayCode.value.split('\n').map((line) =>
    line
      ? [
          {
            content: line,
            italic: false,
            bold: false,
            underline: false,
            strikethrough: false,
          },
        ]
      : [],
  );
});

const highlightedNow = computed(
  () =>
    highlighted.value !== null &&
    highlighted.value.code === displayCode.value &&
    highlighted.value.lang === language.value.id,
);

function hasTokenStyle(token: CodeToken): boolean {
  return Boolean(
    token.color || token.italic || token.bold || token.underline || token.strikethrough,
  );
}

function tokenStyle(token: CodeToken): Record<string, string> | undefined {
  return token.color ? { color: token.color } : undefined;
}

function tokenClasses(token: CodeToken): string[] {
  const classes: string[] = [];
  if (token.italic) classes.push('is-italic');
  if (token.bold) classes.push('is-bold');
  if (token.underline) classes.push('is-underline');
  if (token.strikethrough) classes.push('is-strike');
  return classes;
}

const { copyState, copyLabel, copyIcon, copy } = useCopyFeedback({
  text: () => props.code,
  keys: { idle: 'code.copy', copied: 'code.copied', failed: 'code.copyFailed' },
});
</script>

<template>
  <div
    class="md-code-block"
    data-testid="code-block"
    :data-lang="language.id ?? 'text'"
    :data-language="language.id ?? 'text'"
    :data-highlighted="highlightedNow ? 'true' : 'false'"
  >
    <div class="md-code-head">
      <span class="md-code-lang" data-testid="code-lang">{{ languageLabel }}</span>
      <button
        type="button"
        class="md-code-copy"
        data-testid="code-copy"
        :class="{ 'is-copied': copyState === 'copied', 'is-failed': copyState === 'failed' }"
        :aria-label="copyLabel"
        :title="copyLabel"
        @click="copy"
      >
        <Icon :name="copyIcon" :size="13" />
        <span class="md-code-copy-label">{{ copyLabel }}</span>
      </button>
    </div>
    <pre v-if="tooLarge" class="md-code-pre md-code"><code class="md-code-code" data-testid="code-source">{{ displayCode }}</code></pre>
    <pre v-else class="md-code-pre md-code shiki"><code class="md-code-code shiki-code" data-testid="code-source"><span v-for="(line, lineIndex) in lines" :key="lineIndex" class="md-code-line"><template v-for="(token, tokenIndex) in line" :key="tokenIndex"><span v-if="hasTokenStyle(token)" class="md-token" data-testid="code-token" :class="tokenClasses(token)" :style="tokenStyle(token)">{{ token.content }}</span><template v-else>{{ token.content }}</template></template>{{ lineIndex < lines.length - 1 ? '\n' : '' }}</span></code></pre>
  </div>
</template>

<style scoped>
.md-code-block {
  margin: 0 0 14px;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--radius-xs);
  background:
    var(--atmos-panel-sheen),
    var(--surface-inset);
}

.md-code-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: 5px 8px 5px 12px;
  border-bottom: 1px solid var(--border-hairline);
  background: var(--surface);
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  letter-spacing: 0.02em;
}

.md-code-lang {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.md-code-copy {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  border: 1px solid transparent;
  border-radius: var(--radius-xs);
  background: transparent;
  color: var(--text-muted);
  font: inherit;
  letter-spacing: inherit;
  line-height: 1.4;
  cursor: pointer;
  transition:
    color var(--dur-fast) var(--ease),
    background var(--dur-fast) var(--ease),
    border-color var(--dur-fast) var(--ease);
}

.md-code-copy:hover {
  border-color: var(--border);
  background: var(--interactive-hover);
  color: var(--text-primary);
}

.md-code-copy.is-copied {
  border-color: var(--success-border);
  color: var(--success);
}

.md-code-copy.is-failed {
  border-color: var(--danger-border);
  color: var(--danger);
}

.md-code-pre {
  margin: 0;
  padding: 11px 14px;
  overflow: auto;
  color: var(--syntax-fg);
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.7;
  tab-size: 2;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.md-code-code {
  font: inherit;
  color: inherit;
}

.md-token.is-italic {
  font-style: italic;
}

.md-token.is-bold {
  font-weight: 650;
}

.md-token.is-underline {
  text-decoration: underline;
}

.md-token.is-strike {
  text-decoration: line-through;
}

@media (max-width: 767px) {
  .md-code-copy-label {
    display: none;
  }

  .md-code-copy {
    padding: 4px;
  }
}
</style>
