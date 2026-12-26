/**
 * ai-model-form Express middleware
 *
 * Model list strategy (in priority order):
 *   1. OpenRouter  — public /models API, no auth, real-time
 *   2. Ollama      — local /api/tags, no auth, real-time
 *   3. Live fetch  — provider /models endpoint, requires API Key, real-time
 *   4. Built-in    — curated list bundled in the package, always available
 */
import { Router } from 'express';
import { randomUUID, createHash, createHmac } from 'node:crypto';

// ============================================================
// Provider presets
// ============================================================

const PROVIDERS = [
  { id: 'openai',     label: 'OpenAI',                url: 'https://api.openai.com/v1' },
  { id: 'anthropic',  label: 'Anthropic (Claude)',     url: 'https://api.anthropic.com/v1' },
  { id: 'deepseek',   label: 'DeepSeek',              url: 'https://api.deepseek.com/v1' },
  { id: 'gemini',     label: 'Google (Gemini)',        url: 'https://generativelanguage.googleapis.com/v1beta/openai' },
  { id: 'xai',        label: 'xAI (Grok)',            url: 'https://api.x.ai/v1' },
  { id: 'meta',       label: 'Meta (Llama)',          url: 'https://api.llama-api.com/v1' },
  { id: 'nvidia',     label: 'NVIDIA',                url: 'https://integrate.api.nvidia.com/v1' },
  { id: 'mistral',    label: 'Mistral AI',            url: 'https://api.mistral.ai/v1' },
  { id: 'minimax',    label: 'MiniMax',               url: 'https://api.minimaxi.com/v1' },
  { id: 'moonshot',   label: 'Moonshot (Kimi)',       url: 'https://api.moonshot.cn/v1' },
  { id: 'zhipu',      label: '智谱 (GLM)',             url: 'https://open.bigmodel.cn/api/paas/v4' },
  { id: 'qwen',       label: '阿里 (Qwen)',            url: 'https://dashscope.aliyuncs.com/compatible-mode/v1' },
  // 阿里云百炼 Token Plan（个人版）：套餐专属数据面 + sk-sp- 专属 Key，与按量计费的
  // dashscope 通用地址不互通（混用 401 / 误扣按量费用）。团队版把 host 换成
  // {WorkspaceId}.cn-beijing.maas.aliyuncs.com，手填即可。
  { id: 'aliyun-token-plan',  label: '阿里云百炼 Token Plan',  url: 'https://token-plan.cn-beijing.maas.aliyuncs.com/compatible-mode/v1' },
  // 阿里云百炼 Coding Plan（旧版按次套餐）：OpenAI 兼容地址是 coding.dashscope.aliyuncs.com/v1
  { id: 'aliyun-coding-plan', label: '阿里云百炼 Coding Plan', url: 'https://coding.dashscope.aliyuncs.com/v1' },
  // 百度千帆 Token Plan:OpenAI 兼容,鉴权走 Bearer bce-v3/<AK>/<SK>。
  // 注意这是 Token Plan 套餐的专属数据面路径,与千帆通用 /v2 不是同一条,填错直接 404。
  { id: 'qianfan',    label: '百度千帆 (Baidu Qianfan)', url: 'https://qianfan.baidubce.com/v2/tokenplan/personal' },
  { id: 'cohere',     label: 'Cohere',                url: 'https://api.cohere.com/v2' },
  { id: 'groq',       label: 'Groq',                  url: 'https://api.groq.com/openai/v1' },
  { id: 'together',   label: 'Together AI',           url: 'https://api.together.xyz/v1' },
  { id: 'openrouter', label: 'OpenRouter',            url: 'https://openrouter.ai/api/v1' },
  { id: 'opencode',   label: 'OpenCode Go',           url: 'https://opencode.ai/zen/go/v1' },
  { id: 'commandcode', label: 'Command Code',          url: 'https://api.commandcode.ai/provider/v1' },
  { id: 'agnes',      label: 'Agnes AI',               url: 'https://apihub.agnes-ai.com/v1' },
  // Agnes AI 国内版：同一套 OpenAI 兼容接口，数据面在 .cn 域名
  { id: 'agnes-cn',   label: 'Agnes AI (国内版)',       url: 'https://api.agnes-ai.cn/v1' },
  { id: 'opendesign', label: 'OpenDesign (AMR)',       url: 'https://amr-link.open-design.ai/v1' },
  { id: 'ark-agent-plan',  label: '火山方舟 Agent Plan',  url: 'https://ark.cn-beijing.volces.com/api/plan/v3' },
  { id: 'ark-coding-plan', label: '火山方舟 Coding Plan', url: 'https://ark.cn-beijing.volces.com/api/coding/v3' },
  { id: 'ollama',     label: 'Ollama (本地)',          url: 'http://localhost:11434/v1' },
  // WorkBuddy 本地桥：本机回环 39320 端口的 OpenAI 兼容接口
  { id: 'workbuddy',  label: 'WorkBuddy (本地)',       url: 'http://127.0.0.1:39320/v1' },
];

// ============================================================
// OpenCode Go — https://opencode.ai/docs/go
// $10/月订阅网关（国际），API Key 从 https://opencode.ai/auth 获取。
//
// 同一个 base URL 下混了三套协议，模型属于哪一族决定了路径、
// 鉴权头和请求体形状：
//   chat      → OpenAI 兼容   POST /chat/completions  (Authorization: Bearer)
//   messages  → Anthropic 兼容 POST /messages          (x-api-key)
//   responses → OpenAI 新协议  POST /responses
// ============================================================

const OPENCODE_GO_URL = 'https://opencode.ai/zen/go/v1';

const OPENCODE_GO_MODELS = {
  // 大多数模型走 OpenAI 兼容
  chat: [
    'deepseek-v4.1-flash', 'deepseek-v4-pro', 'deepseek-v4-flash',
    'deepseek-v4-flash-vision-exp', 'deepseek-flash',
    'glm-5.3', 'glm-5.3-flash', 'glm-5.2', 'glm-5.1', 'glm-5',
    'kimi-k3', 'kimi-k2.7-code', 'kimi-k2.6', 'kimi-k2.5',
    'longcat-2.0',
    'mimo-v2.5', 'mimo-v2.5-pro', 'mimo-v2-pro', 'mimo-v2-omni',
    'hy4-preview', 'hy3', 'hy3-preview',
    'omen-alpha',
  ],
  // Anthropic 兼容 —— 注意鉴权走 x-api-key，不是 Bearer
  messages: [
    'minimax-m3', 'minimax-m2.7', 'minimax-m2.5',
    'qwen3.8-max', 'qwen3.8-flash', 'qwen3.7-max', 'qwen3.7-plus',
    'qwen3.6-plus', 'qwen3.5-plus',
    'union-alpha',
  ],
  // OpenAI Responses API
  responses: [
    'grok-4.6', 'grok-4.5', 'gpt-5.6-luna',
    'muse-spark-1.3-contributor', 'muse-spark-1.2-contributor',
  ],
};

// modelId -> 协议族，用于给连通性测试选对路径
const OPENCODE_GO_ROUTE = Object.fromEntries(
  Object.entries(OPENCODE_GO_MODELS).flatMap(([family, ids]) => ids.map(id => [id, family]))
);

// 下拉框里的副标题，提示该模型不是 OpenAI 协议
const OPENCODE_GO_DESC = {
  messages: '/messages · Anthropic 协议',
  responses: '/responses · OpenAI 新协议',
};

/**
 * Go 要求客户端表明身份并在 x-opencode-session 里带上稳定的会话 ID，
 * 否则请求可能被限流。见 opencode.ai/docs/go「可以在哪里使用？」。
 */
function openCodeGoHeaders(apiKey, family) {
  const headers = {
    'Content-Type': 'application/json',
    'User-Agent': 'ai-model-form/0.3.0',
    'x-opencode-session': randomUUID(),
  };
  if (family === 'messages') {
    headers['x-api-key'] = apiKey || '';
    headers['anthropic-version'] = '2023-06-01';
  } else {
    headers['Authorization'] = apiKey ? `Bearer ${apiKey}` : '';
  }
  return headers;
}

// ============================================================
// Command Code — https://commandcode.ai/docs/provider
// 订阅制编码 agent 的官方 Provider API。同一个 base URL 下混两套协议：
//   claude-*  → Anthropic 兼容  POST /messages          （Claude 只有这一条路）
//   其它模型   → OpenAI 兼容     POST /chat/completions
// /models 免鉴权，且每个模型带 supported_endpoints 字段标明可用路由。
// 鉴权：Authorization: Bearer <API Key> 对所有路由都有效（Anthropic SDK 也可用 x-api-key）。
// 注意：Go 套餐不含 API 访问权限（403 upgrade_required），需 GOAT / Pro / Max / Provider 套餐。
// ============================================================

const COMMAND_CODE_URL = 'https://api.commandcode.ai/provider/v1';

// 内置兜底列表（实时 /models 拿不到时用），Claude 系在下拉框里带协议提示
const COMMAND_CODE_MODELS = [
  'claude-sonnet-5-5', 'claude-sonnet-5', 'claude-sonnet-4-6',
  'claude-opus-5-5', 'claude-opus-5', 'claude-opus-4-8',
  'claude-haiku-5-5', 'claude-haiku-4-5-20251001',
  'gpt-6.1-sol', 'gpt-6-sol', 'gpt-6-luna', 'gpt-5.6-sol', 'gpt-5.6-luna', 'gpt-5.5', 'gpt-5.4',
  'deepseek/deepseek-v4-pro', 'deepseek/deepseek-v4-flash', 'deepseek/deepseek-v4.1-flash',
  'moonshotai/Kimi-K3', 'moonshotai/Kimi-K2.7-Code', 'moonshotai/Kimi-K2.6',
  'zai-org/GLM-5.3', 'zai-org/GLM-5.2', 'z-ai/glm-5.3-flash',
  'MiniMaxAI/MiniMax-M3', 'MiniMaxAI/MiniMax-M2.7',
  'xiaomi/mimo-v2.6-pro', 'xiaomi/mimo-v2.5',
  'Qwen/Qwen3.8-Max', 'Qwen/Qwen3.8-Flash', 'Qwen/Qwen3.7-Max',
  'google/gemini-3.8-flash', 'google/gemini-3.5-flash',
  'xai/grok-4.7', 'xai/grok-4.6',
  'meta/muse-spark-1.3', 'tencent/hy3-paid', 'mistral/mistral-large-4',
  'nvidia/nemotron-3-ultra-550b-a55b',
  'inclusionai/ling-3.1-flash:free', 'poolside/laguna-s-2.1-free',
];

const COMMAND_CODE_ANTHROPIC_DESC = '/messages · Anthropic 协议';

/** Command Code 按模型名选路由：claude-* 只能走 /messages，其余走 /chat/completions */
function commandCodeFamily(modelName) {
  return /^claude-/i.test((modelName || '').trim()) ? 'messages' : 'chat';
}

function commandCodeHeaders(apiKey) {
  const headers = {
    'Content-Type': 'application/json',
    'User-Agent': 'ai-model-form/0.3.1',
  };
  // /models 免鉴权，此时不要发空的 Authorization 头
  if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
  return headers;
}

/** 读取错误响应里的错误码和可读信息（只用于把上游原因透给用户，读失败就算了） */
async function readErrorBody(response) {
  try {
    const body = await response.json();
    const err = body?.error || body || {};
    return {
      code: typeof err.code === 'string' ? err.code : '',
      message: typeof err.message === 'string' ? err.message : '',
    };
  } catch {
    return null;
  }
}

// ============================================================
// OpenDesign AMR — https://open-design.ai
//
// 官方托管的模型路由服务（AMR = Agentic Model Router）。Key 在控制台生成：
//   https://open-design.ai/cloud/api-keys?workspaceId=<workspace>
// 一把 sk-amr- 开头的 Key 就能调全部模型，按 token 从 workspace 余额里扣。
//
// 三处和别的供应商不一样，填错会很难看出来：
//  1) **数据面域名是 amr-link.open-design.ai，不是站点主域名**。主域名是 SPA，
//     任何 /v1/... 都会回 index.html（200 + 一段 HTML），不会报错 —— 填成
//     https://open-design.ai/v1 只会得到"模型列表解析失败"，看不出是域名错了。
//  2) /models 需要鉴权（无 Key 回 401），所以没填 Key 时只能用内置兜底清单。
//  3) 协议只有一套：OpenAI Chat Completions + Authorization: Bearer，
//     没有 OpenCode / Command Code 那种同域名多协议族的问题。
//
// 响应里 deepseek / gpt 系会额外带 reasoning 字段，但 choices[].message.content
// 仍是标准形状，本表单只做连通性测试，不需要特殊处理。
// ============================================================

const OPENDESIGN_URL = 'https://amr-link.open-design.ai/v1';

// 内置兜底清单：2026-10-29 用真实 Key 拉 /models 得到（13 个，全部 enabled）。
// 这个网关换模型比较勤，实时拉取成功时以线上为准，这里只保证"没填 Key 也有东西可选"。
const OPENDESIGN_MODELS = [
  'deepseek-v4.1-flash', 'deepseek-v4-pro', 'deepseek-v4-flash', 'deepseek-v4-flash-vision-exp',
  'claude-haiku-5.5', 'gpt-6-luna',
  'glm-5.3-flash', 'glm-5.3-flashx',
  'kimi-k2.7-code', 'minimax-m3.1-flash',
  'mimo-v2.6-pro', 'mimo-v2.6-flash', 'hy4-preview',
];

// ============================================================
// 火山方舟 订阅套餐 Agent Plan / Coding Plan — https://www.volcengine.com/product/ark
//
// 两套套餐共用同一个域名，但**数据面路径前缀不同**，填错直接 404：
//   https://ark.<region>.volces.com/api/plan/v3     Agent Plan（个人版 / 团队版）
//   https://ark.<region>.volces.com/api/coding/v3   Coding Plan（个人版 / 团队版）
//   （第三个路径 /api/v3 是平台按量付费，需要自建 Endpoint，不属于套餐预设）
//
// 两个端点的调用形状与 OpenAI 兼容一致：POST /chat/completions + Authorization: Bearer。
// 用户给的接口地址里已含区域，所以不做 region 派生（换成 cn-shanghai 等改 URL 即可）。
//
// 鉴权与额度边界（决定用户该填哪把 Key）：
//   Agent Plan    —— 套餐 Key / 团队席位 Key，三种模态都走套餐（无按量兜底）
//   Coding Plan   —— 个人版文本通道用**后付费 API Key**（不是另一种"Coding Plan Key"）；
//                    团队版文本用席位 Key；image/video 不属于本表单的能力范围
//
// 两个坑，代码里都绕着走：
//   1) 这两个端点的 /models 返回的是方舟**全量模型目录**（含向量/视频/已下线模型，
//      2026-10-27 实测 138 个），不是套餐清单 —— 拿它渲染下拉框，用户会看到一堆
//      套餐里根本调不通的模型。
//      2026-10-10 因此**只发内置清单**，代价是上游发了新模型下拉框里永远看不到
//      （10-17 的 deepseek-v4-1-flash-261017 就漏了一个月）。2026-10-27 用户拍板
//      反过来：**实时拉 /models**，宁可看到用不了的，也别看不到新发的。内置清单
//      降级成「没填 Key / 拉取失败」时的兜底，不再是权威清单。
//   2) 模型不在套餐内时服务端回 **404 UnsupportedModel**（"does not support the
//      coding/agent plan feature"），语义是"不在套餐里"，不是"模型名写错了"。
//     把这两个说法混起来会让用户白折腾半天模型名，所以 test 接口单独映射。
//      注意下拉框现在是全量目录，所以「选得到但调不通」是常态，test 结果才是判据。
//
// 内置兜底清单来源：2026-10-10 用真实套餐 Key 逐个 POST /chat/completions 实测
// （max_tokens=1），只收 200 的。Agent Plan 的成员资格用同一把 Coding Plan Key 也能
// 判 —— /api/plan/v3 先校验模型再校验鉴权：模型不在套餐 → 404 UnsupportedModel，
// 模型在套餐 → 放行到鉴权层 → 401。两个清单因此有实质差异（如 doubao-seed-code
// 只在 Coding Plan，kimi-k2 系只在 Coding Plan，doubao-seed-1-6 系两边都不在）。
//
// 2026-10-27 另补了 DeepSeek-V4.1-Flash 1017 版（deepseek-v4-1-flash-261017 /
// -economy-261017，同权重、经济版八折但更慢）。改成实时拉取后这两条只影响
// 「没 Key 时的兜底」，不用再为漏模型改这份数组了。
// ============================================================

const ARK_AGENT_PLAN_URL = 'https://ark.cn-beijing.volces.com/api/plan/v3';
const ARK_CODING_PLAN_URL = 'https://ark.cn-beijing.volces.com/api/coding/v3';

// 阿里云百炼套餐端点：Token Plan（个人版）与 Coding Plan 各有专属 Base URL，
// Key 都是 sk-sp- 开头的套餐专属 Key，与按量计费的 dashscope 通用地址不互通。
const ALIYUN_TOKEN_PLAN_URL = 'https://token-plan.cn-beijing.maas.aliyuncs.com/compatible-mode/v1';
const ALIYUN_CODING_PLAN_URL = 'https://coding.dashscope.aliyuncs.com/v1';

const ALIYUN_PLAN_LABELS = new Map([
  [ALIYUN_TOKEN_PLAN_URL, '阿里云百炼 Token Plan'],
  [ALIYUN_CODING_PLAN_URL, '阿里云百炼 Coding Plan'],
]);

const ARK_PLAN_URLS = new Set([ARK_AGENT_PLAN_URL, ARK_CODING_PLAN_URL]);

const ARK_AGENT_PLAN_MODELS = [
  'doubao-seed-2-1-pro-260915', 'doubao-seed-2-1-pro-260628', 'doubao-seed-2-1-turbo-260628',
  'doubao-seed-2-1-lite-260915',
  'doubao-seed-2-0-pro-260215', 'doubao-seed-2-0-lite-260428', 'doubao-seed-2-0-lite-260215',
  'doubao-seed-2-0-mini-260428', 'doubao-seed-2-0-mini-260215',
  'doubao-seed-2-0-code-preview-260215', 'doubao-seed-evolving',
  'deepseek-v4-pro-ga-260813', 'deepseek-v4-pro-260425',
  'deepseek-v4-1-flash-261017', 'deepseek-v4-1-flash-economy-261017',
  'deepseek-v4-1-flash-260910', 'deepseek-v4-flash-ga-260731',
  'glm-5-3-flash-260828', 'glm-5-2-260617',
];

const ARK_CODING_PLAN_MODELS = [
  'doubao-seed-code', 'doubao-seed-evolving',
  'doubao-seed-2-1-pro-260915', 'doubao-seed-2-1-pro-260628', 'doubao-seed-2-1-turbo-260628',
  'doubao-seed-2-1-lite-260915',
  'doubao-seed-2-0-pro-260215', 'doubao-seed-2-0-mini-260428', 'doubao-seed-2-0-mini-260215',
  'doubao-seed-2-0-code-preview-260215',
  'deepseek-v4-pro-ga-260813', 'deepseek-v4-pro-260425',
  'deepseek-v4-1-flash-261017', 'deepseek-v4-1-flash-economy-261017',
  'deepseek-v4-1-flash-260910', 'deepseek-v4-flash-ga-260731',
  'glm-5-3-flash-260828', 'glm-5-2-260617',
  'kimi-k2-thinking-251104', 'kimi-k2-turbo-preview-250905', 'kimi-k2-250905',
];

/**
 * 套餐端点把"不在套餐里"表达成 404 UnsupportedModel，和"模型名不存在"用同一个状态码。
 * 只有读到这句专属文案才能确定是套餐外，所以认文案不认状态码。
 * @param {{code?: string, message?: string}|null} err - readErrorBody 的结果
 * @param {'agent'|'coding'} plan
 */
function isArkPlanModelError(err, plan) {
  const blob = `${err?.code || ''} ${err?.message || ''}`;
  // 错误码是 camelCase 的 UnsupportedModel（不是 Command Code 那种 unsupported_model），
  // 两种写法都认，免得以后网关改名又要来改一遍。
  return /unsupported[_\s-]?model/i.test(blob) && new RegExp(`does not support the ${plan} plan`, 'i').test(blob);
}

/** 套餐端点的展示名，用来拼面向用户的错误文案 */
function arkPlanLabel(url) {
  return url === ARK_CODING_PLAN_URL ? 'Coding Plan' : 'Agent Plan';
}

/** 套餐端点上的 404：区分"不在套餐里"与"模型名写错"，两者解法完全不同 */
function arkPlanNotFoundMessage(url, modelName, err) {
  const label = arkPlanLabel(url);
  if (isArkPlanModelError(err, url === ARK_CODING_PLAN_URL ? 'coding' : 'agent'))
    return `${label} 套餐不含模型 "${modelName}"：请从下拉框里选套餐内的模型，`
      + `或在火山方舟控制台确认 ${label} 的可用模型清单`;
  return `模型 "${modelName}" 不存在 (404)`;
}

// ============================================================
// Built-in curated model list (no API Key needed)
// Updated with each package release.
// ============================================================

const BUILTIN_MODELS = {
  // Updated: 2026-05-28
  'https://api.openai.com/v1': [
    'gpt-5.5', 'gpt-5.5-instant', 'gpt-5.4', 'gpt-5.4-mini', 'gpt-5.4-nano',
    'gpt-4.1', 'gpt-4.1-mini', 'o3', 'o4-mini', 'gpt-4o',
  ],
  'https://api.anthropic.com/v1': [
    'claude-opus-4-7', 'claude-sonnet-4-6', 'claude-haiku-4-5',
  ],
  'https://api.deepseek.com/v1': [
    'deepseek-v4-pro', 'deepseek-v4-flash', 'deepseek-chat', 'deepseek-reasoner',
  ],
  'https://generativelanguage.googleapis.com/v1beta/openai': [
    'gemini-3.5-flash', 'gemini-3.5-pro', 'gemini-3.1-pro', 'gemini-3-flash',
    'gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.5-flash-lite',
  ],
  'https://api.x.ai/v1': [
    'grok-4', 'grok-4.3', 'grok-3', 'grok-3-mini',
  ],
  'https://api.llama-api.com/v1': [
    'llama-4-maverick', 'llama-4-scout', 'llama-3.1-70b', 'llama-3.1-8b',
  ],
  'https://api.mistral.ai/v1': [
    'mistral-medium-3.5', 'mistral-large-3', 'codestral-latest', 'open-mixtral-8x22b',
  ],
  'https://api.minimaxi.com/v1': [
    'minimax-m2.7',
  ],
  'https://api.moonshot.cn/v1': [
    'kimi-k2.6', 'kimi-k2.5', 'moonshot-v1-128k', 'moonshot-v1-32k', 'moonshot-v1-8k',
  ],
  'https://open.bigmodel.cn/api/paas/v4': [
    'glm-5.1', 'glm-5v-turbo', 'glm-4-plus', 'glm-4-flash',
  ],
  'https://dashscope.aliyuncs.com/compatible-mode/v1': [
    'qwen3.7-max', 'qwen3.6-max-preview', 'qwen3.6-plus', 'qwen3.6-flash',
    'qwen3.5-omni-plus', 'qwen3-vl-plus', 'qwen3-235b-a22b', 'qwen3-32b',
  ],
  // 阿里云百炼 Token Plan（个人版）— 更新: 2026-12-26（真实 sk-sp Key 拉 /models 得到,25 个；
  // 这里只收文本对话模型，图像/视频/音频类 wan*/qwen-image/qwen-audio/happywan 未收）
  [ALIYUN_TOKEN_PLAN_URL]: [
    'qwen4-max', 'qwen3.8-max', 'qwen3.8-flash', 'qwen3.7-max', 'qwen3.7-plus', 'qwen3.6-flash',
    'glm-5.4', 'glm-5.3', 'glm-5.2',
    'deepseek-v4.1-flash', 'deepseek-v4.1-flash-1214', 'deepseek-v4.1-flash-1017',
    'deepseek-v4-flash-0731', 'deepseek-v4-pro', 'deepseek-v4-pro-0813',
    'auto',
  ],
  // 阿里云百炼 Coding Plan — 更新: 2026-12-26（真实 sk-sp Key 拉 /models 得到,6 个）
  [ALIYUN_CODING_PLAN_URL]: [
    'qwen3.7-plus', 'qwen3.6-plus', 'qwen3.5-plus', 'kimi-k2.5', 'glm-5', 'MiniMax-M2.5',
  ],
  // 百度千帆 Token Plan — 更新: 2026-11-20（真实 Key 拉 /models 得到,12 个）
  'https://qianfan.baidubce.com/v2/tokenplan/personal': [
    'ernie-5.5-flash-preview', 'ernie-light-dt-1.0',
    'glm-5.3', 'glm-5.3-flash', 'glm-5.2', 'glm-5.1',
    'deepseek-v4.1-flash', 'deepseek-v4.1-flash-1017',
    'deepseek-v4-pro', 'deepseek-v4-pro-0813', 'deepseek-v4-flash-0731',
    'unlimited-ocr-2',
  ],
  'https://api.cohere.com/v2': [
    'command-r-plus-4', 'command-r-4', 'command-r', 'command-r-plus',
  ],
  'https://api.groq.com/openai/v1': [
    'llama-3.1-70b-versatile', 'llama-3.1-8b-instant',
    'llama3-70b-8192', 'mixtral-8x7b-32768', 'gemma2-9b-it',
  ],
  'https://api.together.xyz/v1': [
    'meta-llama/Llama-4-Maverick', 'Qwen/Qwen3-72B',
    'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    'deepseek-ai/DeepSeek-V3',
  ],
  'https://apihub.agnes-ai.com/v1': [
    'agnes-2.5-pro-alpha', 'agnes-2.0-flash', 'agnes-image-2.0', 'agnes-video-v2.0',
  ],
  // Agnes AI 国内版 — 更新: 2026-12-07（真实 Key 拉 /models 得到，取 OpenAI 兼容的 11 个；
  // agnes-sys1-1.0 走 systemone 协议，不在表单支持范围内）
  'https://api.agnes-ai.cn/v1': [
    'agnes-3.0-pro', 'agnes-3.0-flash',
    'agnes-2.5-pro', 'agnes-2.5-flash',
    'agnes-2.5-pro-alpha', 'agnes-2.5-pro-beta', 'agnes-2.5-pro-theta',
    'agnes-image-2.1-flash', 'agnes-image-2.5-flash',
    'agnes-video-2.5', 'agnes-video-2.5-flash',
  ],
  // OpenDesign AMR — 更新: 2026-10-29（真实 Key 拉 /models 得到，13 个全部 enabled）
  [OPENDESIGN_URL]: OPENDESIGN_MODELS,
  'http://localhost:11434/v1': [
    'qwen2.5', 'llama3.1', 'mistral', 'deepseek-r1:7b', 'qwen3', 'llama4',
  ],
  'https://integrate.api.nvidia.com/v1': [
    'nvidia/llama-3.3-nemotron-super-49b-v1',
    'nvidia/nemotron-3-nano-30b-a3b',
    'nvidia/nemotron-3-super-120b-a12b',
    'nvidia/llama-3.1-nemotron-ultra-253b-v1',
    'meta/llama-3.3-70b-instruct',
    'meta/llama-4-maverick-17b-128e-instruct',
    'deepseek-ai/deepseek-r1',
    'qwen/qwq-32b',
  ],
  // OpenCode Go — 更新: 2026-09-17（来自 /models 实时列表 + 官方文档的协议归属）
  // 只有非 OpenAI 协议的模型带 desc，用来在下拉框里做提示
  'https://opencode.ai/zen/go/v1': [
    ...OPENCODE_GO_MODELS.chat,
    ...OPENCODE_GO_MODELS.responses.map(id => ({ id, desc: OPENCODE_GO_DESC.responses })),
    ...OPENCODE_GO_MODELS.messages.map(id => ({ id, desc: OPENCODE_GO_DESC.messages })),
  ],
  // Command Code — 更新: 2026-10-08（官方 Provider API，Claude 系走 /messages）
  'https://api.commandcode.ai/provider/v1': COMMAND_CODE_MODELS.map(id =>
    commandCodeFamily(id) === 'messages' ? { id, desc: COMMAND_CODE_ANTHROPIC_DESC } : id
  ),
  // 火山方舟套餐 — 更新: 2026-10-10（真实套餐 Key 逐个实测，不带 desc 是因为
  // 这里没有"协议族"要提示，模型名本身就是唯一的坑）
  [ARK_AGENT_PLAN_URL]: ARK_AGENT_PLAN_MODELS,
  [ARK_CODING_PLAN_URL]: ARK_CODING_PLAN_MODELS,
};

// ============================================================
// OpenRouter — public /models, no auth, cached 1h
// ============================================================

let _openRouterCache = null;
let _openRouterFetchedAt = 0;
const OPENROUTER_TTL = 3_600_000;

async function fetchOpenRouterModels(timeoutMs) {
  const now = Date.now();
  if (_openRouterCache && now - _openRouterFetchedAt < OPENROUTER_TTL) return _openRouterCache;
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), timeoutMs);
    const res = await fetch('https://openrouter.ai/api/v1/models', { signal: ac.signal });
    clearTimeout(t);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    _openRouterCache = (data.data || []).map(m => ({ id: m.id, desc: m.name || '' }));
    _openRouterFetchedAt = Date.now();
    console.log(`[ai-model-form] OpenRouter: ${_openRouterCache.length} models`);
    return _openRouterCache;
  } catch (err) {
    console.warn(`[ai-model-form] OpenRouter fetch failed: ${err.message}`);
    return _openRouterCache || [];
  }
}

// ============================================================
// Ollama — local /api/tags, no auth
// ============================================================

async function fetchOllamaModels(baseUrl, timeoutMs) {
  try {
    const host = baseUrl.replace(/\/v1$/, '');
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), timeoutMs);
    const res = await fetch(`${host}/api/tags`, { signal: ac.signal });
    clearTimeout(t);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.models || []).map(m => ({ id: m.name, desc: m.details?.parameter_size || '' }));
  } catch {
    return [];
  }
}

// ============================================================
// OpenCode Go — public /models, no auth, cached 1h
// ============================================================

let _openCodeGoCache = null;
let _openCodeGoFetchedAt = 0;

async function fetchOpenCodeGoModels(timeoutMs) {
  const now = Date.now();
  if (_openCodeGoCache && now - _openCodeGoFetchedAt < 3_600_000) return _openCodeGoCache;
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), timeoutMs);
    const res = await fetch(`${OPENCODE_GO_URL}/models`, {
      headers: openCodeGoHeaders(),
      signal: ac.signal,
    });
    clearTimeout(t);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    _openCodeGoCache = (data.data || data.models || [])
      .map(m => (typeof m === 'string' ? m : m.id))
      .filter(Boolean)
      .map(id => ({ id, desc: OPENCODE_GO_DESC[OPENCODE_GO_ROUTE[id]] || '' }));
    _openCodeGoFetchedAt = Date.now();
    console.log(`[ai-model-form] OpenCode Go: ${_openCodeGoCache.length} models`);
    return _openCodeGoCache;
  } catch (err) {
    console.warn(`[ai-model-form] OpenCode Go fetch failed: ${err.message}`);
    return _openCodeGoCache || null;
  }
}

// ============================================================
// Command Code — public /models, no auth, cached 1h
// ============================================================

let _commandCodeCache = null;
let _commandCodeFetchedAt = 0;

async function fetchCommandCodeModels(timeoutMs) {
  const now = Date.now();
  if (_commandCodeCache && now - _commandCodeFetchedAt < 3_600_000) return _commandCodeCache;
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), timeoutMs);
    const res = await fetch(`${COMMAND_CODE_URL}/models`, {
      headers: commandCodeHeaders(),
      signal: ac.signal,
    });
    clearTimeout(t);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    _commandCodeCache = (data.data || data.models || [])
      .map(m => (typeof m === 'string' ? { id: m } : m))
      .filter(m => m && m.id)
      .map(m => {
        // supported_endpoints 里没有 /chat/completions 的就是 Claude 系，只能走 /messages
        const eps = Array.isArray(m.supported_endpoints) ? m.supported_endpoints : [];
        const anthropicOnly = eps.length > 0 && !eps.includes('/chat/completions');
        return { id: m.id, desc: anthropicOnly ? COMMAND_CODE_ANTHROPIC_DESC : '' };
      });
    _commandCodeFetchedAt = Date.now();
    console.log(`[ai-model-form] Command Code: ${_commandCodeCache.length} models`);
    return _commandCodeCache;
  } catch (err) {
    console.warn(`[ai-model-form] Command Code fetch failed: ${err.message}`);
    return _commandCodeCache || null;
  }
}

// ============================================================
// Live /models endpoint — requires API Key
// ============================================================

async function fetchLiveModels(ep, apiKey, timeoutMs) {
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), timeoutMs);
    const res = await fetch(`${ep}/models`, {
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      signal: ac.signal,
    });
    clearTimeout(t);
    if (!res.ok) return null;
    const data = await res.json();
    return (data.data || data.models || [])
      .slice(0, 400)
      // 有的聚合平台会给每个模型声明支持的协议族（如 Agnes 的 supported_endpoint_types）。
      // 不是 openai 的（例如 systemone）在这个表单里用不了，别让它进下拉框。
      .filter(m => {
        if (!m || typeof m !== 'object') return true;
        const types = Array.isArray(m.supported_endpoint_types) ? m.supported_endpoint_types : null;
        return !types || types.includes('openai');
      })
      .map(m => ({ id: typeof m === 'string' ? m : (m.id || ''), desc: m.description || '' }))
      .filter(m => m.id);
  } catch {
    return null;
  }
}

// ============================================================
// In-memory store (replace with DB in production)
// ============================================================

const savedModels = new Map();
let nextId = 1;

/** Mask an API key before it leaves the server: keep first 6 + last 4 chars. */
function maskApiKey(apiKey) {
  if (!apiKey) return '';
  if (apiKey.length <= 10) return '****';
  return `${apiKey.slice(0, 6)}****${apiKey.slice(-4)}`;
}

/** Public view of a saved model — never exposes the raw API key / AK / SK. */
function publicModel(record) {
  const { apiKey, accessKeyId, secretAccessKey, ...rest } = record;
  return { ...rest, hasAkSk: Boolean(accessKeyId && secretAccessKey) };
}

// ============================================================
// Connection probe — shared by POST /ai-model/test and
// POST /ai-model/models/:id/test (saved model re-test)
// ============================================================

async function testModelConnection({ endpoint, modelName, apiKey, timeoutMs }) {
  const startedAt = Date.now();
  const withLatency = (result) => ({ ...result, latencyMs: Math.max(0, Date.now() - startedAt) });
  const ep = endpoint.replace(/\/$/, '');
  // OpenCode Go exposes three protocol families behind one base URL — pick the
  // path / auth / body that matches the selected model. Command Code does the
  // same with two families: claude-* on /messages, everything else on /chat/completions.
  const isCommandCode = ep === COMMAND_CODE_URL;
  const family = ep === OPENCODE_GO_URL ? OPENCODE_GO_ROUTE[modelName.trim()]
    : isCommandCode ? commandCodeFamily(modelName)
    : null;

  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);

    let url, headers, payload;
    if (family) {
      url = `${ep}/${family === 'chat' ? 'chat/completions' : family}`;
      headers = isCommandCode ? commandCodeHeaders(apiKey) : openCodeGoHeaders(apiKey, family);
      payload = family === 'messages'
        ? { model: modelName, max_tokens: 1, messages: [{ role: 'user', content: 'hi' }] }
        : family === 'responses'
          ? { model: modelName, input: 'hi', max_output_tokens: 16 }
          : { model: modelName, messages: [{ role: 'user', content: 'hi' }], max_tokens: 1, stream: false };
    } else {
      url = `${ep}/chat/completions`;
      headers = {
        'Authorization': apiKey ? `Bearer ${apiKey}` : '',
        'Content-Type': 'application/json',
      };
      payload = {
        model: modelName,
        messages: [{ role: 'user', content: 'hi' }],
        max_tokens: 1,
        stream: false,
      };
    }

    const fetchRes = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: ac.signal,
    });
    clearTimeout(timer);
    if (fetchRes.ok)
      return withLatency({ ok: true, message: '连接成功', status: fetchRes.status });
    if (fetchRes.status === 429) {
      const err = await readErrorBody(fetchRes);
      const detail = err?.message ? `：${err.message}` : '';
      return withLatency({ ok: false, message: `接口限流或额度不足 (429)${detail}` });
    }
    // 400 有两种含义，必须看错误码区分：
    //   「探活参数被拒」(如 o 系/Gemini 嫌 max_tokens 太小) → 模型和 Key 都是好的，算成功
    //   「模型不可用」(模型名不存在 / 走错了协议族)     → 必须报失败，否则打错模型名也会显示连接成功
    if (fetchRes.status === 400) {
      const err = await readErrorBody(fetchRes);
      const blob = `${err?.code || ''} ${err?.message || ''}`;
      if (/unsupported[_\s-]?model|must be called via|is not supported on this endpoint/i.test(blob))
        return withLatency({ ok: false, message: `模型 "${modelName}" 在该接口不可用 (400)${err?.message ? '：' + err.message : ''}` });
      // 限流 / 配额类 400 不是"探活参数太小被拒"，不能算连接成功，
      // 否则套餐额度用尽时界面会显示绿色的"连接成功"。
      if (/rate.?limit|quota|throttl|too many|overload|busy|concurrenc/i.test(blob))
        return withLatency({ ok: false, message: `接口限流或额度不足 (400)${err?.message ? '：' + err.message : ''}` });
      return withLatency({ ok: true, message: '连接成功', status: 400 });
    }
    if (fetchRes.status === 401) {
      if (ARK_PLAN_URLS.has(ep))
        return withLatency({ ok: false, message: `API Key 无效或与套餐不匹配 (401)：${arkPlanLabel(ep)} 需要该套餐下发的 Key` });
      if (ALIYUN_PLAN_LABELS.has(ep))
        return withLatency({ ok: false, message: `API Key 无效或与套餐不匹配 (401)：${ALIYUN_PLAN_LABELS.get(ep)} 需要 sk-sp- 开头的套餐专属 Key（按量计费的 sk- Key 不通用）` });
      return withLatency({ ok: false, message: 'API Key 无效或未授权 (401)' });
    }
    if (fetchRes.status === 403) {
      const hint = (await readErrorBody(fetchRes))?.message || '';
      if (/doesn't include API access/i.test(hint))
        return withLatency({ ok: false, message: '当前套餐不含 API 访问权限：Command Code 的 Go 套餐需升级到 GOAT / Pro / Max / Provider 才能调用 API' });
      return withLatency({ ok: false, message: `无访问权限 (403)${hint ? '：' + hint : ''}` });
    }
    if (fetchRes.status === 404) {
      if (ARK_PLAN_URLS.has(ep))
        return withLatency({ ok: false, message: arkPlanNotFoundMessage(ep, modelName, await readErrorBody(fetchRes)) });
      return withLatency({ ok: false, message: `模型 "${modelName}" 不存在 (404)` });
    }
    if (fetchRes.status === 410 && endpoint.includes('nvidia.com'))
      return withLatency({ ok: false, message: 'NVIDIA 账号缺少 Public API Endpoints 权限 (410)，请在 build.nvidia.com 申请开通后再试' });
    return withLatency({ ok: false, message: `服务器返回错误: ${fetchRes.status}` });
  } catch (err) {
    if (err.name === 'AbortError')
      return withLatency({ ok: false, message: `连接超时 (>${timeoutMs / 1000}s)` });
    return withLatency({ ok: false, message: `连接失败: ${err.message}` });
  }
}

// ============================================================
// Quota / balance probe
// ============================================================

const QUOTA_TIMEOUT_MS = 15000;

function toNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function quotaHttpError(status) {
  if (status === 401 || status === 403)
    return { ok: false, supported: true, message: `鉴权失败 (HTTP ${status})` };
  return { ok: false, supported: true, message: `额度接口返回错误 (HTTP ${status})` };
}

async function quotaHttpGet(url, headers, timeoutMs = QUOTA_TIMEOUT_MS) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: ac.signal });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
    return { status: res.status, ok: res.ok, json, text };
  } finally {
    clearTimeout(timer);
  }
}

/** 秒/毫秒时间戳或 ISO 字符串 → ISO 字符串 */
function toIsoTime(value) {
  if (value == null || value === '') return null;
  if (typeof value === 'number' || /^\d+$/.test(String(value))) {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) return null;
    const ms = n < 1e12 ? n * 1000 : n;
    return new Date(ms).toISOString();
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function normalizeWindow(key, usedPercent, resetsAt) {
  if (usedPercent == null || !Number.isFinite(usedPercent)) return null;
  const clamped = Math.max(0, Math.min(100, usedPercent));
  return {
    key,
    usedPercent: Math.round(clamped * 10) / 10,
    remainingPercent: Math.round((100 - clamped) * 10) / 10,
    ...(resetsAt ? { resetsAt } : {}),
  };
}

// ---- DeepSeek: GET https://api.deepseek.com/user/balance ----
async function queryDeepSeekQuota(record, timeoutMs) {
  const res = await quotaHttpGet('https://api.deepseek.com/user/balance', {
    Authorization: `Bearer ${record.apiKey}`,
    Accept: 'application/json',
  }, timeoutMs);
  if (!res.ok) return quotaHttpError(res.status);
  const infos = Array.isArray(res.json?.balance_infos) ? res.json.balance_infos : [];
  const info = infos.find(i => i && i.currency === 'CNY') || infos[0];
  if (!info) return { ok: false, supported: true, message: '未返回余额信息' };
  const amount = toNumber(info.total_balance);
  if (amount == null) return { ok: false, supported: true, message: '未返回余额信息' };
  return {
    ok: true,
    supported: true,
    kind: 'balance',
    balance: { amount, currency: info.currency || 'CNY' },
  };
}

// ---- OpenRouter: GET https://openrouter.ai/api/v1/credits ----
async function queryOpenRouterQuota(record, timeoutMs) {
  const res = await quotaHttpGet('https://openrouter.ai/api/v1/credits', {
    Authorization: `Bearer ${record.apiKey}`,
    Accept: 'application/json',
  }, timeoutMs);
  if (!res.ok) return quotaHttpError(res.status);
  const data = res.json?.data || res.json || {};
  const total = toNumber(data.total_credits);
  const used = toNumber(data.total_usage);
  if (total == null) return { ok: false, supported: true, message: '未返回额度信息' };
  const usedAmount = used ?? 0;
  return {
    ok: true,
    supported: true,
    kind: 'balance',
    balance: { amount: total - usedAmount, currency: 'USD', total, used: usedAmount },
  };
}

// ---- Moonshot: GET https://api.moonshot.cn/v1/users/me/balance ----
async function queryMoonshotQuota(record, timeoutMs) {
  const host = new URL(record.endpoint).hostname.toLowerCase();
  const res = await quotaHttpGet(`https://${host}/v1/users/me/balance`, {
    Authorization: `Bearer ${record.apiKey}`,
    Accept: 'application/json',
  }, timeoutMs);
  if (!res.ok) return quotaHttpError(res.status);
  const data = res.json?.data || {};
  const amount = toNumber(data.available_balance);
  if (amount == null) return { ok: false, supported: true, message: '未返回余额信息' };
  return {
    ok: true,
    supported: true,
    kind: 'balance',
    balance: { amount, currency: 'CNY' },
  };
}

// ---- 智谱 GLM: GET https://open.bigmodel.cn/api/monitor/usage/quota/limit ----
async function queryZhipuQuota(record, timeoutMs) {
  const host = new URL(record.endpoint).hostname.toLowerCase();
  const base = host.includes('bigmodel.cn') ? 'https://open.bigmodel.cn' : 'https://api.z.ai';
  const res = await quotaHttpGet(`${base}/api/monitor/usage/quota/limit`, {
    // 智谱该接口直接传 API Key，不加 Bearer 前缀
    Authorization: record.apiKey,
    'Content-Type': 'application/json',
    'Accept-Language': 'zh-CN,zh',
  }, timeoutMs);
  if (!res.ok) return quotaHttpError(res.status);
  if (res.json?.success === false)
    return { ok: false, supported: true, message: res.json?.msg || '额度接口返回错误' };
  const data = res.json?.data || {};
  const limits = Array.isArray(data.limits) ? data.limits : [];
  let five = null;
  let weekly = null;
  const unclassified = [];
  for (const item of limits) {
    const type = String(item?.type || '').toUpperCase();
    if (type !== 'TOKENS_LIMIT' && type !== 'CREDIT_LIMIT') continue;
    const used = toNumber(item.percentage);
    if (used == null) continue;
    const entry = { used, resetsAt: toIsoTime(item.nextResetTime) };
    if (item.unit === 3 && !five) five = entry;
    else if (item.unit === 6 && !weekly) weekly = entry;
    else unclassified.push(entry);
  }
  for (const entry of unclassified) {
    if (!five) five = entry;
    else if (!weekly) weekly = entry;
  }
  const windows = [];
  if (five) { const w = normalizeWindow('five_hour', five.used, five.resetsAt); if (w) windows.push(w); }
  if (weekly) { const w = normalizeWindow('weekly', weekly.used, weekly.resetsAt); if (w) windows.push(w); }
  if (!windows.length) return { ok: false, supported: true, message: '未返回额度信息' };
  return { ok: true, supported: true, kind: 'usage', windows };
}

function parsePercent(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const n = parseFloat(value.replace('%', '').trim());
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

// ---- MiniMax Coding Plan / Token Plan（M Plan）----
async function queryMiniMaxQuota(record, timeoutMs, isCn) {
  const base = isCn ? 'https://api.minimaxi.com' : 'https://api.minimax.io';
  const res = await quotaHttpGet(`${base}/v1/api/openplatform/coding_plan/remains`, {
    Authorization: `Bearer ${record.apiKey}`,
    'Content-Type': 'application/json',
  }, timeoutMs);
  if (!res.ok) return quotaHttpError(res.status);
  const statusCode = res.json?.base_resp?.status_code;
  // 非套餐的 Key 也会走到这里：按不支持处理，避免每张卡都挂一条失败提示
  if (statusCode != null && statusCode !== 0) return { ok: true, supported: false };
  const items = Array.isArray(res.json?.model_remains) ? res.json.model_remains : [];
  const item = items.find(i => i?.model_name === 'general');
  if (!item) return { ok: true, supported: false };
  const windows = [];
  const addWindow = (key, status, remainRaw, usedRaw, resetsAt) => {
    // status：1 正常 / 2 已用尽 / 3 无此限制
    if (status === 3) return;
    let remaining = toNumber(remainRaw);
    if (remaining == null) {
      const used = parsePercent(usedRaw);
      if (used == null) return;
      remaining = 100 - used;
    }
    if (status === 2) remaining = 0;
    const w = normalizeWindow(key, 100 - remaining, toIsoTime(resetsAt));
    if (w) windows.push(w);
  };
  addWindow(
    'five_hour',
    item.current_interval_status,
    item.current_interval_remaining_percent,
    item.current_interval_used_percent,
    item.end_time
  );
  addWindow(
    'weekly',
    item.current_weekly_status,
    item.current_weekly_remaining_percent,
    item.current_weekly_used_percent,
    item.weekly_end_time
  );
  if (!windows.length) return { ok: true, supported: false };
  return { ok: true, supported: true, kind: 'usage', windows };
}

// ---- Kimi Coding: GET https://api.kimi.com/coding/v1/usages ----
async function queryKimiCodingQuota(record, timeoutMs) {
  const res = await quotaHttpGet('https://api.kimi.com/coding/v1/usages', {
    Authorization: `Bearer ${record.apiKey}`,
    Accept: 'application/json',
  }, timeoutMs);
  if (!res.ok) return quotaHttpError(res.status);
  const windows = [];
  const limits = Array.isArray(res.json?.limits) ? res.json.limits : [];
  for (const item of limits) {
    const d = item?.detail;
    if (!d) continue;
    const limit = toNumber(d.limit);
    const remaining = toNumber(d.remaining);
    if (limit == null || limit <= 0 || remaining == null) continue;
    const used = Math.max(0, limit - remaining);
    const w = normalizeWindow('five_hour', (used / limit) * 100, toIsoTime(d.resetTime));
    if (w) windows.push(w);
    break;
  }
  const usage = res.json?.usage;
  if (usage) {
    const limit = toNumber(usage.limit);
    const remaining = toNumber(usage.remaining);
    if (limit != null && limit > 0 && remaining != null) {
      const used = Math.max(0, limit - remaining);
      const w = normalizeWindow('weekly', (used / limit) * 100, toIsoTime(usage.resetTime));
      if (w) windows.push(w);
    }
  }
  if (!windows.length) return { ok: true, supported: false };
  return { ok: true, supported: true, kind: 'usage', windows };
}

// ---- OpenCode Go: GET https://opencode.ai/zen/go/v1/usage ----
async function queryOpenCodeGoQuota(record, timeoutMs) {
  const res = await quotaHttpGet('https://opencode.ai/zen/go/v1/usage', {
    Authorization: `Bearer ${record.apiKey}`,
    Accept: 'application/json',
  }, timeoutMs);
  if (res.status === 403)
    return { ok: false, supported: true, message: '当前 API Key 没有 OpenCode Go 订阅 (HTTP 403)' };
  if (!res.ok) return quotaHttpError(res.status);
  const usage = res.json?.usage || {};
  const windows = [];
  for (const [field, key] of [['rolling', 'five_hour'], ['weekly', 'weekly'], ['monthly', 'monthly']]) {
    const win = usage[field];
    if (!win) continue;
    const pct = toNumber(win.percent);
    if (pct == null) continue;
    const w = normalizeWindow(key, pct, pct > 0 ? toIsoTime(win.resetsAt) : null);
    if (w) windows.push(w);
  }
  if (!windows.length) return { ok: false, supported: true, message: '未返回额度信息' };
  return { ok: true, supported: true, kind: 'usage', windows };
}

// ---- 火山方舟 Agent Plan / Coding Plan（AK/SK 签名 OpenAPI）----
const VOLC_HOST = 'open.volcengineapi.com';
const VOLC_SERVICE = 'ark';
const VOLC_API_VERSION = '2024-01-01';
const VOLC_CONTENT_TYPE = 'application/json; charset=utf-8';
const VOLC_SIGNED_HEADERS = 'host;x-date;x-content-sha256;content-type';

function sha256Hex(data) {
  return createHash('sha256').update(data).digest('hex');
}
function hmacSha256(key, data) {
  return createHmac('sha256', key).update(data).digest();
}
function volcUriEncode(input) {
  return encodeURIComponent(input).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}
function volcCanonicalQuery(action, region) {
  return [
    ['Action', action],
    ['Region', region],
    ['Version', VOLC_API_VERSION],
  ]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([k, v]) => `${volcUriEncode(k)}=${volcUriEncode(v)}`)
    .join('&');
}
function volcSign(accessKeyId, secretAccessKey, region, canonicalQuery, body) {
  const now = new Date();
  const xDate = `${now.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;
  const shortDate = xDate.slice(0, 8);
  const xContentSha256 = sha256Hex(body);
  // 火山签名 V4：canonical headers 固定顺序（不按字母序），algorithm 为 HMAC-SHA256，scope 结尾 request
  const canonicalHeaders = `host:${VOLC_HOST}\nx-date:${xDate}\nx-content-sha256:${xContentSha256}\ncontent-type:${VOLC_CONTENT_TYPE}\n`;
  const canonicalRequest = `POST\n/\n${canonicalQuery}\n${canonicalHeaders}\n${VOLC_SIGNED_HEADERS}\n${xContentSha256}`;
  const credentialScope = `${shortDate}/${region}/${VOLC_SERVICE}/request`;
  const stringToSign = `HMAC-SHA256\n${xDate}\n${credentialScope}\n${sha256Hex(canonicalRequest)}`;
  const kDate = hmacSha256(secretAccessKey, shortDate);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, VOLC_SERVICE);
  const kSigning = hmacSha256(kService, 'request');
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex');
  const authorization = `HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${VOLC_SIGNED_HEADERS}, Signature=${signature}`;
  return { authorization, xDate, xContentSha256 };
}
function volcIsAuthError(code, message) {
  return /auth|signature|accessdenied|denied|unauthorized|forbidden|credential|token/i.test(`${code} ${message}`);
}
async function volcOpenApiCall(region, accessKeyId, secretAccessKey, action, timeoutMs) {
  const canonicalQuery = volcCanonicalQuery(action, region);
  const url = `https://${VOLC_HOST}/?${canonicalQuery}`;
  const body = '';
  const { authorization, xDate, xContentSha256 } = volcSign(
    accessKeyId, secretAccessKey, region, canonicalQuery, body
  );
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'X-Date': xDate,
        'X-Content-Sha256': xContentSha256,
        'Content-Type': VOLC_CONTENT_TYPE,
        'Authorization': authorization,
      },
      body,
      signal: ac.signal,
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
    const metaErr = json?.ResponseMetadata?.Error || json?.Error;
    if (metaErr) {
      return { error: { code: metaErr.Code || '', message: metaErr.Message || '' }, status: res.status };
    }
    if (!res.ok) return { error: { code: '', message: `HTTP ${res.status}` }, status: res.status };
    return { json };
  } finally {
    clearTimeout(timer);
  }
}
async function queryVolcengineQuota(record, timeoutMs) {
  if (!record.accessKeyId || !record.secretAccessKey) {
    return {
      ok: false,
      supported: true,
      code: 'missing_aksk',
      message: '需在模型配置里填写火山引擎 AccessKey / SecretKey 才能查询套餐额度',
    };
  }
  let region = 'cn-beijing';
  try {
    const host = new URL(record.endpoint).hostname.toLowerCase();
    region = host.split('.').find(p => p.startsWith('cn-') || p.startsWith('ap-')) || region;
  } catch { /* keep default */ }

  // 1) Agent Plan：GetAFPUsage
  const afp = await volcOpenApiCall(region, record.accessKeyId, record.secretAccessKey, 'GetAFPUsage', timeoutMs);
  if (afp.error) {
    if (volcIsAuthError(afp.error.code, afp.error.message)) {
      return {
        ok: false,
        supported: true,
        message: `火山引擎 AK/SK 鉴权失败：${afp.error.message || afp.error.code}`,
      };
    }
  } else if (afp.json) {
    const result = afp.json.Result || afp.json;
    const windows = [];
    for (const [field, key] of [['AFPFiveHour', 'five_hour'], ['AFPWeekly', 'weekly'], ['AFPMonthly', 'monthly']]) {
      const win = result[field];
      if (!win) continue;
      const quota = toNumber(win.Quota);
      if (quota == null || quota <= 0) continue;
      const used = toNumber(win.Used) ?? 0;
      const w = normalizeWindow(key, (used / quota) * 100, toIsoTime(win.ResetTime));
      if (w) windows.push(w);
    }
    if (windows.length) {
      return { ok: true, supported: true, kind: 'usage', plan: 'Agent Plan', windows };
    }
  }

  // 2) Coding Plan：GetCodingPlanUsage
  const coding = await volcOpenApiCall(region, record.accessKeyId, record.secretAccessKey, 'GetCodingPlanUsage', timeoutMs);
  if (coding.error) {
    if (volcIsAuthError(coding.error.code, coding.error.message)) {
      return {
        ok: false,
        supported: true,
        message: `火山引擎 AK/SK 鉴权失败：${coding.error.message || coding.error.code}`,
      };
    }
    return {
      ok: false,
      supported: true,
      message: `额度接口返回错误：${coding.error.message || coding.error.code}`,
    };
  }
  if (coding.json) {
    const result = coding.json.Result || coding.json;
    const arr = result.QuotaUsage || result.Usages || result.Details;
    const windows = [];
    if (Array.isArray(arr)) {
      for (const item of arr) {
        const label = String(item?.Level || item?.Type || item?.Period || item?.Label || item?.Window || '').toLowerCase();
        let key = null;
        if (['session', '5h', 'fivehour', 'five_hour', 'rolling_5h'].includes(label)) key = 'five_hour';
        else if (['weekly', 'week', '7d'].includes(label)) key = 'weekly';
        else if (['monthly', 'month'].includes(label)) key = 'monthly';
        if (!key) continue;
        const used = toNumber(item.Percent ?? item.UsedPercent ?? item.UsagePercent);
        if (used == null) continue;
        const w = normalizeWindow(key, used, toIsoTime(item.ResetTime ?? item.ResetTimestamp));
        if (w) windows.push(w);
      }
    }
    if (windows.length) {
      return { ok: true, supported: true, kind: 'usage', plan: 'Coding Plan', windows };
    }
  }
  return { ok: false, supported: true, message: '未查询到有效的套餐用量' };
}

/** 按 endpoint 识别供应商并查询余额/额度；不支持的供应商返回 { ok: true, supported: false } */
export async function queryModelQuota(record, timeoutMs = QUOTA_TIMEOUT_MS) {
  let host = '';
  let pathname = '';
  try {
    const u = new URL(record.endpoint);
    host = u.hostname.toLowerCase();
    pathname = u.pathname.toLowerCase();
  } catch {
    return { ok: true, supported: false };
  }
  try {
    if (host === 'api.deepseek.com') return await queryDeepSeekQuota(record, timeoutMs);
    if (host === 'openrouter.ai') return await queryOpenRouterQuota(record, timeoutMs);
    if (host === 'api.moonshot.cn' || host === 'api.moonshot.ai') return await queryMoonshotQuota(record, timeoutMs);
    if (host === 'open.bigmodel.cn' || host === 'api.z.ai') return await queryZhipuQuota(record, timeoutMs);
    if (host === 'api.minimaxi.com') return await queryMiniMaxQuota(record, timeoutMs, true);
    if (host === 'api.minimax.io') return await queryMiniMaxQuota(record, timeoutMs, false);
    if (host === 'api.kimi.com' && pathname.includes('/coding')) return await queryKimiCodingQuota(record, timeoutMs);
    if (host === 'opencode.ai' && pathname.includes('/zen/go')) return await queryOpenCodeGoQuota(record, timeoutMs);
    if (host.endsWith('.volces.com') && (pathname.includes('/api/plan') || pathname.includes('/api/coding'))) {
      return await queryVolcengineQuota(record, timeoutMs);
    }
    return { ok: true, supported: false };
  } catch (err) {
    if (err?.name === 'AbortError') return { ok: false, supported: true, message: '额度查询超时' };
    return { ok: false, supported: true, message: `额度查询失败: ${err.message}` };
  }
}

// ============================================================
// Middleware factory
// ============================================================

export function createAiModelMiddleware(options = {}) {
  const { testTimeoutMs = 30000 } = options;
  const router = Router();

  router.get('/ai-model/providers', (_req, res) => {
    res.json({ providers: PROVIDERS });
  });

  router.get('/ai-model/models', async (req, res) => {
    const { endpoint } = req.query;
    if (!endpoint || typeof endpoint !== 'string')
      return res.status(400).json({ message: 'Missing endpoint parameter' });

    let parsedUrl;
    try { parsedUrl = new URL(endpoint); } catch {
      return res.status(400).json({ message: 'Invalid endpoint URL' });
    }
    if (!['http:', 'https:'].includes(parsedUrl.protocol))
      return res.status(400).json({ message: 'Only http/https endpoints are allowed' });

    const apiKey = (req.headers['x-api-key'] || '').trim();
    const ep = endpoint.replace(/\/$/, '');

    // OpenRouter: real-time public API
    if (ep === 'https://openrouter.ai/api/v1') {
      const models = await fetchOpenRouterModels(testTimeoutMs);
      return res.json({ models, source: 'live' });
    }

    // Ollama: real-time local API
    if (ep === 'http://localhost:11434/v1') {
      const models = await fetchOllamaModels(ep, testTimeoutMs);
      return res.json({ models, source: models.length ? 'live' : 'empty' });
    }

    const builtin = (BUILTIN_MODELS[ep] || []).map(m =>
      typeof m === 'string' ? { id: m, desc: '' } : { id: m.id, desc: m.desc || '' }
    );

    // OpenCode Go: public /models, no auth required, real-time
    // (annotated with each model's protocol family from the local table)
    if (ep === OPENCODE_GO_URL) {
      const live = await fetchOpenCodeGoModels(testTimeoutMs);
      if (live && live.length) return res.json({ models: live, source: 'live' });
      return res.json({ models: builtin, source: builtin.length ? 'builtin' : 'empty' });
    }

    // Command Code: public /models (no auth), Claude 系带协议提示
    if (ep === COMMAND_CODE_URL) {
      const live = await fetchCommandCodeModels(testTimeoutMs);
      if (live && live.length) return res.json({ models: live, source: 'live' });
      return res.json({ models: builtin, source: builtin.length ? 'builtin' : 'empty' });
    }

    // 火山方舟套餐：**实时拉** /models（2026-10-27 用户拍板的方向，理由见文件头）。
    // 这个目录是全量模型目录而不是套餐清单，所以会混进 qwen3 / seedream / 已下线
    // 模型 —— 已知且接受：宁可下拉框里看到用不了的，也别看不到上游新发的。
    // 没有 Key 时 /models 回 401，fetchLiveModels 返 null → 退回内置兜底清单。
    if (ARK_PLAN_URLS.has(ep)) {
      if (apiKey) {
        const live = await fetchLiveModels(ep, apiKey, testTimeoutMs);
        if (live && live.length) return res.json({ models: live, source: 'live' });
      }
      return res.json({ models: builtin, source: builtin.length ? 'builtin' : 'empty' });
    }

    // Live fetch when API Key is provided
    if (apiKey) {
      const live = await fetchLiveModels(ep, apiKey, testTimeoutMs);
      if (live && live.length) {
        const liveIds = new Set(live.map(m => m.id));
        return res.json({
          models: [...live, ...builtin.filter(m => !liveIds.has(m.id))],
          source: 'live',
        });
      }
    }

    return res.json({ models: builtin, source: builtin.length ? 'builtin' : 'empty' });
  });

  router.post('/ai-model/test', async (req, res) => {
    const { endpoint, modelName, id } = req.body || {};
    let { apiKey } = req.body || {};
    if (!endpoint || !modelName)
      return res.status(400).json({ ok: false, message: '缺少必填参数: endpoint 或 modelName' });

    let parsedUrl;
    try { parsedUrl = new URL(endpoint); } catch {
      return res.status(400).json({ ok: false, message: '接口地址格式不正确' });
    }
    if (!['http:', 'https:'].includes(parsedUrl.protocol))
      return res.status(400).json({ ok: false, message: '接口地址只支持 http/https' });

    // 编辑已有模型时允许不带明文 Key：按 id 取服务端保存的那把
    if (!apiKey && id != null) {
      const saved = savedModels.get(parseInt(id, 10));
      if (saved) apiKey = saved.apiKey;
    }

    const result = await testModelConnection({ endpoint, modelName, apiKey, timeoutMs: testTimeoutMs });
    res.json(result);
  });

  router.post('/ai-model/models', (req, res) => {
    const { endpoint, modelName, displayName, apiKey, accessKeyId, secretAccessKey } = req.body || {};
    if (!endpoint || !modelName)
      return res.status(400).json({ message: '缺少必填参数: endpoint 或 modelName' });
    try {
      const u = new URL(endpoint);
      if (!['http:', 'https:'].includes(u.protocol)) throw new Error();
    } catch {
      return res.status(400).json({ message: '接口地址格式不正确' });
    }
    const id = nextId++;
    const now = new Date().toISOString();
    const record = {
      id,
      endpoint: endpoint.trim(),
      modelName: modelName.trim(),
      displayName: (displayName || modelName).trim(),
      apiKey: apiKey || '',
      apiKeyMasked: maskApiKey(apiKey || ''),
      // 火山方舟套餐用量查询用的账号 AK/SK（可选）
      accessKeyId: typeof accessKeyId === 'string' ? accessKeyId.trim() : '',
      secretAccessKey: typeof secretAccessKey === 'string' ? secretAccessKey.trim() : '',
      // 第一个保存的模型自动成为默认模型
      isDefault: savedModels.size === 0,
      createdAt: now,
      updatedAt: now,
    };
    savedModels.set(id, record);
    res.status(201).json({ id, message: '保存成功', model: publicModel(record) });
  });

  router.put('/ai-model/models/:id', (req, res) => {
    const id = parseInt(req.params.id, 10);
    const record = savedModels.get(id);
    if (!record) return res.status(404).json({ message: '模型不存在' });

    const { endpoint, modelName, displayName, apiKey, accessKeyId, secretAccessKey } = req.body || {};
    if (endpoint !== undefined) {
      if (!endpoint || typeof endpoint !== 'string')
        return res.status(400).json({ message: '缺少必填参数: endpoint' });
      try {
        const u = new URL(endpoint);
        if (!['http:', 'https:'].includes(u.protocol)) throw new Error();
      } catch {
        return res.status(400).json({ message: '接口地址格式不正确' });
      }
      record.endpoint = endpoint.trim();
    }
    if (modelName !== undefined) {
      if (!modelName || typeof modelName !== 'string')
        return res.status(400).json({ message: '缺少必填参数: modelName' });
      record.modelName = modelName.trim();
    }
    if (displayName !== undefined)
      record.displayName = (displayName || record.modelName).trim();
    // 编辑时 API Key 留空表示保持原 Key 不变
    if (typeof apiKey === 'string' && apiKey.trim()) {
      record.apiKey = apiKey;
      record.apiKeyMasked = maskApiKey(apiKey);
    }
    // 火山引擎 AK/SK 同样留空保持原值
    if (typeof accessKeyId === 'string' && accessKeyId.trim())
      record.accessKeyId = accessKeyId.trim();
    if (typeof secretAccessKey === 'string' && secretAccessKey.trim())
      record.secretAccessKey = secretAccessKey.trim();
    record.updatedAt = new Date().toISOString();
    res.json({ id, message: '更新成功', model: publicModel(record) });
  });

  // 保存模型优先级顺序（列表拖动排序后调用）。ids 必须是当前全部模型的完整排列。
  router.post('/ai-model/models/reorder', (req, res) => {
    const rawIds = req.body?.ids;
    if (!Array.isArray(rawIds)) return res.status(400).json({ message: '缺少必填参数: ids' });
    const ids = rawIds.map((v) => Number(v));
    if (ids.some((n) => !Number.isInteger(n))) return res.status(400).json({ message: 'ids 必须是数字数组' });
    const unique = new Set(ids);
    if (unique.size !== ids.length || ids.length !== savedModels.size || !ids.every((id) => savedModels.has(id)))
      return res.status(400).json({ message: '模型列表已变化，请刷新后重试' });
    const ordered = ids.map((id) => [id, savedModels.get(id)]);
    savedModels.clear();
    for (const [id, record] of ordered) savedModels.set(id, record);
    res.json({ ok: true, message: '排序已保存' });
  });

  router.post('/ai-model/models/:id/default', (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (!savedModels.has(id)) return res.status(404).json({ message: '模型不存在' });
    for (const record of savedModels.values()) record.isDefault = record.id === id;
    res.json({ id, message: '已设为默认模型' });
  });

  router.post('/ai-model/models/:id/copy', (req, res) => {
    const id = parseInt(req.params.id, 10);
    const source = savedModels.get(id);
    if (!source) return res.status(404).json({ message: '模型不存在' });
    const bodyName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
    const newId = nextId++;
    const now = new Date().toISOString();
    const clone = {
      id: newId,
      endpoint: source.endpoint,
      modelName: source.modelName,
      displayName: bodyName || `${source.displayName} 副本`,
      apiKey: source.apiKey,
      apiKeyMasked: source.apiKeyMasked,
      accessKeyId: source.accessKeyId || '',
      secretAccessKey: source.secretAccessKey || '',
      // 克隆出来的配置不抢占默认模型
      isDefault: false,
      createdAt: now,
      updatedAt: now,
    };
    savedModels.set(newId, clone);
    res.status(201).json({ id: newId, message: '复制成功', model: publicModel(clone) });
  });

  router.post('/ai-model/models/:id/test', async (req, res) => {
    const id = parseInt(req.params.id, 10);
    const record = savedModels.get(id);
    if (!record) return res.status(404).json({ ok: false, message: '模型不存在' });
    const result = await testModelConnection({
      endpoint: record.endpoint,
      modelName: record.modelName,
      apiKey: record.apiKey,
      timeoutMs: testTimeoutMs,
    });
    res.json({ id, ...result });
  });

  router.get('/ai-model/models/:id/quota', async (req, res) => {
    const id = parseInt(req.params.id, 10);
    const record = savedModels.get(id);
    if (!record) return res.status(404).json({ ok: false, message: '模型不存在' });
    const result = await queryModelQuota(record, QUOTA_TIMEOUT_MS);
    res.json(result);
  });

  router.get('/ai-model/models/saved', (_req, res) => {
    res.json({ models: Array.from(savedModels.values()).map(publicModel) });
  });

  // 复用已保存供应商的凭据：按 endpoint 取回该供应商当前保存的 API Key。
  // 普通列表接口只给脱敏 Key，添加同供应商的另一个模型时需要明文 Key 才能保存/测试；
  // 同 endpoint 有多个 Key 时优先取默认模型那条，否则取最近保存的一条。
  router.get('/ai-model/provider-credential', (req, res) => {
    const endpoint = typeof req.query?.endpoint === 'string' ? req.query.endpoint.trim().replace(/\/+$/, '') : '';
    if (!endpoint) return res.status(400).json({ message: 'Missing endpoint parameter' });
    const matches = Array.from(savedModels.values()).filter(
      (record) => typeof record.endpoint === 'string'
        && record.endpoint.trim().replace(/\/+$/, '') === endpoint
        && record.apiKey
    );
    if (!matches.length) return res.status(404).json({ message: 'No saved credential for this endpoint' });
    const hit = matches.find((record) => record.isDefault) || matches[matches.length - 1];
    res.json({
      endpoint: hit.endpoint,
      apiKey: hit.apiKey,
      accessKeyId: hit.accessKeyId || '',
      secretAccessKey: hit.secretAccessKey || '',
    });
  });

  // 导出：包含明文 API Key，用于备份/迁移；普通列表接口仍只返回脱敏 Key
  router.get('/ai-model/models/export', (_req, res) => {
    const models = Array.from(savedModels.values()).map(record => ({
      endpoint: record.endpoint,
      modelName: record.modelName,
      displayName: record.displayName,
      apiKey: record.apiKey || '',
      ...(record.accessKeyId
        ? { accessKeyId: record.accessKeyId, secretAccessKey: record.secretAccessKey || '' }
        : {}),
      isDefault: !!record.isDefault,
    }));
    res.json({
      version: 1,
      exportedAt: new Date().toISOString(),
      models,
    });
  });

  // 导入：合并到现有列表，按 endpoint + modelName + apiKey 去重；
  // 导入文件里标记 isDefault 的模型会成为默认模型
  router.post('/ai-model/models/import', (req, res) => {
    const body = req.body;
    const list = Array.isArray(body) ? body : (Array.isArray(body?.models) ? body.models : null);
    if (!list) return res.status(400).json({ message: '导入数据格式不正确：缺少 models 数组' });

    const seen = new Set(
      Array.from(savedModels.values()).map(r => `${r.endpoint}\u0000${r.modelName}\u0000${r.apiKey}`)
    );
    let imported = 0;
    let skipped = 0;
    let madeDefault = false;
    let defaultId = null;

    for (const item of list) {
      if (!item || typeof item !== 'object') { skipped++; continue; }
      const endpoint = typeof item.endpoint === 'string' ? item.endpoint.trim() : '';
      const modelName = typeof item.modelName === 'string' ? item.modelName.trim() : '';
      if (!endpoint || !modelName) { skipped++; continue; }
      try {
        const u = new URL(endpoint);
        if (!['http:', 'https:'].includes(u.protocol)) throw new Error();
      } catch {
        skipped++;
        continue;
      }
      const apiKey = typeof item.apiKey === 'string' ? item.apiKey : '';
      const dedupeKey = `${endpoint}\u0000${modelName}\u0000${apiKey}`;
      if (seen.has(dedupeKey)) { skipped++; continue; }
      seen.add(dedupeKey);

      const id = nextId++;
      const now = new Date().toISOString();
      const record = {
        id,
        endpoint,
        modelName,
        displayName: (typeof item.displayName === 'string' && item.displayName.trim()) || modelName,
        apiKey,
        apiKeyMasked: maskApiKey(apiKey),
        accessKeyId: typeof item.accessKeyId === 'string' ? item.accessKeyId.trim() : '',
        secretAccessKey: typeof item.secretAccessKey === 'string' ? item.secretAccessKey.trim() : '',
        // 空库时第一条自动成为默认，随后若导入文件里标记了默认则覆盖
        isDefault: savedModels.size === 0,
        createdAt: now,
        updatedAt: now,
      };
      savedModels.set(id, record);
      imported++;
      if (record.isDefault) defaultId = id;
      if (item.isDefault === true && !madeDefault) {
        for (const r of savedModels.values()) r.isDefault = r.id === id;
        defaultId = id;
        madeDefault = true;
      }
    }

    res.json({
      imported,
      skipped,
      defaultId,
      models: Array.from(savedModels.values()).map(publicModel),
    });
  });

  router.delete('/ai-model/models/:id', (req, res) => {
    const id = parseInt(req.params.id, 10);
    const record = savedModels.get(id);
    if (!record) return res.status(404).json({ message: '模型不存在' });
    savedModels.delete(id);
    // 删除的是默认模型时，把剩余的第一个模型提升为默认，保证列表里始终有默认项
    let defaultId = null;
    if (record.isDefault) {
      const next = savedModels.values().next().value;
      if (next) {
        next.isDefault = true;
        defaultId = next.id;
      }
    }
    res.json({ message: '删除成功', defaultId });
  });

  return router;
}
