<template>
  <div class="form-wrap" :style="themeVars">
    <!-- Field: Reuse a saved provider (auto-fills endpoint + API Key) -->
    <div v-if="!isEditMode && savedProviders.length" class="field">
      <label class="field-label">{{ t('savedProvider') }}</label>
      <div class="combobox" :class="{ open: providerOpen }">
        <div class="combo-input-row">
          <SvgIcon name="server" :size="15" color="var(--text-dim)" class="field-icon" />
          <input
            ref="providerInputRef"
            v-model="providerQuery"
            class="combo-input"
            :placeholder="t('savedProviderPlaceholder')"
            autocomplete="off"
            @focus="providerOpen = true"
            @blur="onProviderBlur"
            @input="providerOpen = true"
            @keydown.enter.prevent="selectSavedProvider(filteredSavedProviders[0])"
            @keydown.escape.stop="providerOpen = false"
            @keydown.tab="providerOpen = false"
          />
          <button
            v-if="providerQuery"
            type="button"
            class="combo-clear"
            tabindex="-1"
            @mousedown.prevent="providerQuery = ''; providerOpen = false"
          >
            <SvgIcon name="close" :size="12" color="var(--text-dim)" />
          </button>
          <button type="button" class="combo-arrow" tabindex="-1" @mousedown.prevent="toggleProviderDropdown">
            <SvgIcon :name="providerOpen ? 'chevronUp' : 'chevronDown'" :size="14" color="var(--text-dim)" />
          </button>
        </div>
        <div v-if="providerOpen && filteredSavedProviders.length" class="dropdown">
          <button
            v-for="opt in filteredSavedProviders"
            :key="opt.endpoint"
            type="button"
            class="dropdown-item has-logo"
            :class="{ active: selectedSavedProvider?.endpoint === opt.endpoint }"
            @mousedown.prevent="selectSavedProvider(opt)"
          >
            <img
              v-if="opt.icon"
              class="item-logo"
              :src="logoUrl(opt.icon)"
              :alt="opt.label"
              width="16"
              height="16"
              @error="onLogoError($event, opt.icon)"
            />
            <span class="item-label">{{ opt.label }}</span>
            <span class="item-url">{{ opt.endpoint }}</span>
            <SvgIcon v-if="selectedSavedProvider?.endpoint === opt.endpoint" name="check" :size="13" color="var(--primary)" class="item-check" />
          </button>
        </div>
      </div>
      <span v-if="providerStatus" class="field-hint">{{ providerStatus }}</span>
    </div>

    <!-- Field: API Endpoint -->
    <div class="field">
      <label class="field-label">
        {{ t('endpoint') }}
        <span class="required">*</span>
      </label>
      <div class="combobox" :class="{ open: endpointOpen, error: errors.endpoint }">
        <div class="combo-input-row">
          <img v-if="selectedProvider" class="field-icon provider-logo" :src="logoUrl(selectedProvider.icon)" :alt="selectedProvider.label" width="16" height="16" @error="onLogoError($event, selectedProvider.icon)" />
          <SvgIcon v-else name="globe" :size="15" color="var(--text-dim)" class="field-icon" />
          <input
            ref="endpointInputRef"
            v-model="form.endpoint"
            class="combo-input"
            :placeholder="t('endpointPlaceholder')"
            autocomplete="off"
            @focus="endpointOpen = true"
            @blur="onEndpointBlur"
            @input="filterEndpoints"
            @keydown.enter.prevent="selectEndpointOption(filteredEndpoints[0])"
            @keydown.escape.stop="endpointOpen = false"
            @keydown.tab="endpointOpen = false"
          />
          <button
            v-if="form.endpoint"
            type="button"
            class="combo-clear"
            tabindex="-1"
            @mousedown.prevent="form.endpoint = ''; endpointOpen = false"
          >
            <SvgIcon name="close" :size="12" color="var(--text-dim)" />
          </button>
          <button
            type="button"
            class="combo-arrow"
            tabindex="-1"
            @mousedown.prevent="toggleEndpointDropdown"
          >
            <SvgIcon :name="endpointOpen ? 'chevronUp' : 'chevronDown'" :size="14" color="var(--text-dim)" />
          </button>
        </div>
        <div v-if="endpointOpen && filteredEndpoints.length" class="dropdown">
          <button
            v-for="opt in filteredEndpoints"
            :key="opt.url"
            type="button"
            class="dropdown-item has-logo"
            :class="{ active: form.endpoint === opt.url }"
            @mousedown.prevent="selectEndpointOption(opt)"
          >
            <img class="item-logo" :src="logoUrl(opt.icon)" :alt="opt.label" width="16" height="16" @error="onLogoError($event, opt.icon)" />
            <span class="item-label">{{ opt.label }}</span>
            <span class="item-url">{{ opt.url }}</span>
            <SvgIcon v-if="form.endpoint === opt.url" name="check" :size="13" color="var(--primary)" class="item-check" />
          </button>
        </div>
      </div>
      <span v-if="errors.endpoint" class="field-error">
        <SvgIcon name="alertCircle" :size="12" color="var(--error)" />
        {{ errors.endpoint }}
      </span>
    </div>

    <!-- Field: API Key -->
    <div class="field">
      <label class="field-label">{{ t('apiKey') }}</label>
      <div class="input-wrap">
        <SvgIcon name="key" :size="15" color="var(--text-dim)" class="field-icon" />
        <input
          v-model="form.apiKey"
          :type="showKey ? 'text' : 'password'"
          class="text-input has-two-right"
          :placeholder="isEditMode ? t('apiKeyEditPlaceholder') : t('apiKeyPlaceholder')"
          autocomplete="new-password"
          spellcheck="false"
        />
        <button
          v-show="form.apiKey"
          type="button"
          class="eye-btn"
          style="right: 34px"
          tabindex="-1"
          @click="form.apiKey = ''"
        >
          <SvgIcon name="close" :size="12" color="var(--text-dim)" />
        </button>
        <button
          type="button"
          class="eye-btn"
          tabindex="-1"
          @click="showKey = !showKey"
        >
          <SvgIcon :name="showKey ? 'eyeOff' : 'eye'" :size="15" color="var(--text-dim)" />
        </button>
      </div>
    </div>

    <!-- Field: Model -->
    <div class="field">
      <label class="field-label">
        {{ t('model') }}
        <span class="required">*</span>
      </label>
      <div class="combobox" :class="{ open: modelOpen, error: errors.modelName }">
        <div class="combo-input-row">
          <SvgIcon name="cpu" :size="15" color="var(--text-dim)" class="field-icon" />
          <input
            ref="modelInputRef"
            v-model="form.modelName"
            class="combo-input"
            :placeholder="t('modelPlaceholder')"
            autocomplete="off"
            @focus="onModelFocus"
            @blur="onModelBlur"
            @input="filterModels"
            @keydown.enter.prevent="selectModelOption(filteredModels[0])"
            @keydown.escape.stop="modelOpen = false"
            @keydown.tab="modelOpen = false"
          />
          <button
            v-if="form.modelName"
            type="button"
            class="combo-clear"
            tabindex="-1"
            @mousedown.prevent="form.modelName = ''; modelOpen = false"
          >
            <SvgIcon name="close" :size="12" color="var(--text-dim)" />
          </button>
          <button
            v-if="form.endpoint"
            type="button"
            class="combo-icon-btn"
            :title="t('refreshModels')"
            :aria-label="t('refreshModels')"
            tabindex="-1"
            :disabled="loadingModels"
            @mousedown.prevent="refreshModels"
          >
            <SvgIcon name="refresh" :size="13" color="var(--text-dim)" :class="{ spin: loadingModels }" />
          </button>
          <button
            type="button"
            class="combo-arrow"
            tabindex="-1"
            @mousedown.prevent="toggleModelDropdown"
          >
            <SvgIcon :name="modelOpen ? 'chevronUp' : 'chevronDown'" :size="14" color="var(--text-dim)" />
          </button>
        </div>
        <div
          v-if="modelOpen && (filteredModels.length || loadingModels || (form.endpoint && !fetchedModels.length))"
          class="dropdown"
        >
          <div v-if="loadingModels" class="dropdown-loading">
            <SvgIcon name="loader" :size="14" color="var(--text-dim)" class="spin" />
            <span>{{ t('loadingModels') }}</span>
          </div>
          <div v-else-if="!filteredModels.length" class="dropdown-loading">
            <span>{{ t('noModels') }}</span>
          </div>
          <template v-else>
            <button
              v-for="opt in filteredModels"
              :key="opt.id"
              type="button"
              class="dropdown-item"
              :class="{ active: form.modelName === opt.id }"
              @mousedown.prevent="selectModelOption(opt)"
            >
              <span class="item-label">{{ opt.id }}</span>
              <span v-if="opt.desc" class="item-url">{{ opt.desc }}</span>
              <SvgIcon v-if="form.modelName === opt.id" name="check" :size="13" color="var(--primary)" class="item-check" />
            </button>
          </template>
        </div>
      </div>
      <span v-if="errors.modelName" class="field-error">
        <SvgIcon name="alertCircle" :size="12" color="var(--error)" />
        {{ errors.modelName }}
      </span>
    </div>

    <!-- Field: Display Name -->
    <div class="field">
      <label class="field-label">{{ t('displayName') }}</label>
      <div class="input-wrap">
        <SvgIcon name="tag" :size="15" color="var(--text-dim)" class="field-icon" />
        <input
          v-model="form.displayName"
          class="text-input"
          :placeholder="t('displayNamePlaceholder')"
          autocomplete="off"
        />
        <button
          v-show="form.displayName"
          type="button"
          class="eye-btn"
          tabindex="-1"
          @click="form.displayName = ''"
        >
          <SvgIcon name="close" :size="12" color="var(--text-dim)" />
        </button>
      </div>
    </div>

    <!-- 火山方舟套餐用量查询 AK/SK（可选） -->
    <div v-if="showArkUsageFields" class="ark-usage">
      <p class="ark-usage-hint">{{ t('arkUsageHint') }}</p>
      <div class="field">
        <label class="field-label">{{ t('accessKeyId') }}</label>
        <div class="input-wrap">
          <SvgIcon name="key" :size="15" color="var(--text-dim)" class="field-icon" />
          <input
            v-model="form.accessKeyId"
            class="text-input"
            :placeholder="akskPlaceholder"
            autocomplete="off"
            spellcheck="false"
          />
        </div>
      </div>
      <div class="field">
        <label class="field-label">{{ t('secretAccessKey') }}</label>
        <div class="input-wrap">
          <SvgIcon name="key" :size="15" color="var(--text-dim)" class="field-icon" />
          <input
            v-model="form.secretAccessKey"
            type="password"
            class="text-input"
            :placeholder="akskPlaceholder"
            autocomplete="new-password"
            spellcheck="false"
          />
        </div>
      </div>
    </div>

    <!-- Test Result Banner -->
    <Transition name="banner">
      <div v-if="testResult" class="test-banner" :class="testResult.ok ? 'ok' : 'fail'">
        <SvgIcon :name="testResult.ok ? 'checkCircle' : 'xCircle'" :size="15" :color="testResult.ok ? 'var(--success)' : 'var(--error)'" />
        <span>{{ testResult.message }}</span>
      </div>
    </Transition>

    <!-- Actions -->
    <div class="actions">
      <button type="button" class="btn btn-ghost" @click="emit('cancel')">{{ t('cancel') }}</button>
      <div class="actions-right">
        <button type="button" class="btn btn-outline" :disabled="testing" @click="handleTest">
          <SvgIcon v-if="testing" name="loader" :size="14" color="currentColor" class="spin" />
          <SvgIcon v-else name="zap" :size="14" color="currentColor" />
          {{ testing ? t('testing') : t('test') }}
        </button>
        <button
          v-if="!isEditMode"
          type="button"
          class="btn btn-outline"
          :disabled="saving || savingAndUse"
          @click="handleSave(true)"
        >
          <SvgIcon v-if="savingAndUse" name="loader" :size="14" color="currentColor" class="spin" />
          <SvgIcon v-else name="star" :size="14" color="currentColor" />
          {{ savingAndUse ? t('saving') : t('saveAndUse') }}
        </button>
        <button type="button" class="btn btn-primary" :disabled="saving || savingAndUse" @click="handleSave(false)">
          <SvgIcon v-if="saving" name="loader" :size="14" color="currentColor" class="spin" />
          <SvgIcon v-else name="check" :size="14" color="currentColor" />
          {{ saving ? t('saving') : t('save') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import SvgIcon from '../icons/SvgIcon.vue';
import { useI18n, resolveLocale, SUPPORTED_LOCALES, DEFAULT_LOCALE } from '../i18n/useI18n.js';
import { PROVIDERS } from '../utils/providers.js';
import { logoCandidatesForIcon, providerIconForEndpoint } from '../utils/providerLogo.js';
import { themeVarsFor } from '../utils/theme.js';

const props = defineProps({
  /** Base URL for the API middleware, e.g. '/api/ai-model' */
  apiBase: { type: String, default: '/api/ai-model' },
  /** Pre-fill values for editing an existing model */
  initial: { type: Object, default: null },
  /** Current theme: 'dark' | 'light' */
  theme: { type: String, default: 'dark' },
  /** Saved models from SavedModelList — used to group providers & reuse their API Key. */
  savedModels: { type: Array, default: () => [] },
  /** Saved provider groups ({ endpoint, label, icon, keyCount }); falls back to savedModels. */
  savedProviders: { type: Array, default: null },  theme: { type: String, default: 'dark' },
  /**
   * UI language: 'zh-CN' | 'en-US'.
   * Falls back to 'zh-CN' for unsupported values.
   */
  locale: {
    type: String,
    default: DEFAULT_LOCALE,
    validator: (v) => SUPPORTED_LOCALES.includes(v) || v == null || v === '',
  },
});

const localeRef = computed(() => resolveLocale(props.locale));
const { t } = useI18n(localeRef);

// 编辑已有模型：initial 带 id，保存走 PUT /models/:id，API Key 留空表示保持原 Key
const isEditMode = computed(() => props.initial?.id != null);

const themeVars = computed(() => themeVarsFor(props.theme));

function logoUrl(icon) {
  return logoCandidatesForIcon(icon, props.theme)[0] || '';
}

// CDN 镜像依次回退，全部失败再隐藏破图
function onLogoError(e, icon) {
  const img = e.target;
  const list = logoCandidatesForIcon(icon, props.theme);
  const next = Number(img.dataset.candidate || 0) + 1;
  if (next < list.length) {
    img.dataset.candidate = String(next);
    img.src = list[next];
  } else {
    img.style.display = 'none';
  }
}

const emit = defineEmits(['save', 'cancel', 'test-success', 'test-fail']);

// ===== State =====

const form = ref({
  endpoint: props.initial?.endpoint ?? '',
  modelName: props.initial?.modelName ?? '',
  displayName: props.initial?.displayName ?? '',
  apiKey: props.initial?.apiKey ?? '',
  accessKeyId: props.initial?.accessKeyId ?? '',
  secretAccessKey: props.initial?.secretAccessKey ?? '',
});

// 火山方舟 Agent Plan / Coding Plan 的用量查询需要账号 AK/SK
const showArkUsageFields = computed(() =>
  /volces\.com\/api\/(plan|coding)/i.test(form.value.endpoint.trim())
);
const akskPlaceholder = computed(() =>
  isEditMode.value && props.initial?.hasAkSk ? t('akskEditPlaceholder') : t('akskPlaceholder')
);

const errors = ref({ endpoint: '', modelName: '' });
const showKey = ref(false);
const saving = ref(false);
const savingAndUse = ref(false);
const testing = ref(false);
const testResult = ref(null);

// Endpoint combobox
const endpointOpen = ref(false);
const endpointInputRef = ref(null);
const endpointQuery = ref('');

// Model combobox
const modelOpen = ref(false);
const modelInputRef = ref(null);
const modelQuery = ref('');
const loadingModels = ref(false);
const fetchedModels = ref([]);

const localizedProviders = computed(() =>
  PROVIDERS.map(p => ({ ...p, label: t(`provider.${p.id}`) }))
);

// ===== Saved provider reuse =====
const providerOpen = ref(false);
const providerInputRef = ref(null);
const providerQuery = ref('');
const providerStatus = ref('');
const providerLoading = ref(false);
let providerRequestId = 0;

const savedProvidersNormalized = computed(() => {
  if (Array.isArray(props.savedProviders)) return props.savedProviders;
  const byEndpoint = new Map();
  for (const m of props.savedModels || []) {
    const endpoint = typeof m?.endpoint === 'string' ? m.endpoint.trim().replace(/\/+$/, '') : '';
    if (!endpoint) continue;
    const preset = localizedProviders.value.find(p => p.url === endpoint);
    const entry = byEndpoint.get(endpoint) || {
      endpoint,
      label: preset?.label || endpoint,
      icon: preset?.icon || providerIconForEndpoint(endpoint) || '',
      keyCount: 0,
      models: [],
    };
    entry.keyCount += 1;
    if (typeof m.modelName === 'string' && m.modelName) entry.models.push(m.modelName);
    byEndpoint.set(endpoint, entry);
  }
  return Array.from(byEndpoint.values());
});

const filteredSavedProviders = computed(() => {
  const q = providerQuery.value.trim().toLowerCase();
  if (!q) return savedProvidersNormalized.value;
  return savedProvidersNormalized.value.filter(p =>
    p.label.toLowerCase().includes(q) || p.endpoint.toLowerCase().includes(q)
  );
});

const selectedSavedProvider = computed(() =>
  savedProvidersNormalized.value.find(p => p.endpoint === form.value.endpoint.trim().replace(/\/+$/, ''))
);

function toggleProviderDropdown() {
  providerOpen.value = !providerOpen.value;
  if (providerOpen.value) providerInputRef.value?.focus();
}
function onProviderBlur() {
  setTimeout(() => { providerOpen.value = false; }, 150);
}

/** 选中已保存供应商：自动填接口地址 + 从后端取回明文 Key（并刷新模型列表） */
async function selectSavedProvider(opt) {
  if (!opt) return;
  providerQuery.value = opt.label;
  providerOpen.value = false;
  providerStatus.value = '';
  form.value.endpoint = opt.endpoint;
  endpointQuery.value = opt.endpoint;
  errors.value.endpoint = '';
  fetchModelsForEndpoint(opt.endpoint);
  const reqId = ++providerRequestId;
  providerLoading.value = true;
  try {
    const res = await fetch(
      `${props.apiBase}/provider-credential?endpoint=${encodeURIComponent(opt.endpoint)}`
    );
    if (!res.ok) {
      providerStatus.value = t('savedProviderKeyFailed');
      return;
    }
    const data = await res.json();
    if (reqId !== providerRequestId) return;
    if (data?.apiKey) {
      form.value.apiKey = data.apiKey;
      providerStatus.value = t('savedProviderFilled');
    }
    if (data?.accessKeyId) form.value.accessKeyId = data.accessKeyId;
    if (data?.secretAccessKey) form.value.secretAccessKey = data.secretAccessKey;
  } catch {
    if (reqId === providerRequestId) providerStatus.value = t('savedProviderKeyFailed');
  } finally {
    if (reqId === providerRequestId) providerLoading.value = false;
  }
}

const selectedProvider = computed(() => localizedProviders.value.find(p => p.url === form.value.endpoint));

const filteredEndpoints = computed(() => {
  const list = localizedProviders.value;
  const q = endpointQuery.value.toLowerCase();
  if (!q) return list;
  return list.filter(p =>
    p.label.toLowerCase().includes(q) || p.url.toLowerCase().includes(q)
  );
});

function filterEndpoints() {
  endpointQuery.value = form.value.endpoint;
  endpointOpen.value = true;
  testResult.value = null;
}

function toggleEndpointDropdown() {
  endpointOpen.value = !endpointOpen.value;
  if (endpointOpen.value) endpointInputRef.value?.focus();
}

function selectEndpointOption(opt) {
  if (!opt) return;
  form.value.endpoint = opt.url;
  endpointQuery.value = opt.url;
  endpointOpen.value = false;
  errors.value.endpoint = '';
  testResult.value = null;
  // auto-fetch models for known provider
  fetchModelsForEndpoint(opt.url);
}

function onEndpointBlur() {
  setTimeout(() => { endpointOpen.value = false; }, 150);
}

// ===== Model combobox =====

const filteredModels = computed(() => {
  const q = modelQuery.value.toLowerCase();
  if (!q) return fetchedModels.value;
  return fetchedModels.value.filter(m =>
    m.id.toLowerCase().includes(q) || (m.desc || '').toLowerCase().includes(q)
  );
});

function filterModels() {
  modelQuery.value = form.value.modelName;
  modelOpen.value = true;
  testResult.value = null;
}

function toggleModelDropdown() {
  modelOpen.value = !modelOpen.value;
  if (modelOpen.value) {
    modelInputRef.value?.focus();
    if (!fetchedModels.value.length && form.value.endpoint) {
      fetchModelsForEndpoint(form.value.endpoint);
    }
  }
}

function selectModelOption(opt) {
  if (!opt) return;
  form.value.modelName = opt.id;
  modelQuery.value = opt.id;
  modelOpen.value = false;
  errors.value.modelName = '';
  testResult.value = null;
}

function onModelFocus() {
  modelOpen.value = true;
  if (!fetchedModels.value.length && form.value.endpoint) {
    fetchModelsForEndpoint(form.value.endpoint);
  }
}

function onModelBlur() {
  setTimeout(() => { modelOpen.value = false; }, 150);
}

/** 手动刷新模型列表：重新拉取当前接口地址的模型并展开下拉框 */
function refreshModels() {
  const endpoint = form.value.endpoint.trim();
  if (!endpoint || loadingModels.value) return;
  modelQuery.value = '';
  modelOpen.value = true;
  fetchModelsForEndpoint(endpoint);
}

let modelsRequestId = 0;

async function fetchModelsForEndpoint(endpoint) {
  if (!endpoint) return;
  const reqId = ++modelsRequestId;
  loadingModels.value = true;
  try {
    const headers = {};
    const key = form.value.apiKey.trim();
    if (key) headers['x-api-key'] = key;

    const res = await fetch(
      `${props.apiBase}/models?endpoint=${encodeURIComponent(endpoint)}`,
      { headers }
    );
    if (res.ok) {
      const data = await res.json();
      // 连续切换接口地址/刷新时只认最后一次请求，避免旧响应覆盖新列表
      if (reqId !== modelsRequestId) return;
      fetchedModels.value = (data.models || []).map(m =>
        typeof m === 'string' ? { id: m } : m
      );
    }
  } catch {
    // network error — silently ignore, user can type manually
  } finally {
    if (reqId === modelsRequestId) loadingModels.value = false;
  }
}

// Sync form when `initial` prop changes (e.g. switching between edit targets)
watch(() => props.initial, (val) => {
  form.value = {
    endpoint:        val?.endpoint        ?? '',
    modelName:       val?.modelName       ?? '',
    displayName:     val?.displayName     ?? '',
    apiKey:          val?.apiKey          ?? '',
    accessKeyId:     val?.accessKeyId     ?? '',
    secretAccessKey: val?.secretAccessKey ?? '',
  };
  errors.value = { endpoint: '', modelName: '' };
  testResult.value = null;
  endpointQuery.value = '';
  modelQuery.value = '';
  providerQuery.value = '';
  providerStatus.value = '';
  providerRequestId += 1;
  providerLoading.value = false;  endpointQuery.value = '';
  modelQuery.value = '';
  fetchedModels.value = [];
  // 作废仍在途的模型列表请求，避免旧目标的响应回填到当前表单
  modelsRequestId += 1;
  loadingModels.value = false;
});

// Re-fetch model list when API Key is filled in (enables live model list)
watch(() => form.value.apiKey, (newKey, oldKey) => {
  const hadKey = oldKey && oldKey.trim().length > 0;
  const hasKey = newKey && newKey.trim().length > 0;
  // Only refresh when key transitions from empty→filled or filled→empty
  if (hadKey !== hasKey && form.value.endpoint) {
    fetchModelsForEndpoint(form.value.endpoint);
  }
});

// ===== Validation =====

function validate() {
  errors.value = { endpoint: '', modelName: '' };
  let ok = true;
  if (!form.value.endpoint.trim()) {
    errors.value.endpoint = t('errEndpointRequired');
    ok = false;
  }
  if (!form.value.modelName.trim()) {
    errors.value.modelName = t('errModelRequired');
    ok = false;
  }
  return ok;
}

// ===== Actions =====

async function handleTest() {
  if (!validate()) return;
  testing.value = true;
  testResult.value = null;
  try {
    const res = await fetch(`${props.apiBase}/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: props.initial?.id ?? undefined,
        endpoint: form.value.endpoint,
        modelName: form.value.modelName,
        apiKey: form.value.apiKey,
      }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      testResult.value = { ok: true, message: data.message || t('okDefault') };
      emit('test-success', data);
    } else {
      testResult.value = { ok: false, message: data.message || t('failDefault') };
      emit('test-fail', data);
    }
  } catch (e) {
    testResult.value = { ok: false, message: `${t('networkError')}: ${e.message}` };
    emit('test-fail', { message: e.message });
  } finally {
    testing.value = false;
  }
}

async function handleSave(makeDefault = false) {
  if (!validate()) return;
  if (makeDefault) savingAndUse.value = true;
  else saving.value = true;
  try {
    const payload = {
      endpoint: form.value.endpoint.trim(),
      modelName: form.value.modelName.trim(),
      displayName: form.value.displayName.trim() || form.value.modelName.trim(),
      apiKey: form.value.apiKey,
    };
    if (showArkUsageFields.value) {
      payload.accessKeyId = form.value.accessKeyId.trim();
      payload.secretAccessKey = form.value.secretAccessKey.trim();
    }
    const editId = props.initial?.id;
    const res = await fetch(
      editId != null ? `${props.apiBase}/models/${editId}` : `${props.apiBase}/models`,
      {
        method: editId != null ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      testResult.value = { ok: false, message: data.message || t('saveFailDefault') };
      return;
    }
    const savedId = data.id ?? editId;
    if (makeDefault && savedId != null) {
      const defRes = await fetch(`${props.apiBase}/models/${savedId}/default`, { method: 'POST' });
      if (!defRes.ok) {
        testResult.value = { ok: false, message: t('saveAndUseFail') };
        emit('save', { ...payload, id: savedId });
        return;
      }
    }
    emit('save', { ...payload, id: savedId, ...(makeDefault ? { isDefault: true } : {}) });
  } catch (e) {
    testResult.value = { ok: false, message: `${t('networkError')}: ${e.message}` };
  } finally {
    saving.value = false;
    savingAndUse.value = false;
  }
}

// clear testResult when form changes
watch(() => [form.value.endpoint, form.value.modelName, form.value.apiKey], () => {
  testResult.value = null;
});
</script>

<style scoped>
/* ===== Layout ===== */
.form-wrap {
  display: flex;
  flex-direction: column;
  gap: 18px;
  width: 100%;
}

/* ===== Field ===== */
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--text);
  display: flex;
  align-items: center;
  gap: 4px;
}

.required {
  color: var(--error);
  font-size: 12px;
}

/* ===== Text Input ===== */
.input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.field-icon {
  position: absolute;
  left: 10px;
  pointer-events: none;
  flex-shrink: 0;
}

.text-input {
  width: 100%;
  height: 38px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text);
  font-family: var(--font);
  font-size: 13.5px;
  padding: 0 36px 0 34px;
  outline: none;
  transition: border-color var(--t), box-shadow var(--t);
}

.text-input::placeholder {
  color: var(--text-muted);
}

.text-input:focus {
  border-color: var(--border-focus);
  box-shadow: 0 0 0 3px var(--primary-dim);
}

.eye-btn {
  position: absolute;
  right: 8px;
  background: none;
  border: none;
  padding: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  color: var(--text-dim);
  border-radius: 4px;
  transition: color var(--t);
}

.eye-btn:hover {
  color: var(--text);
}

/* ===== Combobox ===== */
.combobox {
  position: relative;
}

.combo-input-row {
  display: flex;
  align-items: center;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  transition: border-color var(--t), box-shadow var(--t);
}

.combobox.open .combo-input-row,
.combo-input-row:focus-within {
  border-color: var(--border-focus);
  box-shadow: 0 0 0 3px var(--primary-dim);
}

.combobox.error .combo-input-row {
  border-color: var(--error);
}

.combo-input {
  flex: 1;
  height: 38px;
  background: transparent;
  border: none;
  outline: none;
  color: var(--text);
  font-family: var(--font);
  font-size: 13.5px;
  padding: 0 4px 0 34px;
}

.combo-input::placeholder {
  color: var(--text-muted);
}

.combo-arrow {
  background: none;
  border: none;
  padding: 0 10px;
  cursor: pointer;
  display: flex;
  align-items: center;
  height: 38px;
  color: var(--text-dim);
  transition: color var(--t);
  border-radius: 0 var(--radius) var(--radius) 0;
}

.combo-arrow:hover {
  color: var(--text);
}

.combo-clear {
  background: none;
  border: none;
  padding: 0 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  height: 38px;
  color: var(--text-dim);
  transition: color var(--t);
  flex-shrink: 0;
}

.combo-clear:hover {
  color: var(--text);
}

.combo-icon-btn {
  background: none;
  border: none;
  padding: 0 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  height: 38px;
  color: var(--text-dim);
  transition: color var(--t), opacity var(--t);
  flex-shrink: 0;
}

.combo-icon-btn:hover:not(:disabled) {
  color: var(--text);
}

.combo-icon-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.text-input.has-two-right {
  padding-right: 68px;
}

/* ===== Dropdown ===== */
.dropdown {
  position: absolute;
  z-index: 200;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: 0 8px 24px rgba(0, 0, 0, .45);
  max-height: 220px;
  overflow-y: auto;
  padding: 4px;
}

.dropdown-item {
  width: 100%;
  display: grid;
  grid-template-columns: 1fr auto auto;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  background: none;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  text-align: left;
  transition: background var(--t);
}

.dropdown-item.has-logo {
  grid-template-columns: 20px 1fr auto auto;
}

.dropdown-item:hover {
  background: var(--bg-surface);
}

.dropdown-item.active {
  background: var(--primary-dim);
}

.item-label {
  font-size: 13px;
  color: var(--text);
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.item-url {
  font-size: 11.5px;
  color: var(--text-dim);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.item-check {
  flex-shrink: 0;
}

.item-logo {
  width: 16px;
  height: 16px;
  object-fit: contain;
  flex-shrink: 0;
  border-radius: 3px;
}

.provider-logo {
  width: 15px;
  height: 15px;
  object-fit: contain;
  pointer-events: none;
}

.dropdown-loading {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  color: var(--text-dim);
  font-size: 13px;
}

/* ===== Error ===== */
.ark-usage {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 14px;
  border-top: 1px dashed var(--border);
}

.ark-usage-hint {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--text-dim);
}

.field-hint {
  display: flex;
  align-items: center;
  font-size: 12px;
  color: var(--text-dim);
}

.field-error {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--error);
}

/* ===== Test Banner ===== */
.test-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: var(--radius);
  font-size: 13px;
  font-weight: 500;
}

.test-banner.ok {
  background: var(--success-dim);
  color: var(--success);
  border: 1px solid rgba(16, 185, 129, .25);
}

.test-banner.fail {
  background: var(--error-dim);
  color: var(--error);
  border: 1px solid rgba(239, 68, 68, .25);
}

/* ===== Actions ===== */
.actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 4px;
}

.actions-right {
  display: flex;
  gap: 10px;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 16px;
  border-radius: var(--radius);
  border: 1px solid transparent;
  font-family: var(--font);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background var(--t), border-color var(--t), opacity var(--t), box-shadow var(--t);
  white-space: nowrap;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-ghost {
  background: none;
  color: var(--text-dim);
  border-color: transparent;
}

.btn-ghost:hover:not(:disabled) {
  color: var(--text);
  background: var(--bg-elevated);
}

.btn-outline {
  background: none;
  color: var(--text);
  border-color: var(--border);
}

.btn-outline:hover:not(:disabled) {
  border-color: var(--border-focus);
  background: var(--primary-dim);
  color: var(--primary);
}

.btn-primary {
  background: var(--primary);
  color: #fff;
  border-color: var(--primary);
}

.btn-primary:hover:not(:disabled) {
  background: var(--primary-hover);
  border-color: var(--primary-hover);
  box-shadow: 0 0 0 3px var(--primary-dim);
}

/* ===== Animations ===== */
.banner-enter-active,
.banner-leave-active {
  transition: opacity 200ms ease, transform 200ms ease;
}

.banner-enter-from,
.banner-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.spin {
  animation: spin 0.8s linear infinite;
}
</style>
