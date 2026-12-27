<template>
  <div class="saved-wrap" :style="themeVars">
    <!-- Header -->
    <div class="list-head">
      <div class="list-title">
        <SvgIcon name="server" :size="16" color="var(--text-dim)" />
        <span>{{ t('saved.title') }}</span>
        <span v-if="models.length" class="count-pill">{{ models.length }}</span>
      </div>
      <div class="head-actions">
        <button
          type="button"
          role="switch"
          class="auto-select"
          :class="{ on: autoSelect }"
          :aria-checked="autoSelect"
          :title="t('saved.autoSelectHint')"
          @click="toggleAutoSelect"
        >
          <span class="switch"><span class="switch-thumb"></span></span>
          <span>{{ t('saved.autoSelect') }}</span>
        </button>
        <button
          v-if="models.length"
          type="button"
          class="btn btn-outline btn-sm"
          :disabled="testingAll"
          @click="testAll"
        >
          <SvgIcon :name="testingAll ? 'loader' : 'zap'" :size="13" color="currentColor" :class="{ spin: testingAll }" />
          {{ testingAll ? t('saved.testingAll') : t('saved.testAll') }}
        </button>
        <button
          type="button"
          class="btn btn-outline btn-sm"
          :disabled="loading"
          @click="refresh()"
        >
          <SvgIcon :name="loading ? 'loader' : 'refresh'" :size="13" color="currentColor" :class="{ spin: loading }" />
          {{ t('saved.refresh') }}
        </button>
        <button
          type="button"
          class="btn btn-outline btn-sm btn-icon"
          :title="t('saved.import')"
          :aria-label="t('saved.import')"
          :disabled="importing"
          @click="triggerImport"
        >
          <SvgIcon :name="importing ? 'loader' : 'upload'" :size="13" color="currentColor" :class="{ spin: importing }" />
        </button>
        <button
          type="button"
          class="btn btn-outline btn-sm btn-icon"
          :title="t('saved.export')"
          :aria-label="t('saved.export')"
          :disabled="exporting || !models.length"
          @click="exportModels"
        >
          <SvgIcon :name="exporting ? 'loader' : 'download'" :size="13" color="currentColor" :class="{ spin: exporting }" />
        </button>
        <button type="button" class="btn btn-primary btn-sm" @click="openAdd">
          <SvgIcon name="plus" :size="13" color="currentColor" />
          {{ t('saved.add') }}
        </button>
      </div>
    </div>

    <input
      ref="fileInputRef"
      type="file"
      accept=".json,application/json"
      class="file-input"
      @change="onImportFile"
    />

    <!-- Error banner -->
    <Transition name="banner">
      <div v-if="errorMsg" class="error-banner">
        <SvgIcon name="alertCircle" :size="14" color="var(--error)" class="error-icon" />
        <div class="error-body">
          <span>{{ errorMsg }}</span>
          <span v-if="errorHint" class="error-hint">{{ errorHint }}</span>
        </div>
      </div>
    </Transition>

    <!-- Initial loading -->
    <div v-if="loading && !models.length" class="list-empty">
      <SvgIcon name="loader" :size="18" color="var(--text-muted)" class="spin" />
      <p class="empty-title">{{ t('saved.loading') }}</p>
    </div>

    <!-- Empty state -->
    <div v-else-if="!models.length" class="list-empty">
      <div class="empty-icon">
        <SvgIcon name="cpu" :size="22" color="var(--text-muted)" />
      </div>
      <p class="empty-title">{{ t('saved.empty') }}</p>
      <p class="empty-desc">{{ t('saved.emptyHint') }}</p>
      <button type="button" class="btn btn-primary btn-sm" @click="openAdd">
        <SvgIcon name="plus" :size="13" color="currentColor" />
        {{ t('saved.add') }}
      </button>
    </div>

    <!-- Model cards -->
    <!-- Model cards: grouped by connectivity status; drag the grip handle to set priority -->
    <template v-else>
      <section
        v-for="group in modelGroups"
        :key="group.key"
        class="model-group"
        :class="`model-group--${group.key}`"
      >
        <button
          type="button"
          class="group-head"
          :class="{ 'is-collapsed': isCollapsed(group.key) }"
          :aria-expanded="!isCollapsed(group.key)"
          :title="isCollapsed(group.key) ? t('saved.expand') : t('saved.collapse')"
          @click="toggleGroup(group.key)"
        >
          <SvgIcon
            :name="isCollapsed(group.key) ? 'chevronRight' : 'chevronDown'"
            :size="12"
            color="currentColor"
            class="group-chevron"
          />
          <span class="group-dot" aria-hidden="true"></span>
          <span class="group-title">{{ group.title }}</span>
          <span class="count-pill">{{ group.models.length }}</span>
          <span class="group-hint">{{ group.hint }}</span>
        </button>
        <template v-if="!isCollapsed(group.key)">
        <div v-if="!group.models.length" class="group-empty">{{ group.empty }}</div>
        <div v-else class="model-list">
          <div
            v-for="m in group.models"
            :key="m.id"
            class="model-card"
            :class="{
              'is-default': m.isDefault,
              'is-dragging': dragState && dragState.id === m.id,
              'is-drag-over': dragOverId === m.id && dragState && dragState.id !== m.id,
            }"
            @dragover="onDragOver(m, group.key, $event)"
            @drop="onDrop(m, group.key, $event)"
          >
            <span
              class="drag-handle"
              draggable="true"
              role="button"
              :title="t('saved.dragHint')"
              :aria-label="t('saved.dragHint')"
              @dragstart="onDragStart(m, group.key, $event)"
              @dragend="onDragEnd"
            >
              <SvgIcon name="grip" :size="14" color="currentColor" />
            </span>
            <!-- Provider logo + model-family corner badge -->
            <div class="model-logo-box">
              <img
                v-if="logoFor(m)"
                class="model-logo"
                :src="logoFor(m)"
                alt=""
                width="26"
                height="26"
                @error="onLogoError(m)"
              />
              <!-- Unknown provider: fall back to an initial tile -->
              <span v-else class="model-logo-fallback" aria-hidden="true">{{ initialOf(m) }}</span>
              <span v-if="familyLogoFor(m)" class="model-family-badge" aria-hidden="true">
                <img
                  class="model-family-logo"
                  :src="familyLogoFor(m)"
                  alt=""
                  width="16"
                  height="16"
                  @error="onFamilyLogoError(m)"
                />
              </span>
            </div>

        <div class="model-info">
          <div class="model-name-row">
            <span class="model-name" :title="m.displayName || m.modelName">{{ m.displayName || m.modelName }}</span>
            <span v-if="m.isDefault" class="default-badge">
              <SvgIcon name="star" :size="10" color="currentColor" />
              {{ t('saved.default') }}
            </span>
            <span class="status-pill" :class="`is-${statusOf(m.id).state}`" :title="statusTitle(m.id)">
              <SvgIcon
                v-if="statusOf(m.id).state === 'testing'"
                name="loader"
                :size="10"
                color="currentColor"
                class="spin"
              />
              <span v-else class="status-dot"></span>
              {{ statusLabel(m.id) }}
              <span v-if="statusLatency(m.id)" class="status-latency" :title="t('saved.latencyHint')">{{ statusLatency(m.id) }}</span>
            </span>
          </div>

          <div class="model-meta">
            <span class="meta-model" :title="m.modelName">{{ m.modelName }}</span>
            <span class="meta-dot"></span>
            <span class="meta-endpoint" :title="m.endpoint">{{ m.endpoint }}</span>
          </div>

          <div v-if="m.apiKeyMasked" class="model-key">
            <SvgIcon name="key" :size="11" color="var(--text-muted)" />
            <span>{{ m.apiKeyMasked }}</span>
          </div>

          <div
            v-if="quotaText(m.id)"
            class="model-quota"
            :class="`is-${quotaOf(m.id).state}`"
            :title="quotaTitle(m.id)"
          >
            <SvgIcon name="wallet" :size="11" color="currentColor" />
            <span>{{ quotaText(m.id) }}</span>
          </div>

          <div
            v-if="statusOf(m.id).state === 'fail' && statusOf(m.id).message"
            class="status-msg"
            :title="statusOf(m.id).message"
          >
            {{ statusOf(m.id).message }}
          </div>
        </div>

        <div class="model-actions">
          <button
            v-if="!m.isDefault"
            type="button"
            class="icon-btn"
            :title="t('saved.setDefault')"
            :aria-label="t('saved.setDefault')"
            :disabled="busyId === m.id"
            @click="setDefault(m)"
          >
            <SvgIcon name="star" :size="14" color="currentColor" />
          </button>
          <button
            type="button"
            class="icon-btn"
            :title="t('saved.test')"
            :aria-label="t('saved.test')"
            :disabled="statusOf(m.id).state === 'testing'"
            @click="testModel(m.id)"
          >
            <SvgIcon
              :name="statusOf(m.id).state === 'testing' ? 'loader' : 'zap'"
              :size="14"
              color="currentColor"
              :class="{ spin: statusOf(m.id).state === 'testing' }"
            />
          </button>
          <button
            type="button"
            class="icon-btn"
            :title="t('saved.edit')"
            :aria-label="t('saved.edit')"
            @click="openEdit(m)"
          >
            <SvgIcon name="edit" :size="14" color="currentColor" />
          </button>
          <button
            type="button"
            class="icon-btn"
            :title="t('saved.copy')"
            :aria-label="t('saved.copy')"
            :disabled="copyingId === m.id || busyId === m.id"
            @click="copyModel(m)"
          >
            <SvgIcon
              :name="copyingId === m.id ? 'loader' : 'copy'"
              :size="14"
              color="currentColor"
              :class="{ spin: copyingId === m.id }"
            />
          </button>
          <a
            v-if="usageUrlFor(m)"
            class="icon-btn"
            :href="usageUrlFor(m)"
            target="_blank"
            rel="noopener noreferrer"
            :title="t('saved.usagePage')"
            :aria-label="t('saved.usagePage')"
          >
            <SvgIcon name="externalLink" :size="14" color="currentColor" />
          </a>
          <button
            v-if="confirmId === m.id"
            type="button"
            class="confirm-btn"
            @click="remove(m.id)"
          >
            {{ t('saved.confirmDelete') }}
          </button>
          <button
            v-else
            type="button"
            class="icon-btn danger"
            :title="t('saved.delete')"
            :aria-label="t('saved.delete')"
            @click="askDelete(m.id)"
          >
            <SvgIcon name="trash" :size="14" color="currentColor" />
          </button>
        </div>
          </div>
        </div>
        </template>
      </section>
    </template>

    <!-- Add / Edit modal -->
    <Teleport to="body">
      <Transition name="modal">
        <div
          v-if="editingId !== undefined"
          class="modal-overlay"
          :style="themeVars"
          @mousedown.self="closeForm"
        >
          <div
            ref="modalRef"
            class="modal-card"
            role="dialog"
            aria-modal="true"
            :aria-label="modalTitle"
            tabindex="-1"
          >
            <div class="modal-head">
              <span class="modal-title">
                <SvgIcon :name="editingId === null ? 'plus' : 'edit'" :size="15" color="var(--text-dim)" />
                {{ modalTitle }}
              </span>
              <button
                type="button"
                class="icon-btn"
                :title="t('saved.close')"
                :aria-label="t('saved.close')"
                @click="closeForm"
              >
                <SvgIcon name="close" :size="15" color="currentColor" />
              </button>
            </div>
            <div class="modal-body">
              <AddModelForm
                :key="editingId ?? '__new__'"
                :api-base="apiBase"
                :initial="editingInitial"
                :theme="theme"
                :locale="locale"
                :saved-models="models"
                :saved-providers="savedProviders"
                @save="onFormSave"
                @cancel="closeForm"
                @test-success="emit('test-success', $event)"
                @test-fail="emit('test-fail', $event)"
              />
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
import AddModelForm from './AddModelForm.vue';
import SvgIcon from '../icons/SvgIcon.vue';
import { useI18n, resolveLocale, SUPPORTED_LOCALES, DEFAULT_LOCALE } from '../i18n/useI18n.js';
import { providerLogoCandidatesForEndpoint, providerIconForEndpoint, modelLogoCandidates } from '../utils/providerLogo.js';
import { providerUsageUrlForEndpoint } from '../utils/providerUsage.js';
import { PROVIDERS } from '../utils/providers.js';
import { themeVarsFor } from '../utils/theme.js';

const props = defineProps({
  /** Base URL for the API middleware, e.g. '/api/ai-model' */
  apiBase: { type: String, default: '/api/ai-model' },
  /** Current theme: 'dark' | 'light' */
  theme: { type: String, default: 'dark' },
  /** UI language: 'zh-CN' | 'en-US' */
  locale: {
    type: String,
    default: DEFAULT_LOCALE,
    validator: (v) => SUPPORTED_LOCALES.includes(v) || v == null || v === '',
  },
  /** Auto-test connectivity after loading and saving */
  autoTest: { type: Boolean, default: true },
  /** Polling interval (ms) for the auto-select switch; 0 disables polling */
  checkInterval: { type: Number, default: 60000 },
});

const emit = defineEmits(['save', 'delete', 'copy', 'import', 'export', 'set-default', 'auto-switch', 'test-success', 'test-fail', 'reorder']);

const localeRef = computed(() => resolveLocale(props.locale));
const { t } = useI18n(localeRef);
const themeVars = computed(() => themeVarsFor(props.theme));

// ===== State =====
const models = ref([]);
const loading = ref(false);
const testingAll = ref(false);
const errorMsg = ref('');
const errorHint = ref('');
const statusMap = ref({}); // id -> { state: 'untested' | 'testing' | 'ok' | 'fail', message }
// Last settled connectivity per id ('ok' | 'fail'): keeps a card in its current group while a
// periodic re-test is in flight (statusMap becomes 'testing' during every poll).
const settledStatus = ref({});
const quotaMap = ref({}); // id -> { state: 'loading' | 'ok' | 'missing' | 'error', data?, message? }
const logoIdx = ref({}); // id -> index into the CDN mirror list
const familyLogoIdx = ref({}); // id -> index into the model-family CDN mirror list
const busyId = ref(null);
const copyingId = ref(null);
const exporting = ref(false);
const importing = ref(false);
const fileInputRef = ref(null);
const confirmId = ref(null);
let confirmTimer = null;
const autoSelect = ref(false);
let autoCheckTimer = null;
let autoSwitching = false;

// undefined = hidden, null = adding, number = editing
const editingId = ref(undefined);
const modalRef = ref(null);
const modalTitle = computed(() =>
  editingId.value === null ? t('saved.addTitle') : t('saved.editTitle')
);

/** 已保存过的供应商分组：按 endpoint 聚合，供添加模型时一键复用 Key 与接口地址 */
const savedProviders = computed(() => {
  const byEndpoint = new Map();
  for (const m of models.value || []) {
    const endpoint = typeof m?.endpoint === 'string' ? m.endpoint.trim().replace(/\/+$/, '') : '';
    if (!endpoint) continue;
    const preset = PROVIDERS.find(p => p.url === endpoint);
    const entry = byEndpoint.get(endpoint) || {
      endpoint,
      label: preset ? t(`provider.${preset.id}`) : endpoint,
      icon: preset?.icon || providerIconForEndpoint(endpoint) || '',
      models: [],
    };
    if (typeof m.modelName === 'string' && m.modelName) entry.models.push(m.modelName);
    byEndpoint.set(endpoint, entry);
  }
  return Array.from(byEndpoint.values());
});

const editingInitial = computed(() => {
  if (editingId.value === null || editingId.value === undefined) return null;
  const m = models.value.find(x => x.id === editingId.value);
  if (!m) return null;
  // 列表接口只返回脱敏 Key，编辑时留空提交即保持原 Key 不变
  return {
    id: m.id,
    endpoint: m.endpoint,
    modelName: m.modelName,
    displayName: m.displayName,
    apiKey: '',
    hasAkSk: !!m.hasAkSk,
  };
});

// ===== Presentation helpers =====
function usageUrlFor(m) {
  return providerUsageUrlForEndpoint(m?.endpoint);
}
function logoFor(m) {
  const list = providerLogoCandidatesForEndpoint(m.endpoint, props.theme);
  return list[logoIdx.value[m.id] || 0] || '';
}
function onLogoError(m) {
  // Try the next CDN mirror; once exhausted logoFor() returns '' and the initial tile shows
  logoIdx.value = { ...logoIdx.value, [m.id]: (logoIdx.value[m.id] || 0) + 1 };
}
function familyLogoFor(m) {
  const name = m.displayName || m.modelName;
  const byName = modelLogoCandidates(name, props.theme, m.endpoint);
  const list = byName.length ? byName : modelLogoCandidates(m.modelName, props.theme, m.endpoint);
  return list[familyLogoIdx.value[m.id] || 0] || '';
}
function onFamilyLogoError(m) {
  // Try the next CDN mirror; once exhausted the corner badge hides (no letter fallback)
  familyLogoIdx.value = { ...familyLogoIdx.value, [m.id]: (familyLogoIdx.value[m.id] || 0) + 1 };
}
function initialOf(m) {
  const name = (m.displayName || m.modelName || '').trim();
  return name ? name.charAt(0).toUpperCase() : '?';
}

function statusOf(id) {
  return statusMap.value[id] || { state: 'untested', message: '' };
}
function setStatus(id, status) {
  statusMap.value = { ...statusMap.value, [id]: status };
}
function statusLatency(id) {
const ms = statusOf(id).latencyMs;
if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return '';
return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms)}ms`;
}
function statusLabel(id) {
  const state = statusOf(id).state;
  if (state === 'ok') return t('saved.connected');
  if (state === 'fail') return t('saved.failed');
  if (state === 'testing') return t('saved.testing');
  return t('saved.untested');
}
function statusTitle(id) {
  const s = statusOf(id);
  return s.message || statusLabel(id);
}

// ===== Availability groups + drag priority =====
function isModelAvailable(m) {
  const state = statusOf(m.id).state;
  if (state === 'ok') return true;
  if (state === 'testing') return settledStatus.value[m.id] === 'ok';
  return false;
}

const modelGroups = computed(() => [
  {
    key: 'available',
    title: t('saved.groupAvailable'),
    hint: t('saved.priorityHint'),
    empty: t('saved.emptyAvailable'),
    models: models.value.filter(isModelAvailable),
  },
  {
    key: 'unavailable',
    title: t('saved.groupUnavailable'),
    hint: t('saved.dragHint'),
    empty: t('saved.emptyUnavailable'),
    models: models.value.filter(m => !isModelAvailable(m)),
  },
]);

const dragState = ref(null); // { id, group }
const dragOverId = ref(null);
const reordering = ref(false);
// Groups are collapsible; the unavailable group starts collapsed so broken models don't
// push the usable ones off screen (user can expand it to inspect/test/reorder failures).
const collapsedGroups = ref({ available: false, unavailable: true });
function isCollapsed(key) {
  return Boolean(collapsedGroups.value[key]);
}
function toggleGroup(key) {
  collapsedGroups.value = { ...collapsedGroups.value, [key]: !collapsedGroups.value[key] };
}

function onDragStart(m, group, e) {
  if (reordering.value) { e.preventDefault(); return; }
  dragState.value = { id: m.id, group };
  dragOverId.value = null;
  try {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(m.id));
    // Use the whole card as the drag ghost instead of the tiny grip handle.
    const card = e.currentTarget?.closest?.('.model-card');
    if (card) e.dataTransfer.setDragImage(card, 24, 24);
  } catch { /* synthetic events / older browsers */ }
}

function onDragOver(m, group, e) {
  const drag = dragState.value;
  if (!drag || drag.group !== group) return;
  e.preventDefault();
  try { e.dataTransfer.dropEffect = 'move'; } catch { /* ignore */ }
  if (dragOverId.value !== m.id) dragOverId.value = m.id;
}

function onDragEnd() {
  dragState.value = null;
  dragOverId.value = null;
}

function onDrop(m, group, e) {
  e.preventDefault();
  const drag = dragState.value;
  dragState.value = null;
  dragOverId.value = null;
  if (!drag || drag.group !== group || drag.id === m.id) return;
  void reorderWithinGroup(group, drag.id, m.id);
}

/**
 * Reorder one group by dragging `dragId` onto `targetId`. Group members keep their
 * relative slots in the global models array (which is also the auto-switch priority order);
 * the new order is persisted via POST /models/reorder and reverted if the request fails.
 */
async function reorderWithinGroup(group, dragId, targetId) {
  if (reordering.value) return;
  const current = models.value;
  const memberIds = current
    .filter(m => (group === 'available' ? isModelAvailable(m) : !isModelAvailable(m)))
    .map(m => m.id);
  const fromIdx = memberIds.indexOf(dragId);
  const toIdx = memberIds.indexOf(targetId);
  if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;

  const nextGroupIds = memberIds.slice();
  nextGroupIds.splice(fromIdx, 1);
  const targetAfterRemove = nextGroupIds.indexOf(targetId);
  nextGroupIds.splice(fromIdx < toIdx ? targetAfterRemove + 1 : targetAfterRemove, 0, dragId);

  const memberSet = new Set(memberIds);
  let cursor = 0;
  const nextIds = current.map(m => (memberSet.has(m.id) ? nextGroupIds[cursor++] : m.id));
  const prevOrder = current.slice();
  const byId = new Map(current.map(m => [m.id, m]));
  const nextModels = nextIds.map(id => byId.get(id)).filter(Boolean);

  models.value = nextModels;
  errorMsg.value = '';
  errorHint.value = '';
  reordering.value = true;
  try {
    const res = await fetch(`${props.apiBase}/models/reorder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: nextIds }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || `HTTP ${res.status}`);
    }
    emit('reorder', { ids: nextIds });
  } catch (e) {
    models.value = prevOrder;
    errorMsg.value = `${t('saved.reorderFailed')}: ${e.message}`;
    errorHint.value = '';
  } finally {
    reordering.value = false;
  }
}

// ===== Quota display helpers =====
function quotaOf(id) {
  return quotaMap.value[id] || { state: 'none' };
}
function setQuota(id, quota) {
  quotaMap.value = { ...quotaMap.value, [id]: quota };
}
function clearQuota(id) {
  if (!quotaMap.value[id]) return;
  const next = { ...quotaMap.value };
  delete next[id];
  quotaMap.value = next;
}
function formatMoney(amount, currency) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '—';
  const num = Math.abs(n) >= 100 ? n.toFixed(0) : n.toFixed(2);
  if (currency === 'CNY') return `¥${num}`;
  if (currency === 'USD') return `$${num}`;
  return `${num} ${currency || ''}`.trim();
}
function quotaWindowLabel(key) {
  if (key === 'five_hour') return '5h';
  if (key === 'weekly') return t('saved.quotaWeek');
  if (key === 'monthly') return t('saved.quotaMonth');
  return key;
}
function quotaText(id) {
  const q = quotaOf(id);
  if (q.state === 'ok') {
    const d = q.data || {};
    if (d.kind === 'balance' && d.balance) {
      return `${t('saved.quotaRemaining')} ${formatMoney(d.balance.amount, d.balance.currency)}`;
    }
    if (d.kind === 'usage' && Array.isArray(d.windows) && d.windows.length) {
      const parts = d.windows.map(w => `${quotaWindowLabel(w.key)} ${Math.round(w.remainingPercent)}%`);
      return `${t('saved.quotaRemaining')} ${parts.join(' · ')}`;
    }
    return '';
  }
  if (q.state === 'missing') return t('saved.quotaMissingAkSk');
  if (q.state === 'error') return t('saved.quotaFailed');
  return '';
}
function quotaTitle(id) {
  const q = quotaOf(id);
  if (q.state === 'missing' || q.state === 'error') return q.message || quotaText(id);
  if (q.state !== 'ok') return '';
  const d = q.data || {};
  const parts = [];
  if (d.plan) parts.push(d.plan);
  if (d.kind === 'balance' && d.balance) {
    parts.push(`${t('saved.quotaRemaining')}: ${formatMoney(d.balance.amount, d.balance.currency)}`);
    if (d.balance.total != null)
      parts.push(`${t('saved.quotaTotal')}: ${formatMoney(d.balance.total, d.balance.currency)}`);
    if (d.balance.used != null)
      parts.push(`${t('saved.quotaUsed')}: ${formatMoney(d.balance.used, d.balance.currency)}`);
  }
  if (d.kind === 'usage' && Array.isArray(d.windows)) {
    for (const w of d.windows) {
      let line = `${quotaWindowLabel(w.key)} ${t('saved.quotaRemaining')} ${Math.round(w.remainingPercent)}%`;
      if (w.resetsAt) line += ` (${t('saved.quotaResets')} ${new Date(w.resetsAt).toLocaleString()})`;
      parts.push(line);
    }
  }
  return parts.join(' · ') || quotaText(id);
}

// ===== Data loading =====
async function refresh({ autoTest = true } = {}) {
  loading.value = true;
  errorMsg.value = '';
  errorHint.value = '';
  try {
    const res = await fetch(`${props.apiBase}/models/saved`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    models.value = Array.isArray(data.models) ? data.models : [];

    // Drop statuses / broken-logo flags of models that no longer exist
    const ids = new Set(models.value.map(m => m.id));
    const nextStatus = {};
    for (const [k, v] of Object.entries(statusMap.value)) {
      if (ids.has(Number(k))) nextStatus[k] = v;
    }
    statusMap.value = nextStatus;

    const nextSettled = {};
    for (const [k, v] of Object.entries(settledStatus.value)) {
      if (ids.has(Number(k))) nextSettled[k] = v;
    }
    settledStatus.value = nextSettled;

    const nextLogoIdx = {};
    for (const k of Object.keys(logoIdx.value)) {
      if (ids.has(Number(k))) nextLogoIdx[k] = logoIdx.value[k];
    }
    logoIdx.value = nextLogoIdx;

    const nextFamilyIdx = {};
    for (const k of Object.keys(familyLogoIdx.value)) {
      if (ids.has(Number(k))) nextFamilyIdx[k] = familyLogoIdx.value[k];
    }
    familyLogoIdx.value = nextFamilyIdx;

    const nextQuota = {};
    for (const [k, v] of Object.entries(quotaMap.value)) {
      if (ids.has(Number(k))) nextQuota[k] = v;
    }
    quotaMap.value = nextQuota;

    if (autoTest && props.autoTest && models.value.length) await testAll();
    if (autoSelect.value) await maybeAutoSwitch();
  } catch (e) {
    errorMsg.value = `${t('saved.loadFailed')}: ${e.message}`;
    errorHint.value = t('saved.loadFailedHint');
  } finally {
    loading.value = false;
  }
}

// ===== Connectivity =====
async function fetchQuota(id, { silent = false } = {}) {
  setQuota(id, { state: 'loading' });
  try {
    const res = await fetch(`${props.apiBase}/models/${id}/quota`, { cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (res.status === 404) { clearQuota(id); return; }
    if (!res.ok || data.ok === false) {
      if (silent) { clearQuota(id); return; }
      if (data.code === 'missing_aksk') setQuota(id, { state: 'missing', message: data.message || '' });
      else setQuota(id, { state: 'error', message: data.message || `HTTP ${res.status}` });
      return;
    }
    if (!data.supported) { clearQuota(id); return; }
    setQuota(id, { state: 'ok', data });
  } catch (e) {
    if (silent) { clearQuota(id); return; }
    setQuota(id, { state: 'error', message: e.message });
  }
}

async function testModel(id) {
  if (statusOf(id).state === 'testing') return;
  setStatus(id, { state: 'testing', message: '' });
  try {
    const res = await fetch(`${props.apiBase}/models/${id}/test`, { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      setStatus(id, { state: 'ok', message: data.message || t('okDefault'), latencyMs: data.latencyMs });
      settledStatus.value = { ...settledStatus.value, [id]: 'ok' };
      // 连通后再查余额/额度（不阻塞连通状态更新）
      fetchQuota(id);
      emit('test-success', { id, ...data });
    } else {
      const failMsg = data.message || '';
      setStatus(id, { state: 'fail', message: failMsg || t('failDefault'), latencyMs: data.latencyMs });
      settledStatus.value = { ...settledStatus.value, [id]: 'fail' };
      // 限流/额度不足导致连不上时仍尝试查额度，把剩余百分比展示出来
      if (/429|限流|额度/.test(failMsg)) fetchQuota(id, { silent: true });
      else clearQuota(id);
      emit('test-fail', { id, ...data });
    }
  } catch (e) {
    setStatus(id, { state: 'fail', message: `${t('networkError')}: ${e.message}` });
    settledStatus.value = { ...settledStatus.value, [id]: 'fail' };
    clearQuota(id);
    emit('test-fail', { id, message: e.message });
  }
  await maybeAutoSwitch();
}

async function testAll() {
  if (testingAll.value || !models.value.length) return;
  testingAll.value = true;
  try {
    await Promise.all(models.value.map(m => testModel(m.id)));
    await maybeAutoSwitch();
  } finally {
    testingAll.value = false;
  }
}

// ===== Mutations =====
async function setDefault(m) {
  if (busyId.value != null) return;
  busyId.value = m.id;
  errorMsg.value = '';
  errorHint.value = '';
  try {
    const res = await fetch(`${props.apiBase}/models/${m.id}/default`, { method: 'POST' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || `HTTP ${res.status}`);
    }
    models.value = models.value.map(x => ({ ...x, isDefault: x.id === m.id }));
    emit('set-default', { id: m.id, model: { ...m, isDefault: true } });
  } catch (e) {
    errorMsg.value = `${t('saved.updateFailed')}: ${e.message}`;
  } finally {
    busyId.value = null;
  }
}

async function copyModel(m) {
  if (copyingId.value != null || busyId.value != null) return;
  copyingId.value = m.id;
  errorMsg.value = '';
  errorHint.value = '';
  try {
    const name = m.displayName || m.modelName;
    const res = await fetch(`${props.apiBase}/models/${m.id}/copy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: `${name} ${t('saved.copySuffix')}` }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || `HTTP ${res.status}`);
    }
    const data = await res.json();
    const newId = data.id ?? data.model?.id;
    const prevStatus = statusMap.value[m.id];
    const prevQuota = quotaMap.value[m.id];
    await refresh({ autoTest: false });
    if (newId != null && prevStatus && prevStatus.state !== 'testing') {
      // 克隆配置与原配置完全一致，直接沿用其连通状态与额度，避免重复请求
      setStatus(newId, prevStatus);
      if (prevStatus.state === 'ok' || prevStatus.state === 'fail') {
        settledStatus.value = { ...settledStatus.value, [newId]: prevStatus.state };
      }
    } else if (props.autoTest && newId != null) {
      testModel(newId);
    }
    if (newId != null && prevQuota && prevQuota.state !== 'loading') {
      setQuota(newId, prevQuota);
    }
    emit('copy', { fromId: m.id, id: newId, model: data.model || { id: newId } });
  } catch (e) {
    errorMsg.value = `${t('saved.updateFailed')}: ${e.message}`;
  } finally {
    copyingId.value = null;
  }
}

// ===== Import / export =====
async function exportModels() {
  if (exporting.value || !models.value.length) return;
  exporting.value = true;
  errorMsg.value = '';
  errorHint.value = '';
  try {
    const res = await fetch(`${props.apiBase}/models/export`, { cache: 'no-store' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || `HTTP ${res.status}`);
    }
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
    a.href = url;
    a.download = `ai-model-form-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    emit('export', { count: Array.isArray(data.models) ? data.models.length : models.value.length });
  } catch (e) {
    errorMsg.value = `${t('saved.updateFailed')}: ${e.message}`;
  } finally {
    exporting.value = false;
  }
}

function triggerImport() {
  if (importing.value) return;
  fileInputRef.value?.click();
}

async function onImportFile(e) {
  const input = e.target;
  const file = input.files && input.files[0];
  // 允许连续选择同一个文件
  input.value = '';
  if (!file) return;
  importing.value = true;
  errorMsg.value = '';
  errorHint.value = '';
  const beforeIds = new Set(models.value.map(m => m.id));
  try {
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      throw new Error(t('saved.importInvalidJson'));
    }
    const list = Array.isArray(parsed) ? parsed : parsed?.models;
    if (!Array.isArray(list)) throw new Error(t('saved.importInvalidFormat'));

    const res = await fetch(`${props.apiBase}/models/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ models: list }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);

    await refresh({ autoTest: false });
    const importedCount = data.imported ?? 0;
    emit('import', { imported: importedCount, skipped: data.skipped ?? 0 });
    if (!importedCount) {
      errorMsg.value = t('saved.importNothing');
    } else if (props.autoTest) {
      models.value
        .filter(m => !beforeIds.has(m.id))
        .forEach(m => testModel(m.id));
    }
  } catch (err) {
    errorMsg.value = `${t('saved.importFailed')}: ${err.message}`;
  } finally {
    importing.value = false;
  }
}

function askDelete(id) {
  confirmId.value = id;
  clearTimeout(confirmTimer);
  confirmTimer = setTimeout(() => {
    if (confirmId.value === id) confirmId.value = null;
  }, 3000);
}

async function remove(id) {
  clearTimeout(confirmTimer);
  confirmId.value = null;
  busyId.value = id;
  errorMsg.value = '';
  errorHint.value = '';
  try {
    const res = await fetch(`${props.apiBase}/models/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || `HTTP ${res.status}`);
    }
    if (editingId.value === id) editingId.value = undefined;
    emit('delete', { id });
    await refresh({ autoTest: false });
  } catch (e) {
    errorMsg.value = `${t('saved.updateFailed')}: ${e.message}`;
  } finally {
    busyId.value = null;
  }
}

// ===== Add / edit modal =====
function focusModal() {
  nextTick(() => modalRef.value?.focus?.());
}
function openAdd() {
  confirmId.value = null;
  editingId.value = null;
  focusModal();
}
function openEdit(m) {
  confirmId.value = null;
  editingId.value = m.id;
  focusModal();
}
function closeForm() {
  editingId.value = undefined;
}

async function onFormSave(data) {
  const isEdit = editingId.value !== null && editingId.value !== undefined;
  editingId.value = undefined;
  emit('save', { ...data, isEdit });
  await refresh({ autoTest: false });
  if (props.autoTest && data.id != null) testModel(data.id);
}

// ===== Auto-select available model =====
function autoSelectStorageKey() {
  return `ai-model-form-auto-select:${props.apiBase}`;
}
function loadAutoSelect() {
  try {
    // Opt-out rather than opt-in: auto-select is ON by default; only an explicit "0" disables it.
    autoSelect.value = localStorage.getItem(autoSelectStorageKey()) !== '0';
  } catch {
    autoSelect.value = true;
  }
}
function persistAutoSelect() {
  try {
    localStorage.setItem(autoSelectStorageKey(), autoSelect.value ? '1' : '0');
  } catch {
    // storage unavailable — keep in-memory state only
  }
}
function stopAutoPolling() {
  if (autoCheckTimer) {
    clearInterval(autoCheckTimer);
    autoCheckTimer = null;
  }
}
function startAutoPolling() {
  stopAutoPolling();
  const ms = Number(props.checkInterval);
  if (!autoSelect.value || !(ms > 0)) return;
  autoCheckTimer = setInterval(() => { runAutoCheck(); }, ms);
}
function toggleAutoSelect() {
  autoSelect.value = !autoSelect.value;
  persistAutoSelect();
  if (autoSelect.value) {
    startAutoPolling();
    runAutoCheck();
  } else {
    stopAutoPolling();
  }
}

/** 默认模型不可用且存在可用模型时，自动把默认切到可用模型 */
async function maybeAutoSwitch() {
  if (!autoSelect.value || autoSwitching) return;
  const def = models.value.find(m => m.isDefault);
  if (!def || statusOf(def.id).state !== 'fail') return;
  const candidate = models.value.find(m => m.id !== def.id && statusOf(m.id).state === 'ok');
  if (!candidate) return;
  autoSwitching = true;
  try {
    const res = await fetch(`${props.apiBase}/models/${candidate.id}/default`, { method: 'POST' });
    if (!res.ok) return;
    models.value = models.value.map(x => ({ ...x, isDefault: x.id === candidate.id }));
    const next = { ...candidate, isDefault: true };
    emit('set-default', { id: candidate.id, model: next, auto: true });
    emit('auto-switch', { from: def, to: next });
  } catch {
    // 网络失败保持原默认，下次检测重试
  } finally {
    autoSwitching = false;
  }
}

/** 定时巡检：先测默认模型，只有它不可用时才去测其余模型并尝试切换 */
async function runAutoCheck() {
  if (!autoSelect.value || autoSwitching || !models.value.length) return;
  const def = models.value.find(m => m.isDefault);
  if (!def || statusOf(def.id).state === 'testing') return;
  await testModel(def.id);
  if (statusOf(def.id).state === 'ok') return;
  // testModel 内可能已经完成自动切换，此时无需再测其余模型
  if (models.value.find(m => m.isDefault)?.id !== def.id) return;
  const others = models.value.filter(m => m.id !== def.id);
  if (!others.length) return;
  await Promise.all(others.map(m => testModel(m.id)));
  await maybeAutoSwitch();
}

// ===== Lifecycle =====
let prevBodyOverflow = '';
let bodyLocked = false;

function syncBodyScroll(open) {
  if (typeof document === 'undefined' || open === bodyLocked) return;
  if (open) {
    prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  } else {
    document.body.style.overflow = prevBodyOverflow;
  }
  bodyLocked = open;
}

function onKeydown(e) {
  if (e.key === 'Escape' && editingId.value !== undefined) {
    e.preventDefault();
    closeForm();
  }
}

watch(editingId, (val) => syncBodyScroll(val !== undefined));

watch(() => props.apiBase, () => {
  models.value = [];
  statusMap.value = {};
  quotaMap.value = {};
  logoIdx.value = {};
  familyLogoIdx.value = {};
  editingId.value = undefined;
  loadAutoSelect();
  startAutoPolling();
  refresh();
});

watch(() => props.theme, () => {
  // 单色 logo 按主题切换 dark/light 目录，从头重新尝试镜像链
  logoIdx.value = {};
  familyLogoIdx.value = {};
});

watch(() => props.checkInterval, () => {
  if (autoSelect.value) startAutoPolling();
});

onMounted(() => {
  loadAutoSelect();
  refresh();
  startAutoPolling();
  window.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
  clearTimeout(confirmTimer);
  stopAutoPolling();
  syncBodyScroll(false);
  window.removeEventListener('keydown', onKeydown);
});

defineExpose({ refresh, testAll });
</script>

<style scoped>
.saved-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  font-family: var(--font);
}

/* ===== Header ===== */
.list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.list-title {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  letter-spacing: -.1px;
}

.count-pill {
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  padding: 3px 7px;
  border-radius: 999px;
  background: var(--primary-dim);
  color: var(--primary);
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

/* ===== Auto-select switch ===== */
.auto-select {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 30px;
  padding: 0 4px;
  border: none;
  background: none;
  font-family: var(--font);
  font-size: 12px;
  color: var(--text-dim);
  cursor: pointer;
  white-space: nowrap;
  transition: color var(--t);
}

.auto-select:hover,
.auto-select.on {
  color: var(--text);
}

.switch {
  position: relative;
  width: 28px;
  height: 16px;
  border-radius: 999px;
  background: var(--border);
  transition: background var(--t);
  flex-shrink: 0;
}

.auto-select.on .switch {
  background: var(--primary);
}

.switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, .25);
  transition: transform var(--t);
}

.auto-select.on .switch-thumb {
  transform: translateX(12px);
}

.auto-select:focus-visible {
  outline: 2px solid var(--border-focus);
  outline-offset: 2px;
  border-radius: 6px;
}

/* ===== Buttons ===== */
.btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border-radius: 7px;
  border: 1px solid transparent;
  font-family: var(--font);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: background var(--t), border-color var(--t), color var(--t), opacity var(--t), box-shadow var(--t);
}

.btn-sm {
  height: 30px;
  padding: 0 10px;
}

.btn-icon {
  width: 30px;
  padding: 0;
  justify-content: center;
}

.file-input {
  display: none;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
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

.icon-btn {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text-dim);
  cursor: pointer;
  flex-shrink: 0;
  transition: background var(--t), color var(--t), opacity var(--t);
}

a.icon-btn {
  text-decoration: none;
}

.icon-btn:hover:not(:disabled) {
  background: var(--bg-elevated);
  color: var(--text);
}

.icon-btn.danger:hover:not(:disabled) {
  background: var(--error-dim);
  color: var(--error);
}

.icon-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.icon-btn:focus-visible,
.confirm-btn:focus-visible,
.btn:focus-visible {
  outline: 2px solid var(--border-focus);
  outline-offset: 1px;
}

.confirm-btn {
  height: 28px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid var(--error);
  background: var(--error-dim);
  color: var(--error);
  font-family: var(--font);
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: background var(--t), color var(--t);
}

.confirm-btn:hover {
  background: var(--error);
  color: #fff;
}

/* ===== Error banner ===== */
.error-banner {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 9px 12px;
  border-radius: var(--radius);
  background: var(--error-dim);
  border: 1px solid rgba(239, 68, 68, .25);
  color: var(--error);
  font-size: 12.5px;
  line-height: 1.5;
}

.error-icon {
  margin-top: 2px;
}

.error-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  word-break: break-word;
}

.error-hint {
  color: var(--text-dim);
  font-size: 11.5px;
}

/* ===== Empty / loading ===== */
.list-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 32px 16px;
  border: 1px dashed var(--border);
  border-radius: var(--radius-lg);
  background: var(--bg-surface);
  text-align: center;
}

.empty-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--bg-elevated);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 2px;
}

.empty-title {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text);
}

.empty-desc {
  margin: 0 0 6px;
  font-size: 12.5px;
  color: var(--text-dim);
}

/* ===== Model cards ===== */
.model-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.group-head {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  padding: 3px 2px 1px;
  border: none;
  background: none;
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-dim);
  text-align: left;
  cursor: pointer;
}

.group-head:hover {
  color: var(--text);
}

.group-chevron {
  flex-shrink: 0;
  color: var(--text-muted);
}

.group-head:hover .group-chevron {
  color: var(--text-dim);
}

.group-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.model-group--available .group-dot {
  background: var(--success);
}

.model-group--unavailable .group-dot {
  background: var(--text-muted);
}

.group-title {
  color: var(--text);
  font-size: 12.5px;
}

.group-hint {
  margin-left: auto;
  min-width: 0;
  font-size: 11px;
  font-weight: 400;
  color: var(--text-muted);
  text-align: right;
}

.group-empty {
  font-size: 12px;
  color: var(--text-muted);
  padding: 9px 12px;
  border: 1px dashed var(--border);
  border-radius: var(--radius);
}

.model-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.drag-handle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 38px;
  margin-left: -6px;
  flex-shrink: 0;
  border-radius: 4px;
  color: var(--text-muted);
  cursor: grab;
  transition: color var(--t), background var(--t);
}

.drag-handle:hover {
  color: var(--text-dim);
  background: var(--bg-elevated);
}

.drag-handle:active {
  cursor: grabbing;
}

.model-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 12px 12px 10px;
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  transition: border-color var(--t), box-shadow var(--t), opacity var(--t);
}

.model-card.is-dragging {
  opacity: 0.45;
}

.model-card.is-drag-over {
  border-color: var(--primary);
  box-shadow: 0 0 0 2px var(--primary-dim);
}

.model-card:hover {
  border-color: var(--border-focus);
}

.model-card.is-default {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px var(--primary-dim);
}

.model-logo-box {
  position: relative;
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  border-radius: 10px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: center;
}

.model-logo {
  width: 26px;
  height: 26px;
  object-fit: contain;
}

/* 模型家族角标：右下角，2px 主题背景色描边与主图标分隔 */
.model-family-badge {
  position: absolute;
  right: -4px;
  bottom: -4px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--bg-surface);
  box-shadow: 0 0 0 2px var(--bg-surface);
  display: flex;
  align-items: center;
  justify-content: center;
}

.model-family-logo {
  width: 16px;
  height: 16px;
  object-fit: contain;
  border-radius: 50%;
}

.model-logo-fallback {
  font-size: 15px;
  font-weight: 700;
  line-height: 1;
  color: var(--text-dim);
  text-transform: uppercase;
}

.model-info {
  flex: 1;
  min-width: 0;
}

.model-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.model-name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text);
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.default-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1;
  padding: 3px 7px;
  border-radius: 999px;
  background: var(--primary-dim);
  color: var(--primary);
  white-space: nowrap;
}

.status-latency {
  opacity: 0.8;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  margin-left: 2px;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1;
  padding: 3px 7px;
  border-radius: 999px;
  white-space: nowrap;
}

.status-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
  flex-shrink: 0;
}

.status-pill.is-ok {
  background: var(--success-dim);
  color: var(--success);
}

.status-pill.is-fail {
  background: var(--error-dim);
  color: var(--error);
}

.status-pill.is-testing {
  background: var(--primary-dim);
  color: var(--primary);
}

.status-pill.is-untested {
  background: var(--bg-elevated);
  color: var(--text-muted);
}

.model-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-dim);
  min-width: 0;
}

.meta-model {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  line-height: 1.5;
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--bg-elevated);
  color: var(--text-dim);
  max-width: 50%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex-shrink: 0;
}

.meta-dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--text-muted);
  flex-shrink: 0;
}

.meta-endpoint {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.model-key {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  font-size: 11px;
  color: var(--text-muted);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.model-quota {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--text-dim);
  word-break: break-word;
}

.model-quota.is-missing,
.model-quota.is-error {
  color: var(--text-muted);
}

.status-msg {
  margin-top: 5px;
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--error);
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.model-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

/* ===== Add / edit modal ===== */
.modal-overlay {
  position: fixed;
  inset: 0;
  /* Must stay above host overlays: Element Plus dialogs start at z-index 2000 and
     increment per opened dialog, so a low value (was 1000) puts this modal behind
     the host's settings dialog. */
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(2, 6, 23, .62);
  backdrop-filter: blur(3px);
  overflow-y: auto;
}

.modal-card {
  width: 100%;
  max-width: 520px;
  max-height: calc(100vh - 40px);
  display: flex;
  flex-direction: column;
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: 0 24px 60px rgba(0, 0, 0, .45);
  outline: none;
}

.modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 12px 12px 18px;
  border-bottom: 1px solid var(--border);
}

.modal-title {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
}

.modal-body {
  padding: 18px 20px 20px;
  overflow-y: auto;
}

.modal-enter-active,
.modal-leave-active {
  transition: opacity 180ms ease;
}

.modal-enter-active .modal-card,
.modal-leave-active .modal-card {
  transition: transform 180ms ease, opacity 180ms ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-from .modal-card,
.modal-leave-to .modal-card {
  transform: translateY(8px) scale(.98);
  opacity: 0;
}

/* ===== Transitions ===== */
.card-enter-active,
.card-leave-active {
  transition: opacity 180ms ease, transform 180ms ease;
}

.card-enter-from,
.card-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.card-move {
  transition: transform 180ms ease;
}

.banner-enter-active,
.banner-leave-active {
  transition: opacity 180ms ease, transform 180ms ease;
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

@media (max-width: 480px) {
  .model-card {
    flex-wrap: wrap;
  }

  .model-actions {
    width: 100%;
    justify-content: flex-end;
    margin-top: -4px;
  }
}
</style>
