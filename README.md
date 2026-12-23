# ai-model-form

[![npm version](https://img.shields.io/npm/v/ai-model-form)](https://www.npmjs.com/package/ai-model-form)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A Vue 3 AI model configuration form component backed by an Express middleware.  
Supports adding, testing, and managing AI model providers (OpenAI-compatible).

## Features

- Add/edit AI model configurations (endpoint, model name, display name, API Key)
- "Save & Use" button when adding: saves the model and sets it as the default in one click
- `<SavedModelList>`: full CRUD list of saved models with provider logos, connectivity status, remaining quota/balance, a changeable default model, one-click config duplication, JSON import/export, and auto-select of an available model (add/edit open in a modal). Cards are grouped into **available** and **unavailable**; drag the grip handle to reorder them — the order is the fallback priority used by auto-select
- Remaining quota/balance display after a successful connectivity test (DeepSeek, OpenRouter, Moonshot, Zhipu GLM, MiniMax Coding, Kimi Coding, OpenCode Go, Volcengine Ark Agent/Coding Plan via optional AK/SK)
- Built-in provider presets (OpenAI, DeepSeek, MiniMax, Ollama, and more)
- Auto-fetch model list from any OpenAI-compatible `/v1/models` endpoint
- Test API connection before saving
- Packaged as an npm library — drop into any Vue 3 project

## Volcengine Ark plans

Agent Plan and Coding Plan share the `ark.<region>.volces.com` host but **not** the path — a wrong path returns 404:

| Plan | Base URL | Model list |
|------|----------|-----------|
| Agent Plan (personal / team) | `https://ark.cn-beijing.volces.com/api/plan/v3` | built-in, plan-verified |
| Coding Plan (personal / team) | `https://ark.cn-beijing.volces.com/api/coding/v3` | built-in, plan-verified |
| Ark pay-as-you-go (not a preset) | `https://ark.cn-beijing.volces.com/api/v3` | live `/models` + your endpoints |

Both plan endpoints are OpenAI-compatible (`POST /chat/completions`, `Authorization: Bearer`) and only accept **models inside your subscription** — not self-created endpoint IDs. Their `/models` route returns the full Ark catalogue rather than the plan's model list, so this package ships a curated list instead of fetching it. A model outside the plan comes back as `404 UnsupportedModel`, which the form reports as "not in this plan" rather than "model not found".

## Tech Stack

| Layer | Technology | Port |
|-------|-----------|------|
| Frontend | Vue 3 + Vite 7 | 7432 |
| Backend | Express 5 | 9271 |

## Quick Start

```bash
# Install all dependencies
npm install
npm install --prefix client
npm install --prefix server

# Start dev servers (both at once)
npm run dev
```

- Frontend: http://localhost:7432
- Backend API: http://localhost:9271/api/ai-model

## Usage as a Library

### Install

```bash
npm install ai-model-form
```

### Frontend (Vue 3)

```vue
<script setup>
import { AddModelForm, SavedModelList } from 'ai-model-form/client'
import 'ai-model-form/dist/ai-model-form.css'

function onSave(model) {
  console.log('Saved:', model)
}
</script>

<template>
  <!-- Standalone form -->
  <AddModelForm api-base="/api/ai-model" @save="onSave" @cancel="() => {}" />

  <!-- Saved model list with built-in add / edit / delete / connectivity test / default -->
  <SavedModelList api-base="/api/ai-model" theme="dark" />
</template>
```

### Backend (Express)

```js
import { createAiModelMiddleware } from 'ai-model-form/server'

app.use('/api', createAiModelMiddleware())
```

## API Reference

### `<AddModelForm>` Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `api-base` | `string` | `/api/ai-model` | Base path for backend API |
| `initial` | `object` | `null` | Pre-fill values for editing. When `initial.id` is present, saving updates that model (`PUT`) and a blank API Key / AK / SK keeps the stored value. For Volcengine Ark plan endpoints, optional `accessKeyId` / `secretAccessKey` fields are shown for quota queries |
| `theme` | `'dark' \| 'light'` | `'dark'` | Theme |
| `locale` | `'zh-CN' \| 'en-US'` | `'zh-CN'` | UI language |

### `<AddModelForm>` Events

| Event | Payload | Description |
|-------|---------|-------------|
| `save` | `{ endpoint, modelName, displayName, apiKey, id, isDefault? }` | Model saved successfully. `isDefault: true` when saved via "Save & Use" |
| `cancel` | — | Cancel button clicked |
| `test-success` | `{ ok, message, status }` | API test passed |
| `test-fail` | `{ ok, message }` | API test failed |

### `<SavedModelList>` Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `api-base` | `string` | `/api/ai-model` | Base path for backend API |
| `theme` | `'dark' \| 'light'` | `'dark'` | Theme |
| `locale` | `'zh-CN' \| 'en-US'` | `'zh-CN'` | UI language |
| `auto-test` | `boolean` | `true` | Automatically test connectivity after loading / saving |
| `check-interval` | `number` | `60000` | Polling interval (ms) for the "Auto-select available model" switch; `0` disables polling |

### `<SavedModelList>` Events

| Event | Payload | Description |
|-------|---------|-------------|
| `save` | `{ endpoint, modelName, displayName, apiKey, id, isEdit }` | Model created or updated |
| `delete` | `{ id }` | Model deleted |
| `copy` | `{ fromId, id, model }` | Model config duplicated as a new saved model |
| `import` | `{ imported, skipped }` | Configs imported from a JSON file |
| `export` | `{ count }` | Configs exported to a downloaded JSON file |
| `set-default` | `{ id, model, auto? }` | Default model changed. `auto: true` when switched by the auto-select switch |
| `auto-switch` | `{ from, to }` | Auto-select switch moved the default from an unreachable model to an available one |
| `reorder` | `{ ids }` | Priority order saved after dragging cards; `ids` is the full ordered id list |
| `test-success` | `{ id, ok, message, status }` | Saved model connectivity test passed |
| `test-fail` | `{ id, ok, message }` | Saved model connectivity test failed |

The header has an "Auto-select available model" switch (persisted in `localStorage` per `apiBase`; **enabled by default**, only an explicit `'0'` turns it off). When enabled, it periodically tests the default model and, if it is unreachable while another saved model is reachable, automatically moves the default to that available model.

Cards are grouped by connectivity status into collapsible **available** and **unavailable** sections (the unavailable group starts collapsed). Dragging a card within its group (via the grip handle) calls `POST /ai-model/models/reorder` with the full ordered id list; the persisted order is also the fallback priority: when auto-switch picks a reachable model it takes the first available card in that order.

### Quota / balance display

After a saved model passes its connectivity test, `<SavedModelList>` also calls `GET /ai-model/models/:id/quota` and shows a quota line on the card when the provider is supported:

| Provider | Endpoint used | Display |
|----------|---------------|---------|
| DeepSeek | `GET https://api.deepseek.com/user/balance` | remaining balance |
| OpenRouter | `GET https://openrouter.ai/api/v1/credits` | remaining credits (purchased − used) |
| Moonshot / Kimi | `GET https://api.moonshot.cn/v1/users/me/balance` | remaining balance |
| Zhipu GLM | `GET https://open.bigmodel.cn/api/monitor/usage/quota/limit` | 5h / weekly remaining % |
| MiniMax Coding / Token Plan (M Plan) | `GET https://api.minimaxi.com/v1/api/openplatform/coding_plan/remains` | 5h / weekly remaining % (exhausted weekly window shows 0%) |
| Kimi Coding | `GET https://api.kimi.com/coding/v1/usages` | 5h / weekly remaining % |
| OpenCode Go | `GET https://opencode.ai/zen/go/v1/usage` | 5h / weekly / monthly remaining % |
| Volcengine Ark Agent / Coding Plan | `open.volcengineapi.com` OpenAPI (`GetAFPUsage` / `GetCodingPlanUsage`, signed with AK/SK) | 5h / weekly / monthly remaining % |

Volcengine Ark plan usage requires an account-level **AccessKey ID / Secret Access Key** pair (the inference API key cannot query usage). Fill them in the optional fields shown when the endpoint is an Ark plan; without them the card shows a "AK/SK required" hint. Other providers (OpenAI, Anthropic, Gemini, Ollama, …) expose no public remaining-balance API and show no quota line.

The component also exposes `refresh()` and `testAll()` via template ref.

### Backend Middleware Routes

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/ai-model/providers` | List built-in provider presets |
| `GET` | `/ai-model/models?endpoint=` | Fetch model list from an endpoint |
| `POST` | `/ai-model/test` | Test an API connection (pass `id` to reuse the saved model's key) |
| `POST` | `/ai-model/models` | Save a model config (first saved model becomes default) |
| `PUT` | `/ai-model/models/:id` | Update a saved model config (blank `apiKey` keeps the stored key) |
| `POST` | `/ai-model/models/:id/default` | Set a saved model as the default |
| `POST` | `/ai-model/models/:id/copy` | Duplicate a saved model config (copies the stored key, new entry is not default) |
| `POST` | `/ai-model/models/:id/test` | Test connectivity of a saved model using its stored key |
| `GET` | `/ai-model/models/:id/quota` | Query remaining balance / quota using the stored credentials (`{ ok, supported, kind, balance?, windows?, plan? }`; unsupported providers return `supported: false`) |
| `GET` | `/ai-model/models/saved` | List saved model configs (API keys are masked, never returned in plain text) |
| `GET` | `/ai-model/models/export` | Export all configs as JSON — **includes plaintext API keys** (for backup / migration) |
| `POST` | `/ai-model/models/import` | Import configs (`{ models: [...] }` or an array), deduplicated by endpoint + model + apiKey; an item marked `isDefault` becomes the default |
| `POST` | `/ai-model/models/reorder` | Save priority order (`{ ids: [...] }` — full ordered id list); `GET /ai-model/models/saved` returns models in this order |
| `DELETE` | `/ai-model/models/:id` | Delete a saved model config (promotes the first remaining model if the default was deleted) |

> Saved models are kept in memory by default — swap the `savedModels` Map for a database in production.

## License

MIT © [xuze](https://github.com/xz333221)
