/**
 * Built-in provider presets shared by AddModelForm and SavedModelList.
 * Each entry: { id, url, icon } — `icon` is a @lobehub/icons-static-png icon name
 * (or one of the inline logos handled in providerLogo.js).
 */
export const PROVIDERS = [
  { id: 'openai',     url: 'https://api.openai.com/v1',                                 icon: 'openai' },
  { id: 'anthropic',  url: 'https://api.anthropic.com/v1',                             icon: 'claude-color' },
  { id: 'deepseek',   url: 'https://api.deepseek.com/v1',                               icon: 'deepseek-color' },
  { id: 'gemini',     url: 'https://generativelanguage.googleapis.com/v1beta/openai',   icon: 'gemini-color' },
  { id: 'xai',        url: 'https://api.x.ai/v1',                                       icon: 'grok' },
  { id: 'meta',       url: 'https://api.llama-api.com/v1',                              icon: 'meta-color' },
  { id: 'nvidia',     url: 'https://integrate.api.nvidia.com/v1',                       icon: 'nvidia-color' },
  { id: 'mistral',    url: 'https://api.mistral.ai/v1',                                 icon: 'mistral-color' },
  { id: 'minimax',    url: 'https://api.minimaxi.com/v1',                               icon: 'minimax-color' },
  { id: 'moonshot',   url: 'https://api.moonshot.cn/v1',                                icon: 'kimi-color' },
  { id: 'zhipu',      url: 'https://open.bigmodel.cn/api/paas/v4',                      icon: 'zhipu-color' },
  { id: 'qwen',       url: 'https://dashscope.aliyuncs.com/compatible-mode/v1',         icon: 'qwen-color' },
  // 阿里云百炼 Token Plan（个人版）：订阅套餐专属数据面，Key 是 sk-sp- 开头，
  // 与上面按量计费的 dashscope 通用地址不互通，混用会 401 / 额外扣费。
  // 团队版把 host 里的 token-plan 换成自己的 WorkspaceId（{WorkspaceId}.cn-beijing.maas.aliyuncs.com），手填即可。
  { id: 'aliyun-token-plan',  url: 'https://token-plan.cn-beijing.maas.aliyuncs.com/compatible-mode/v1', icon: 'bailian-color' },
  // 阿里云百炼 Coding Plan（旧版按次套餐）：同样是 sk-sp- 专属 Key + 专属地址。
  { id: 'aliyun-coding-plan', url: 'https://coding.dashscope.aliyuncs.com/v1',                          icon: 'bailian-color' },
  // 百度千帆 Token Plan：专属数据面路径（OpenAI 兼容）。@lobehub 图标包有 baidu-color。
  { id: 'qianfan',    url: 'https://qianfan.baidubce.com/v2/tokenplan/personal',        icon: 'baidu-color' },
  { id: 'cohere',     url: 'https://api.cohere.com/v2',                                  icon: 'cohere-color' },
  { id: 'groq',       url: 'https://api.groq.com/openai/v1',                            icon: 'groq' },
  { id: 'together',   url: 'https://api.together.xyz/v1',                               icon: 'together-color' },
  { id: 'openrouter', url: 'https://openrouter.ai/api/v1',                              icon: 'openrouter' },
  { id: 'opencode',   url: 'https://opencode.ai/zen/go/v1',                             icon: 'opencode' },
  { id: 'commandcode', url: 'https://api.commandcode.ai/provider/v1',                    icon: 'commandcode' },
  { id: 'agnes',      url: 'https://apihub.agnes-ai.com/v1',                            icon: 'agnes' },
  // Agnes AI 国内版：同一套 OpenAI 兼容接口，数据面换成 .cn 域名（国际版走上面的 apihub）
  { id: 'agnes-cn',   url: 'https://api.agnes-ai.cn/v1',                                icon: 'agnes-cn' },
  // OpenDesign AMR：数据面在 amr-link 子域，站点主域名是 SPA（/v1 只会回 HTML）
  { id: 'opendesign', url: 'https://amr-link.open-design.ai/v1',                        icon: 'opendesign' },
  // 火山方舟订阅套餐：同一域名，套餐不同则数据面路径不同（/api/plan/v3 与 /api/coding/v3），
  // 填错会直接 404。两套套餐都只认套餐内的模型名，不是自建 Endpoint ID。
  { id: 'ark-agent-plan',  url: 'https://ark.cn-beijing.volces.com/api/plan/v3',        icon: 'volcengine-color' },
  { id: 'ark-coding-plan', url: 'https://ark.cn-beijing.volces.com/api/coding/v3',      icon: 'volcengine-color' },
  { id: 'ollama',     url: 'http://localhost:11434/v1',                                  icon: 'ollama' },
  // WorkBuddy 本地桥：只监听本机回环，默认端口 39320，OpenAI 兼容接口，Key 用桥自己的本地 Key。
  { id: 'workbuddy',  url: 'http://127.0.0.1:39320/v1',                                  icon: 'workbuddy-color' },
];
