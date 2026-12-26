/**
 * 各供应商的「用量 / 充值 / 订阅管理」页面。
 * SavedModelList 模型行上的「打开用量 / 充值页」按钮用：按接口地址的域名匹配，
 * 认不出的（本地网关、自建服务等）返回空串，按钮不显示。
 * 阿里云百炼的 Token Plan / Coding Plan 各有专属控制台页，排在通用 dashscope 之前。
 */
const PAGES = [
  { test: /token-plan\..*\.maas\.aliyuncs\.com/i, url: 'https://bailian.console.aliyun.com/cn-beijing/subscription/token-plan/personal' },
  { test: /coding\.dashscope\.aliyuncs\.com/i, url: 'https://bailian.console.aliyun.com/cn-beijing/subscription/coding-plan' },
  { test: /dashscope\.aliyuncs\.com/i, url: 'https://bailian.console.aliyun.com/' },
  { test: /ark\.cn-beijing\.volces\.com/i, url: 'https://console.volcengine.com/ark' },
  { test: /qianfan\.baidubce\.com/i, url: 'https://console.bce.baidu.com/qianfan/overview' },
  { test: /open\.bigmodel\.cn/i, url: 'https://open.bigmodel.cn/usercenter/overview' },
  { test: /api\.deepseek\.com/i, url: 'https://platform.deepseek.com/usage' },
  { test: /api\.moonshot\.cn/i, url: 'https://platform.moonshot.cn/console/info' },
  { test: /api\.minimaxi?\.com|api\.minimax\.chat/i, url: 'https://platform.minimaxi.com/user-center/basic-information' },
  { test: /api\.anthropic\.com/i, url: 'https://console.anthropic.com/settings/billing' },
  { test: /api\.openai\.com/i, url: 'https://platform.openai.com/usage' },
  { test: /generativelanguage\.googleapis\.com/i, url: 'https://aistudio.google.com/app/apikey' },
  { test: /api\.x\.ai/i, url: 'https://console.x.ai/' },
  { test: /api\.mistral\.ai/i, url: 'https://console.mistral.ai/' },
  { test: /api\.groq\.com/i, url: 'https://console.groq.com/' },
  { test: /api\.together\.xyz/i, url: 'https://api.together.ai/settings/billing' },
  { test: /api\.cohere\.com/i, url: 'https://dashboard.cohere.com/' },
  { test: /openrouter\.ai/i, url: 'https://openrouter.ai/settings/credits' },
  { test: /integrate\.api\.nvidia\.com/i, url: 'https://build.nvidia.com/' },
  { test: /apihub\.agnes-ai\.com|api\.agnes-ai\.cn/i, url: 'https://www.agnes-ai.com/' },
  { test: /amr-link\.open-design\.ai/i, url: 'https://open-design.ai/' },
  { test: /opencode\.ai/i, url: 'https://opencode.ai/' },
  { test: /api\.commandcode\.ai/i, url: 'https://commandcode.ai/' },
];

export function providerUsageUrlForEndpoint(endpoint) {
  const raw = typeof endpoint === 'string' ? endpoint.trim() : '';
  if (!raw) return '';
  let host = '';
  try { host = new URL(raw).hostname.toLowerCase(); } catch { return ''; }
  const hit = PAGES.find(p => p.test.test(host));
  return hit ? hit.url : '';
}
