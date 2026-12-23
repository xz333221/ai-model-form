export default {
  // Field labels
  endpoint: '接口地址',
  endpointPlaceholder: '选择或输入接口地址',
  apiKey: 'API Key',
  apiKeyPlaceholder: '输入 API Key',
  apiKeyEditPlaceholder: '留空则保持原 Key 不变',
  model: '模型',
  modelPlaceholder: '选择或输入模型',
  displayName: '显示名称',
  displayNamePlaceholder: '默认使用模型名称',

  // Validation
  errEndpointRequired: '请填写接口地址',
  errModelRequired: '请填写模型',

  // Async states
  loadingModels: '加载模型列表…',
  testing: '测试中…',
  test: '测试',
  saving: '保存中…',
  save: '保存模型',

  // Result fallbacks
  okDefault: '连接成功',
  failDefault: '连接失败',
  saveFailDefault: '保存失败',
  networkError: '网络错误',

  // Actions
  cancel: '取消',

  // Saved model list
  saved: {
    title: '已保存的模型',
    add: '添加模型',
    addTitle: '添加模型',
    editTitle: '编辑模型',
    close: '关闭',
    loading: '加载中…',
    empty: '暂未配置模型',
    emptyHint: '点击「添加模型」配置第一个 AI 模型接口',
    refresh: '刷新',
    testAll: '全部检测',
    testingAll: '检测中…',
    default: '默认',
    setDefault: '设为默认',
    edit: '编辑',
    delete: '删除',
    confirmDelete: '确认删除',
    test: '测试连接',
    testing: '检测中',
    connected: '已连通',
    failed: '未连通',
    untested: '未检测',
    loadFailed: '加载失败',
    updateFailed: '操作失败',
    loadFailedHint: '无法连接到后端接口，请确认已挂载 ai-model-form 服务端中间件',
  },

  // Providers — 25 built-in
  provider: {
    openai: 'OpenAI',
    anthropic: 'Anthropic (Claude)',
    deepseek: 'DeepSeek',
    gemini: 'Google (Gemini)',
    xai: 'xAI (Grok)',
    meta: 'Meta (Llama)',
    nvidia: '英伟达',
    mistral: 'Mistral AI',
    minimax: 'MiniMax',
    moonshot: 'Moonshot (Kimi)',
    zhipu: '智谱 (GLM)',
    qwen: '阿里 (Qwen)',
    qianfan: '百度千帆 (Baidu Qianfan)',
    cohere: 'Cohere',
    groq: 'Groq',
    together: 'Together AI',
    openrouter: 'OpenRouter',
    opencode: 'OpenCode Go (订阅)',
    commandcode: 'Command Code',
    'ark-agent-plan': '火山方舟 Agent Plan',
    'ark-coding-plan': '火山方舟 Coding Plan',
    ollama: 'Ollama (本地)',
    agnes: 'Agnes AI',
    'agnes-cn': 'Agnes AI（国内版）',
    opendesign: 'OpenDesign (AMR)',
  },
};
