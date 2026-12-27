/**
 * Provider logos shared by AddModelForm (endpoint combobox) and SavedModelList.
 * Maps an endpoint hostname to a logo URL from @lobehub/icons-static-png,
 * with inline fallbacks for brands missing from the icon pack.
 */
import { PROVIDERS } from './providers.js';

// ===== Provider logos =====
// Mirrors of @lobehub/icons-static-png, tried in order until one loads
const LOGO_CDN_MIRRORS = [
  'https://cdn.jsdelivr.net/npm/@lobehub/icons-static-png',
  'https://unpkg.com/@lobehub/icons-static-png',
  'https://registry.npmmirror.com/@lobehub/icons-static-png/latest/files',
];
// Official Agnes logo (PNG, base64) - the @lobehub icon pack has no agnes icon (404)
const AGNES_LOGO = 'data:image/png;base64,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';
// Official Agnes CN logo (PNG, base64, 128x128) - black circle + white glyph
const AGNES_CN_LOGO = 'data:image/png;base64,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';
// OpenDesign 的官方标（取自 open-design.ai/favicon.svg）——@lobehub 图标包里没有这个品牌。
// 它是单色路径，fill 必须跟主题走：浅色主题用官方那个近黑色，深色主题得换成浅色，
// 否则图标整块融进深色背景（和 providerLogo 里那些单色图标踩的是同一个坑）。
const OPENDESIGN_PATH = 'M41 0.726562C76.5753 0.726562 82 6.15121 82 41.7266C82 77.3019 76.5753 82.7266 41 82.7266C5.42465 82.7266 0 77.3019 0 41.7266C0 6.15121 5.42465 0.726562 41 0.726562ZM40.8906 16.4258C26.9164 16.4258 15.5879 27.7543 15.5879 41.7285C15.5879 46.7757 15.5879 58.0219 15.5879 63.665C15.588 65.5281 17.091 67.0312 18.9541 67.0312H40.8906C54.8647 67.0311 66.1932 55.7026 66.1934 41.7285C66.1934 27.7544 54.8647 16.4259 40.8906 16.4258ZM40.8906 21.4863C52.0699 21.4864 61.1328 30.5492 61.1328 41.7285C61.1327 52.9078 52.0699 61.9706 40.8906 61.9707C29.7113 61.9707 20.6485 52.9078 20.6484 41.7285C20.6484 30.5491 29.7113 21.4863 40.8906 21.4863ZM32.6445 32.2549C31.9921 32.0027 31.3503 32.6469 31.5996 33.3037L39.3145 53.6045C39.6345 54.4468 40.877 54.2162 40.877 53.3145V41.6836H52.665C53.5605 41.6836 53.7908 40.4368 52.9551 40.1133L32.6445 32.2549Z';
function openDesignLogo(theme) {
  const fill = theme === 'light' ? '#26251E' : '#E8E6E1';
  const svg = '<svg width="82" height="82" viewBox="0 0.726562 82 82" fill="none" xmlns="http://www.w3.org/2000/svg">'
    + `<path d="${OPENDESIGN_PATH}" fill="${fill}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
/** All candidate URLs for an icon, in fallback order. */
export function logoCandidatesForIcon(icon, theme = 'dark') {
  if (!icon) return [];
  // Providers absent from the @lobehub icon pack use an inline SVG
  if (icon === 'agnes') return [AGNES_LOGO];
  if (icon === 'agnes-cn') return [AGNES_CN_LOGO];
  if (icon === 'opendesign') return [openDesignLogo(theme)];
  // Color icons (-color suffix) look good on any background; use dark/ folder
  // Mono icons: switch dark/light folder with theme
  const folder = icon.endsWith('-color') ? 'dark' : theme;
  return LOGO_CDN_MIRRORS.map(base => `${base}/${folder}/${icon}.png`);
}

export function logoUrlForIcon(icon, theme = 'dark') {
  return logoCandidatesForIcon(icon, theme)[0] || '';
}

// hostname -> icon name (derived from the shared provider presets)
const HOST_TO_ICON = {};
for (const p of PROVIDERS) {
  try {
    HOST_TO_ICON[new URL(p.url).hostname.toLowerCase()] = p.icon;
  } catch {
    // ignore malformed preset URL
  }
}
// alias hosts (same provider, alternate domain)
HOST_TO_ICON['api.minimax.chat'] = 'minimax-color';

// 本机端点按端口区分：39320 是 WorkBuddy 的本地桥（@lobehub 图标包里的 workbuddy-color），
// 11434 是 Ollama。不能把 127.0.0.1 一律当成 Ollama，否则 WorkBuddy 会错显示成羊驼图标。
const LOCAL_PORT_TO_ICON = {
  '39320': 'workbuddy-color',
  '11434': 'ollama',
};

/** Resolve the icon name from an endpoint URL (host + port aware). Returns '' when unknown. */
export function providerIconForEndpoint(endpoint) {
  if (typeof endpoint !== 'string' || !endpoint.trim()) return '';
  let url;
  try {
    url = new URL(endpoint.trim());
  } catch {
    return '';
  }
  const host = url.hostname.toLowerCase();
  if (host === '127.0.0.1' || host === 'localhost') {
    return LOCAL_PORT_TO_ICON[url.port] || '';
  }
  if (HOST_TO_ICON[host]) return HOST_TO_ICON[host];
  // 百炼 Token Plan 团队版把 host 换成 {WorkspaceId}.cn-beijing.maas.aliyuncs.com
  if (host.endsWith('.maas.aliyuncs.com')) return 'bailian-color';
  return '';
}

/** All logo URLs for an endpoint, in fallback order (empty when unknown). */
export function providerLogoCandidatesForEndpoint(endpoint, theme = 'dark') {
  return logoCandidatesForIcon(providerIconForEndpoint(endpoint), theme);
}

// ===== Model family logos =====
// Model name prefix -> @lobehub/icons-static-png icon name (or inline agnes).
// Matched case-insensitively at a word boundary so names may carry vendor prefixes /
// suffixes ("Pro/deepseek-v3", "deepseek-v4.1-flash-1214(百炼 Token Plan)").
// Order matters: longer/more specific prefixes come before shorter ones (hy before ...).
const TOKEN_START = '(?:^|[^a-z0-9])';
const MODEL_ICON_RULES = [
  [new RegExp(`${TOKEN_START}deepseek`, 'i'), 'deepseek-color'],
  [new RegExp(`${TOKEN_START}(?:qwen|qwq)`, 'i'), 'qwen-color'],
  [new RegExp(`${TOKEN_START}(?:tencent-hy|hunyuan|hy)`, 'i'), 'hunyuan-color'],
  [new RegExp(`${TOKEN_START}(?:minimax|abab)`, 'i'), 'minimax-color'],
  [new RegExp(`${TOKEN_START}(?:chatglm|glm)`, 'i'), 'chatglm-color'],
  [new RegExp(`${TOKEN_START}(?:moonshot|kimi)`, 'i'), 'kimi-color'],
  [new RegExp(`${TOKEN_START}(?:seedream|seedance|doubao|seed)`, 'i'), 'doubao-color'],
  [new RegExp(`${TOKEN_START}(?:ernie|wenxin)`, 'i'), 'wenxin-color'],
  [new RegExp(`${TOKEN_START}yi(?=$|[^a-z0-9])`, 'i'), 'yi-color'],
  [new RegExp(`${TOKEN_START}mimo`, 'i'), 'xiaomimimo'],
  [new RegExp(`${TOKEN_START}(?:llama|meta-)`, 'i'), 'meta-color'],
  [new RegExp(`${TOKEN_START}mistral`, 'i'), 'mistral-color'],
  [new RegExp(`${TOKEN_START}gemini`, 'i'), 'gemini-color'],
  [new RegExp(`${TOKEN_START}claude`, 'i'), 'claude-color'],
  [new RegExp(`${TOKEN_START}(?:gpt|chatgpt|codex)`, 'i'), 'openai'],
  [new RegExp(`${TOKEN_START}o[134](?=$|[^a-z0-9])`, 'i'), 'openai'],
  [new RegExp(`${TOKEN_START}grok`, 'i'), 'grok'],
  [new RegExp(`${TOKEN_START}(?:stepfun|step(?=$|[^a-z0-9]))`, 'i'), 'stepfun-color'],
  [new RegExp(`${TOKEN_START}spark`, 'i'), 'spark-color'],
  [new RegExp(`${TOKEN_START}internlm`, 'i'), 'internlm-color'],
  [new RegExp(`${TOKEN_START}baichuan`, 'i'), 'baichuan-color'],
];

/** Resolve the model-family icon name from a model name (and endpoint for agnes). */
export function modelIconFor(modelName, endpoint = '') {
  if (typeof modelName !== 'string' || !modelName.trim()) return '';
  const name = modelName.trim().toLowerCase();
  if (/agnes/.test(name)) {
    // Agnes 国际版 / 国内版共用同一模型名，靠 endpoint 区分
    const icon = providerIconForEndpoint(endpoint);
    if (icon === 'agnes-cn' || icon === 'agnes') return icon;
    return /agnes-ai\.cn/i.test(String(endpoint || '')) ? 'agnes-cn' : 'agnes';
  }
  for (const [re, icon] of MODEL_ICON_RULES) {
    if (re.test(name)) return icon;
  }
  return '';
}

/** All logo URLs for a model family, in fallback order (empty when unknown). */
export function modelLogoCandidates(modelName, theme = 'dark', endpoint = '') {
  return logoCandidatesForIcon(modelIconFor(modelName, endpoint), theme);
}

/** Resolve a logo URL from an endpoint URL (host based). Returns '' when unknown. */
export function providerLogoForEndpoint(endpoint, theme = 'dark') {
  return providerLogoCandidatesForEndpoint(endpoint, theme)[0] || '';
}
