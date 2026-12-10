export type Provider = string;
export type Message = { role: 'user' | 'assistant'; content: string };
export type ApiStyle = 'openai-chat' | 'openai-responses' | 'anthropic' | 'gemini';
export type ProviderConfig = { baseUrl: string; style: ApiStyle };
export const featuredProviders: Provider[] = ['OpenAI', 'Anthropic', 'Gemini', 'DeepSeek', 'Mistral', 'Groq', 'xAI', 'OpenRouter'];
export const providerMeta: Record<string, { icon: string; color: string; baseUrl: string; style: ApiStyle }> = {
  OpenAI: { icon: '◎', color: '#111827', baseUrl: 'https://api.openai.com/v1', style: 'openai-chat' },
  Anthropic: { icon: 'A', color: '#b86b45', baseUrl: 'https://api.anthropic.com/v1', style: 'anthropic' },
  Gemini: { icon: '✦', color: '#4285f4', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', style: 'gemini' },
  DeepSeek: { icon: '◈', color: '#2563eb', baseUrl: 'https://api.deepseek.com/v1', style: 'openai-chat' },
  Mistral: { icon: 'M', color: '#ef7d32', baseUrl: 'https://api.mistral.ai/v1', style: 'openai-chat' },
  Groq: { icon: 'G', color: '#111827', baseUrl: 'https://api.groq.com/openai/v1', style: 'openai-chat' },
  xAI: { icon: '𝕏', color: '#111827', baseUrl: 'https://api.x.ai/v1', style: 'openai-chat' },
  OpenRouter: { icon: '◇', color: '#7c3aed', baseUrl: 'https://openrouter.ai/api/v1', style: 'openai-chat' },
};

export const models: Record<Provider, string[]> = {
  OpenAI: ['gpt-4.1-mini', 'gpt-4.1', 'gpt-4o'],
  Gemini: ['gemini-2.5-flash', 'gemini-2.5-pro'],
  Anthropic: ['claude-sonnet-4-20250514', 'claude-haiku-4-5-20251001'],
  DeepSeek: ['deepseek-chat', 'deepseek-reasoner'],
  Mistral: ['mistral-small-latest', 'mistral-large-latest'],
  Groq: ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b'],
  xAI: ['grok-3-mini', 'grok-3'],
  Cohere: ['command-r-plus'],
  Perplexity: ['sonar', 'sonar-pro'],
  Together: ['meta-llama/Llama-3.3-70B-Instruct-Turbo'],
  Fireworks: ['accounts/fireworks/models/llama-v3p1-70b-instruct'],
  OpenRouter: ['openai/gpt-4o-mini', 'deepseek/deepseek-chat', 'anthropic/claude-3.5-sonnet'],
  Qwen: ['qwen-max', 'qwen-plus'],
  Cerebras: ['llama-3.3-70b'],
  'NVIDIA NIM': ['meta/llama-3.1-70b-instruct'],
  Custom: ['custom-model'],
};
export const providerConfigs: Record<Provider, ProviderConfig> = {
  OpenAI: { baseUrl: 'https://api.openai.com/v1', style: 'openai-chat' },
  Gemini: { baseUrl: 'https://generativelanguage.googleapis.com/v1beta', style: 'gemini' as ApiStyle },
  Anthropic: { baseUrl: 'https://api.anthropic.com/v1', style: 'anthropic' },
  DeepSeek: { baseUrl: 'https://api.deepseek.com/v1', style: 'openai-chat' },
  Mistral: { baseUrl: 'https://api.mistral.ai/v1', style: 'openai-chat' },
  Groq: { baseUrl: 'https://api.groq.com/openai/v1', style: 'openai-chat' },
  xAI: { baseUrl: 'https://api.x.ai/v1', style: 'openai-chat' },
  Cohere: { baseUrl: 'https://api.cohere.com/compatibility/v1', style: 'openai-chat' },
  Perplexity: { baseUrl: 'https://api.perplexity.ai', style: 'openai-chat' },
  Together: { baseUrl: 'https://api.together.xyz/v1', style: 'openai-chat' },
  Fireworks: { baseUrl: 'https://api.fireworks.ai/inference/v1', style: 'openai-chat' },
  OpenRouter: { baseUrl: 'https://openrouter.ai/api/v1', style: 'openai-chat' },
  Qwen: { baseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1', style: 'openai-chat' },
  Cerebras: { baseUrl: 'https://api.cerebras.ai/v1', style: 'openai-chat' },
  'NVIDIA NIM': { baseUrl: 'https://integrate.api.nvidia.com/v1', style: 'openai-chat' },
  Custom: { baseUrl: '', style: 'openai-chat' },
};

const customConfigKey = 'flow.customProvider';
export function loadCustomProvider(): { name: string; model: string; apiKey?: string; baseUrl: string; style: ApiStyle } | null {
  try { return JSON.parse(localStorage.getItem(customConfigKey) || 'null'); } catch { return null; }
}
export function saveCustomProvider(config: { name: string; model: string; apiKey: string; baseUrl: string; style: ApiStyle }) {
  localStorage.setItem(customConfigKey, JSON.stringify({ name: config.name, model: config.model, baseUrl: config.baseUrl, style: config.style }));
  models.Custom = [config.model || 'custom-model'];
  providerConfigs.Custom = { baseUrl: config.baseUrl.replace(/\/$/, ''), style: config.style };
}
export function hydrateCustomProvider() {
  const config = loadCustomProvider();
  if (config) { models.Custom = [config.model || 'custom-model']; providerConfigs.Custom = { baseUrl: config.baseUrl.replace(/\/$/, ''), style: config.style }; }
}
hydrateCustomProvider();

export async function fetchLatestModels(provider: Provider, key: string, baseUrl?: string): Promise<string[]> {
  const config = providerConfigs[provider] || providerConfigs.Custom;
  const base = (baseUrl || config.baseUrl).replace(/\/$/, '');
  const response = await fetch(`${base}/models`, { headers: { Authorization: `Bearer ${key}` } });
  if (!response.ok) throw new Error(`モデル一覧を取得できませんでした（${response.status}）。`);
  const data = await response.json();
  return (data.data || data.models || []).map((item: { id?: string; name?: string }) => item.id || item.name).filter(Boolean);
}

export async function askAI(provider: Provider, model: string, key: string, messages: Message[], signal: AbortSignal): Promise<string> {
  const config = providerConfigs[provider] || providerConfigs.Custom;
  const isGemini = provider === 'Gemini' || config.style === ('gemini' as ApiStyle);
  const isAnthropic = config.style === 'anthropic';
  const base = config.baseUrl.replace(/\/$/, '');
  let url = isGemini ? `${base}/models/${encodeURIComponent(model)}:generateContent` : isAnthropic ? `${base}/messages` : `${base}/${config.style === 'openai-responses' ? 'responses' : 'chat/completions'}`;
  let headers: Record<string, string> = { 'Content-Type': 'application/json' };
  let body: object;
  if (isGemini) {
    headers['x-goog-api-key'] = key;
    body = { contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })) };
  } else if (isAnthropic) {
    headers = { ...headers, 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' };
    body = { model, messages, max_tokens: 4096 };
  } else if (config.style === 'openai-responses') {
    headers.Authorization = `Bearer ${key}`;
    body = { model, input: messages.map(m => ({ role: m.role, content: [{ type: 'input_text', text: m.content }] })) };
  } else {
    headers.Authorization = `Bearer ${key}`;
    body = { model, messages };
  }
  let response: Response;
  try { response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal }); }
  catch (error) { if (signal.aborted) throw error; throw new Error('接続できませんでした。ベースURL、CORS、ネットワーク設定をご確認ください。'); }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error('APIキーまたはモデルの利用権限をご確認ください。');
    if (response.status === 429) throw new Error('利用上限に達しました。残高やレート制限をご確認ください。');
    throw new Error(`応答を取得できませんでした（${response.status}）。ベースURLとモデル名を確認してください。`);
  }
  const data = await response.json();
  const text = isGemini ? data.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('') : isAnthropic ? data.content?.filter((p: { type: string }) => p.type === 'text').map((p: { text: string }) => p.text).join('') : config.style === 'openai-responses' ? data.output?.flatMap((o: { content?: { text?: string }[] }) => o.content || []).map((p: { text?: string }) => p.text || '').join('') || data.output_text : data.choices?.[0]?.message?.content;
  if (!text) throw new Error('テキストの応答がありませんでした。内容を変えてお試しください。');
  return text;
}
