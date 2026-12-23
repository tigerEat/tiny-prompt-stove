<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useSettings } from '../composables/useSettings';
import { useTheme, type ThemeMode } from '../composables/useTheme';
import { setLocale, type Locale } from '../i18n';
import { getProvider, listProviders } from '../providers/registry';
import type { ProviderId } from '../providers/types';
import Icon from './Icon.vue';

const emit = defineEmits<{
  close: [];
}>();

const { t, locale } = useI18n();
const {
  state,
  storageError,
  save,
  clearStoredKey,
  apiKeyFor,
  modelFor,
  hasStoredKeyFor,
} = useSettings();
const { mode, setTheme } = useTheme();

const dialogRef = ref<HTMLDialogElement | null>(null);
const showKey = ref(false);
const saving = ref(false);
const error = ref('');

const draft = reactive<{
  modelId: ProviderId;
  model: string;
  thinking: boolean;
  key: string;
  remember: boolean;
}>({
  modelId: state.modelId,
  model: modelFor(state.modelId),
  thinking: state.thinking,
  key: apiKeyFor(state.modelId),
  remember: true,
});

const providers = listProviders();
const selectedProvider = computed(() => getProvider(draft.modelId));
const draftHasStoredKey = computed(() => hasStoredKeyFor(draft.modelId));

watch(
  () => draft.modelId,
  () => {
    error.value = '';
  },
);

onMounted(() => {
  dialogRef.value?.showModal();
});

function close(): void {
  if (dialogRef.value?.open) dialogRef.value.close();
}

function onBackdrop(event: MouseEvent): void {
  if (event.target === dialogRef.value) close();
}

async function onSave(): Promise<void> {
  const key = draft.key.trim();
  if (selectedProvider.value.requiresApiKey && !key) {
    error.value = t('settings.keyRequired');
    return;
  }
  if (selectedProvider.value.defaultModel && !draft.model.trim()) {
    error.value = t('settings.modelRequired');
    return;
  }

  saving.value = true;
  error.value = '';
  try {
    await save({
      modelId: draft.modelId,
      model: draft.model,
      thinking: draft.thinking,
      key,
      remember: draft.remember,
    });
    close();
  } catch {
    error.value = t('settings.saveFailed');
  } finally {
    saving.value = false;
  }
}

async function onDeleteKey(): Promise<void> {
  await clearStoredKey(draft.modelId);
  draft.key = '';
  draft.remember = false;
}

function chooseModel(modelId: ProviderId): void {
  draft.modelId = modelId;
  draft.key = apiKeyFor(modelId);
  draft.model = modelFor(modelId);
  draft.remember = true;
}

function onModelSelect(event: Event): void {
  chooseModel((event.target as HTMLSelectElement).value as ProviderId);
}

function chooseTheme(theme: ThemeMode): void {
  setTheme(theme);
}

function chooseLocale(next: Locale): void {
  setLocale(next);
}
</script>

<template>
  <dialog
    ref="dialogRef"
    class="settings-dialog"
    data-testid="settings-dialog"
    aria-labelledby="settings-title"
    @click="onBackdrop"
    @close="emit('close')"
  >
    <div class="settings-shell">
      <header class="settings-head">
        <h2 id="settings-title">{{ t('settings.title') }}</h2>
        <button type="button" class="icon-btn" data-testid="settings-close" :aria-label="t('settings.close')" @click="close">
          <Icon name="close" :size="16" />
        </button>
      </header>

      <div class="settings-body">
        <section class="setting">
          <label class="setting-label" for="model-select">{{ t('settings.model') }}</label>
          <select
            id="model-select"
            data-testid="settings-model-select"
            class="text-field model-select"
            :value="draft.modelId"
            @change="onModelSelect"
          >
            <option
              v-for="provider in providers"
              :key="provider.id"
              :value="provider.id"
              :data-testid="'settings-model-option-' + provider.id"
            >
              {{ t(provider.labelKey) }}
            </option>
          </select>
          <p v-if="draft.modelId === 'mock'" class="note">{{ t('settings.mockNote') }}</p>
        </section>

        <section v-if="selectedProvider.endpoint" class="setting">
          <span class="setting-label">{{ t('settings.apiEndpoint') }}</span>
          <code class="endpoint-field" data-testid="settings-api-endpoint">{{ selectedProvider.endpoint }}</code>
        </section>

        <section v-if="selectedProvider.defaultModel" class="setting">
          <label class="setting-label" for="api-model">{{ t('settings.apiModel') }}</label>
          <input
            id="api-model"
            data-testid="settings-model-name"
            v-model="draft.model"
            class="text-field"
            type="text"
            maxlength="100"
            autocomplete="off"
            spellcheck="false"
            :placeholder="selectedProvider.defaultModel"
          />
          <p class="note">{{ t('settings.apiModelNote') }}</p>
        </section>

        <section v-if="selectedProvider.requiresApiKey" class="setting">
          <label class="setting-label" for="api-key">
            {{ t('settings.apiKey') }}
            <span class="required-mark" data-testid="settings-api-key-required" aria-hidden="true">*</span>
            <span class="sr-only">{{ t('settings.required') }}</span>
          </label>
          <div class="key-field">
            <input
              id="api-key"
              data-testid="settings-api-key"
              v-model="draft.key"
              :type="showKey ? 'text' : 'password'"
              :placeholder="t('settings.keyPlaceholder')"
              autocomplete="off"
              spellcheck="false"
              autofocus
            />
            <button
              type="button"
              class="icon-btn"
              data-testid="settings-toggle-key-visibility"
              :aria-label="showKey ? t('settings.hideKey') : t('settings.showKey')"
              :title="showKey ? t('settings.hideKey') : t('settings.showKey')"
              @click="showKey = !showKey"
            >
              <Icon :name="showKey ? 'eye-off' : 'eye'" :size="16" />
            </button>
          </div>

          <label class="check-row">
            <input v-model="draft.remember" data-testid="settings-remember" type="checkbox" />
            <span>{{ t('settings.remember') }}</span>
          </label>
          <p class="note">{{ t('settings.keyNote') }}</p>
          <button v-if="draftHasStoredKey" type="button" class="link-btn danger-link" data-testid="settings-delete-key" @click="onDeleteKey">
            {{ t('settings.deleteKey') }}
          </button>
        </section>

        <section class="setting">
          <div class="switch-row">
            <span>{{ t('settings.thinking') }}</span>
            <input
              v-model="draft.thinking"
              data-testid="settings-thinking"
              type="checkbox"
              class="switch"
              :disabled="!selectedProvider.supportsThinking"
              :aria-label="t('settings.thinking')"
            />
          </div>
          <p class="note">
            {{
              selectedProvider.supportsThinking
                ? t('settings.thinkingNote')
                : t('settings.thinkingUnsupported')
            }}
          </p>
        </section>

        <section class="setting appearance-section">
          <span class="setting-label">{{ t('settings.appearance') }}</span>
          <div class="segmented" role="group" :aria-label="t('settings.appearance')" data-testid="settings-theme">
            <button type="button" data-testid="settings-theme-light" :class="{ selected: mode === 'light' }" @click="chooseTheme('light')">
              {{ t('settings.themeLight') }}
            </button>
            <button type="button" data-testid="settings-theme-dark" :class="{ selected: mode === 'dark' }" @click="chooseTheme('dark')">
              {{ t('settings.themeDark') }}
            </button>
            <button type="button" data-testid="settings-theme-system" :class="{ selected: mode === 'system' }" @click="chooseTheme('system')">
              {{ t('settings.themeSystem') }}
            </button>
          </div>

          <span class="setting-label language-label">{{ t('settings.language') }}</span>
          <div class="segmented" role="group" :aria-label="t('settings.language')" data-testid="settings-locale">
            <button type="button" data-testid="settings-locale-zh" :class="{ selected: locale === 'zh-CN' }" @click="chooseLocale('zh-CN')">
              中文
            </button>
            <button type="button" data-testid="settings-locale-en" :class="{ selected: locale === 'en' }" @click="chooseLocale('en')">
              English
            </button>
          </div>
        </section>

        <p v-if="error" class="form-error" role="alert" data-testid="settings-error">{{ error }}</p>
        <p v-if="storageError" class="form-note" role="status">{{ t('storage.warning') }}</p>
      </div>

      <footer class="settings-foot">
        <button type="button" class="btn btn-secondary" data-testid="settings-cancel" @click="close">
          {{ t('settings.cancel') }}
        </button>
        <button type="button" class="btn btn-primary" data-testid="settings-save" :disabled="saving" @click="onSave">
          {{ saving ? t('settings.save') + '…' : t('settings.save') }}
        </button>
      </footer>
    </div>
  </dialog>
</template>

<style scoped>
.settings-dialog {
  position: fixed;
  inset: 0 0 0 auto;
  width: 424px;
  max-width: 100%;
  height: 100dvh;
  max-height: 100dvh;
  margin: 0;
  padding: 0;
  border: 0;
  border-left: 1px solid var(--dialog-border);
  background-color: var(--dialog-bg);
  background-image:
    var(--sig-spine),
    var(--atmos-grain);
  background-size: 1px 100%, 192px 192px;
  background-blend-mode: normal, soft-light;
  color: var(--text-primary);
  box-shadow: var(--dialog-shadow);
  overflow: hidden;
  animation: settings-in var(--dur-panel) var(--ease);
}

.settings-dialog::backdrop {
  background: var(--dialog-scrim);
  animation: settings-fade var(--dur-base) var(--ease);
}

@keyframes settings-in {
  from {
    opacity: 0.4;
    transform: translateX(22px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes settings-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.settings-shell {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.settings-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: 64px;
  padding: 0 22px;
  border-bottom: 1px solid var(--border);
}

.settings-head::before {
  content: '';
  position: absolute;
  top: 0;
  left: 22px;
  width: 40px;
  height: 1px;
  background: var(--brand);
}

.settings-head h2 {
  position: relative;
  margin: 0;
  padding-left: 13px;
  font-family: var(--font-heading);
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0.06em;
}

.settings-head h2::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  width: 3px;
  height: 13px;
  margin-top: -6.5px;
  background: var(--brand);
}

.settings-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0 22px;
}

.setting {
  padding: 18px 0;
  border-bottom: 1px solid var(--border-hairline);
}

.setting:last-of-type {
  border-bottom: 0;
}

.setting-label {
  display: block;
  margin-bottom: 9px;
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  font-weight: 500;
  letter-spacing: 0.06em;
}

.required-mark {
  margin-left: 3px;
  color: var(--brand);
  font-weight: 600;
}

.segmented {
  display: flex;
  align-items: flex-end;
  border-bottom: 1px solid var(--tabs-rule);
}

.segmented button {
  position: relative;
  flex: 1;
  height: 34px;
  padding: 0 2px 9px;
  border: 0;
  background: transparent;
  color: var(--tabs-text);
  font-size: var(--text-sm);
  font-weight: 500;
  transition: color var(--dur-fast) var(--ease);
}

.segmented button + button {
  margin-left: 8px;
}

.segmented button::after {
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

.segmented button:hover {
  color: var(--tabs-text-hover);
}

.segmented button.selected {
  color: var(--tabs-text-active);
}

.segmented button.selected::after {
  transform: scaleX(1);
}

.key-field {
  display: flex;
  align-items: center;
  border: 1px solid var(--input-border);
  border-radius: var(--radius-xs);
  background: var(--input-bg);
  box-shadow: var(--input-inset-shadow);
  overflow: hidden;
  transition:
    border-color var(--dur-fast) var(--ease),
    box-shadow var(--dur-fast) var(--ease);
}

.key-field:hover {
  border-color: var(--input-border-hover);
}

.key-field:focus-within {
  border-color: var(--input-border-focus);
  box-shadow:
    var(--input-inset-shadow-soft),
    0 0 0 3px var(--input-ring);
}

.key-field input {
  flex: 1;
  min-width: 0;
  padding: 9px 11px;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--input-text);
  font-family: var(--font-mono);
  font-size: var(--text-sm);
  caret-color: var(--input-caret);
}

.key-field input::placeholder,
.text-field::placeholder {
  color: var(--input-placeholder);
}

.key-field .icon-btn {
  width: 36px;
  height: 36px;
  border-radius: 0;
  color: var(--text-muted);
}

.text-field {
  width: 100%;
  box-sizing: border-box;
  padding: 9px 11px;
  border: 1px solid var(--input-border);
  border-radius: var(--radius-xs);
  background: var(--input-bg);
  color: var(--input-text);
  font-size: var(--text-sm);
  caret-color: var(--input-caret);
  box-shadow: var(--input-inset-shadow);
  transition:
    border-color var(--dur-fast) var(--ease),
    box-shadow var(--dur-fast) var(--ease);
}

.model-select {
  cursor: pointer;
}

.endpoint-field {
  display: block;
  padding: 9px 11px;
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-xs);
  background: var(--surface-inset);
  color: var(--text-primary);
  font-family: var(--font-mono);
  font-size: var(--text-sm);
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.text-field:hover {
  border-color: var(--input-border-hover);
}

.text-field:focus {
  outline: none;
  border-color: var(--input-border-focus);
  box-shadow:
    var(--input-inset-shadow-soft),
    0 0 0 3px var(--input-ring);
}

.check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 11px;
  color: var(--text-secondary);
  font-size: var(--text-sm);
}

.check-row input {
  width: 14px;
  height: 14px;
  accent-color: var(--brand);
}

.note {
  margin: 7px 0 0;
  color: var(--text-muted);
  font-size: var(--text-xs);
  line-height: 1.6;
}

.danger-link {
  margin-top: 9px;
  color: var(--danger);
}

.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  color: var(--text-secondary);
  font-size: var(--text-sm);
}

.switch {
  appearance: none;
  position: relative;
  width: 36px;
  height: 20px;
  margin: 0;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-full);
  background: var(--surface-inset);
  cursor: pointer;
  transition:
    background-color var(--dur-fast) var(--ease),
    border-color var(--dur-fast) var(--ease);
}

.switch::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--text-secondary);
  transition: transform var(--dur-base) var(--ease);
}

.switch:checked {
  border-color: var(--brand-active);
  background: var(--brand);
}

.switch:checked::after {
  background: var(--on-brand);
  transform: translateX(16px);
}

.switch:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

.switch:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.form-error,
.form-note {
  margin: 13px 0;
  padding: 8px 10px;
  border: 1px solid var(--danger-border);
  border-left-width: 1px;
  background: var(--danger-soft);
  font-size: var(--text-xs);
  line-height: 1.55;
}

.form-error {
  color: var(--danger);
}

.form-note {
  border-color: var(--warning-border);
  background: var(--warning-soft);
  color: var(--warning);
}

.settings-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 15px 22px;
  border-top: 1px solid var(--border);
}

.language-label {
  margin-top: 17px;
}

.appearance-section {
  display: none;
}

@media (max-width: 767px) {
  .settings-dialog {
    inset: 0;
    width: 100%;
    height: 100dvh;
    max-height: 100dvh;
    border-left: 0;
    animation: settings-up var(--dur-panel) var(--ease);
  }

  .settings-head {
    height: 58px;
    padding: 0 18px;
  }

  .settings-head::before {
    left: 18px;
  }

  .settings-body {
    padding: 0 18px;
  }

  .settings-foot {
    padding: 13px 18px calc(13px + env(safe-area-inset-bottom));
  }

  .settings-foot .btn {
    flex: 1;
  }

  .appearance-section {
    display: block;
  }

  @keyframes settings-up {
    from {
      opacity: 0.4;
      transform: translateY(22px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
}
</style>
