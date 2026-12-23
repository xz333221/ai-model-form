<template>
  <div class="page">
    <header class="header">
      <div class="header-inner">
        <div class="logo">
          <SvgIcon name="cpu" :size="22" color="var(--primary)" />
          <span class="logo-text">AI Model Form</span>
          <span class="logo-badge">Demo</span>
        </div>
        <nav class="header-nav">
          <button type="button" class="theme-btn" :title="isDark ? '切换到亮色模式' : '切换到暗色模式'" @click="toggleTheme">
            <SvgIcon :name="isDark ? 'sun' : 'moon'" :size="16" color="currentColor" />
          </button>
          <a href="https://github.com/xz333221/ai-model-form" target="_blank" rel="noopener" class="nav-link">
            <SvgIcon name="link" :size="14" color="currentColor" />
            GitHub
          </a>
        </nav>
      </div>
    </header>

    <main class="main">
      <div class="hero">
        <h1 class="hero-title">AI 模型配置</h1>
        <p class="hero-desc">
          配置并管理 OpenAI 兼容接口的模型，支持增删改查、连通性检测与默认模型设置。
        </p>
      </div>

      <div class="card">
        <div class="card-body">
          <SavedModelList
            api-base="/api/ai-model"
            :theme="isDark ? 'dark' : 'light'"
          />
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import SavedModelList from './components/SavedModelList.vue';
import SvgIcon from './icons/SvgIcon.vue';

// ===== Theme =====
const isDark = ref(true);

function applyTheme(dark) {
  isDark.value = dark;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  localStorage.setItem('ai-model-form-theme', dark ? 'dark' : 'light');
}

function toggleTheme() {
  applyTheme(!isDark.value);
}

onMounted(() => {
  const saved = localStorage.getItem('ai-model-form-theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(saved ? saved === 'dark' : prefersDark);
});
</script>

<style scoped>
/* ===== Page ===== */
.page {
  min-height: 100vh;
  background: var(--bg);
  display: flex;
  flex-direction: column;
}

/* ===== Header ===== */
.header {
  border-bottom: 1px solid var(--border);
  background: rgba(15, 23, 42, .85);
  backdrop-filter: blur(12px);
  position: sticky;
  top: 0;
  z-index: 100;
  transition: background var(--t), border-color var(--t);
}

:global([data-theme="light"]) .header {
  background: rgba(248, 250, 252, .88);
}

.header-inner {
  max-width: 720px;
  margin: 0 auto;
  padding: 0 24px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.logo {
  display: flex;
  align-items: center;
  gap: 8px;
}

.logo-text {
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
  letter-spacing: -.2px;
}

.logo-badge {
  font-size: 10px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 20px;
  background: var(--primary-dim);
  color: var(--primary);
  letter-spacing: .3px;
  text-transform: uppercase;
}

.header-nav {
  display: flex;
  gap: 4px;
}

.nav-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border-radius: var(--radius);
  font-size: 13px;
  color: var(--text-dim);
  text-decoration: none;
  transition: color var(--t), background var(--t);
}

.nav-link:hover {
  color: var(--text);
  background: var(--bg-elevated);
}

.theme-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  background: none;
  cursor: pointer;
  color: var(--text-dim);
  transition: color var(--t), background var(--t), border-color var(--t);
}

.theme-btn:hover {
  color: var(--text);
  background: var(--bg-elevated);
}

/* ===== Main ===== */
.main {
  flex: 1;
  max-width: 720px;
  margin: 0 auto;
  padding: 48px 24px 80px;
  width: 100%;
}

/* ===== Hero ===== */
.hero {
  margin-bottom: 28px;
}

.hero-title {
  font-size: 26px;
  font-weight: 700;
  color: var(--text);
  margin-bottom: 8px;
  letter-spacing: -.4px;
  line-height: 1.3;
}

.hero-desc {
  font-size: 14px;
  color: var(--text-dim);
  line-height: 1.6;
}

/* ===== Card ===== */
.card {
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  overflow: hidden;
}

.card-body {
  padding: 20px;
}
</style>
