<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useSettings } from '../composables/useSettings';
import { useTheme } from '../composables/useTheme';
import { toggleLocale } from '../i18n';
import { getProvider } from '../providers/registry';
import BrandMark from './BrandMark.vue';
import Icon from './Icon.vue';

const props = defineProps<{
  historyCount: number;
}>();

defineEmits<{
  'open-settings': [];
  'open-history': [];
}>();

const { t } = useI18n();
const { state, isKeyReady } = useSettings();
const { mode, system, cycle, toggleSystem } = useTheme();

const statusText = computed(() => {
  const model = t(getProvider(state.modelId).labelKey);
  if (state.modelId === 'mock') return t('header.modelMock', { model });
  return isKeyReady.value
    ? t('header.modelReady', { model })
    : t('header.modelNoKey', { model });
});

const statusClass = computed(() => {
  if (state.modelId === 'mock') return 'is-mock';
  return isKeyReady.value ? 'is-ready' : 'is-muted';
});

const themeIcon = computed(() => {
  if (mode.value === 'light') return 'sun';
  if (mode.value === 'dark') return 'moon';
  return 'monitor';
});

const themeLabel = computed(() => `${t('header.theme')} · ${t('header.themeMode.' + mode.value)}`);

const systemLabel = computed(
  () => `${t('header.system')} · ${t('header.systemMode.' + system.value)}`,
);

const systemButtonLabel = computed(() => t('header.systemMode.' + system.value));

const historyLabel = computed(() => {
  const base = t('header.history');
  const n = props.historyCount;
  if (n <= 0) return base;
  const count = n === 1 ? t('history.countOne', { n }) : t('history.count', { n });
  return `${base} · ${count}`;
});
</script>

<template>
  <header class="app-header">
    <div class="brand">
      <BrandMark class="brand-mark" :size="17" dot />
      <span class="brand-name">{{ t('app.brand') }}</span>
      <span class="brand-descriptor">{{ t('app.descriptor') }}</span>
    </div>

    <div class="header-actions">
      <button type="button" class="status-pill" data-testid="status-pill" @click="$emit('open-settings')">
        <span class="status-dot" :class="statusClass" aria-hidden="true"></span>
        <span class="status-text">{{ statusText }}</span>
      </button>

      <button
        type="button"
        class="text-btn history-toggle"
        data-testid="history-toggle"
        aria-haspopup="dialog"
        :aria-label="historyLabel"
        :title="historyLabel"
        @click="$emit('open-history')"
      >
        <Icon name="history" :size="14" />
        <span class="history-toggle-label">{{ t('header.history') }}</span>
        <span
          v-if="historyCount > 0"
          class="history-toggle-count"
          data-testid="history-toggle-count"
          aria-hidden="true"
        >{{ historyCount }}</span>
      </button>

      <button
        type="button"
        class="text-btn system-toggle"
        data-testid="system-toggle"
        :aria-label="systemLabel"
        :title="systemLabel"
        @click="toggleSystem"
      >
        {{ systemButtonLabel }}
      </button>

      <button
        type="button"
        class="icon-btn theme-toggle"
        data-testid="theme-toggle"
        :aria-label="themeLabel"
        :title="themeLabel"
        @click="cycle"
      >
        <Icon :name="themeIcon" />
      </button>

      <button
        type="button"
        class="text-btn locale-toggle"
        data-testid="locale-toggle"
        :aria-label="t('header.language')"
        :title="t('header.language')"
        @click="toggleLocale"
      >
        中 / EN
      </button>

      <button
        type="button"
        class="icon-btn"
        data-testid="settings-toggle"
        :aria-label="t('header.settings')"
        :title="t('header.settings')"
        @click="$emit('open-settings')"
      >
        <Icon name="settings" />
      </button>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 62px;
  padding: 0 24px;
  border-bottom: 1px solid var(--border);
  background-color: var(--surface-raised);
  background-image:
    linear-gradient(180deg, var(--atmos-topbar-veil-a), var(--atmos-topbar-veil-b)),
    var(--surface-texture);
  background-size: cover, var(--surface-texture-size);
  background-blend-mode: normal, soft-light;
  box-shadow: var(--shadow-panel);
}

.app-header::after {
  content: '';
  position: absolute;
  left: 24px;
  right: 24px;
  bottom: -1px;
  height: 1px;
  background: linear-gradient(
    90deg,
    var(--brand) 0,
    var(--border-brand) 74px,
    transparent 220px
  );
  opacity: 0.55;
  pointer-events: none;
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}

.brand-mark {
  width: 28px;
  height: 28px;
  padding: 5px;
  border: 1px solid var(--sig-border);
  border-radius: var(--sig-frame-radius);
  background: var(--sig-wash);
  color: var(--sig-ink);
  box-shadow: var(--sig-frame-shadow);
  transform: rotate(var(--sig-rotation));
}

.brand-name {
  font-family: var(--font-heading);
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0.08em;
  line-height: 1;
  white-space: nowrap;
}

.brand-descriptor {
  margin-left: 2px;
  padding-left: 12px;
  border-left: 1px solid var(--border-strong);
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  letter-spacing: 0.05em;
  white-space: nowrap;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 5px;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-xs);
  background: var(--atmos-bar-veil);
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  letter-spacing: 0.01em;
  white-space: nowrap;
  transition:
    border-color var(--dur-fast) var(--ease),
    color var(--dur-fast) var(--ease),
    background-color var(--dur-fast) var(--ease);
}

.status-pill:hover {
  border-color: var(--border-strong);
  background: var(--interactive-hover);
  color: var(--text-primary);
}

.status-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--text-muted);
  box-shadow: var(--status-halo-muted);
}

.status-dot.is-ready {
  background: var(--success);
  box-shadow: var(--status-halo-ok);
}

.status-dot.is-mock {
  background: var(--warning);
  box-shadow: var(--status-halo-warm);
}

.locale-toggle {
  margin-left: 2px;
}

.system-toggle {
  letter-spacing: 0.12em;
}

.history-toggle {
  gap: 6px;
  padding: 0 9px 0 8px;
  color: var(--text-secondary);
  font-family: var(--font-body);
  font-size: var(--text-xs);
  font-weight: 500;
  letter-spacing: 0.03em;
}

.history-toggle-count {
  display: inline-grid;
  place-items: center;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: var(--radius-xs);
  background: var(--sig-wash);
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0;
  line-height: 1;
}

@media (max-width: 1023px) {
  .history-toggle {
    gap: 4px;
    padding: 0 7px;
  }

  .history-toggle-label {
    display: none;
  }
}

@media (max-width: 899px) {
  .brand-descriptor {
    display: none;
  }
}

@media (max-width: 1023px) {
  .system-toggle {
    display: none;
  }
}

@media (max-width: 767px) {
  .app-header {
    height: 54px;
    padding: 0 16px;
    gap: 10px;
  }

  .app-header::after {
    left: 16px;
    right: 16px;
  }

  .brand {
    gap: 9px;
  }

  .brand-mark {
    width: 26px;
    height: 26px;
    padding: 4.5px;
  }

  .brand-descriptor,
  .status-pill,
  .theme-toggle,
  .locale-toggle {
    display: none;
  }

  .brand-name {
    font-size: 16px;
    letter-spacing: 0.1em;
  }

  .history-toggle {
    min-width: 32px;
    height: 32px;
    padding: 0 8px;
  }
}
</style>
