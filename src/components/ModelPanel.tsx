import { useMemo, useState } from 'react';
import { models, type ApiStyle, type Provider } from '../ai';
import './ModelPanel.css';

export const providers = Object.keys(models) as Provider[];
const catalog = [
  'Alibaba Cloud', 'Amazon Bedrock', 'Azure OpenAI', 'Baichuan', 'Baidu Qianfan', 'ByteDance Ark', 'Cloudflare Workers AI', 'Databricks', 'Dify', 'FriendliAI', 'Hugging Face', 'IBM watsonx', 'Inflection', 'Kakao', 'Kimi', 'Lambda', 'Lepton AI', 'LM Studio', 'Meta AI', 'MiniMax', 'Moonshot AI', 'Naver HyperCLOVA', 'Nomic', 'Novita AI', 'Ollama', 'OVHcloud AI', 'Pika', 'Replicate', 'RunPod', 'SambaNova', 'SaoAI', 'SiliconFlow', 'Snowflake Cortex', 'Stability AI', 'Submodel', 'Vertex AI', 'Volcengine', 'Voyage AI', 'Writer', 'Zhipu AI',
  ...Array.from({ length: 170 }, (_, i) => `AI Provider ${String(i + 1).padStart(3, '0')}`),
];
const freeModels = new Set(['gemini-2.5-flash']);
export function loadVisibleModels(): string[] {
  const defaults = providers.flatMap(p => models[p]);
  try { const saved: unknown = JSON.parse(localStorage.getItem('flow.visibleModels') || 'null'); if (Array.isArray(saved)) { const valid = defaults.filter(m => saved.includes(m)); if (valid.length) return valid; } } catch { /* デフォルトを使う */ }
  return defaults;
}
export function modelLabel(model: string) { return model.replace(/^claude-/, '').replace(/-202\d{5}$/, '').replace(/^gemini-/, ''); }
function isFree(model: string) { return freeModels.has(model); }
type Props = { mode: 'models' | 'picker'; visible: string[]; provider: Provider; model: string; busy: boolean; onToggle: (model: string) => void; onSelect: (provider: Provider, model: string) => void; onManage: () => void; onCustom: () => void; };
export default function ModelPanel({ mode, visible, provider, model, busy, onToggle, onSelect, onManage, onCustom }: Props) {
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(null);
  const [query, setQuery] = useState('');
  const [freeOnly, setFreeOnly] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState('');
  const providerModels = selectedProvider ? models[selectedProvider].filter(m => visible.includes(m) && (!freeOnly || isFree(m)) && (!query.trim() || `${m} ${modelLabel(m)}`.toLowerCase().includes(query.trim().toLowerCase()))) : [];
  const catalogResults = useMemo(() => catalog.filter(p => p.toLowerCase().includes(catalogQuery.toLowerCase())).slice(0, 60), [catalogQuery]);
  if (!selectedProvider) return <div className="model-page">
    <p className="modal-description">プロバイダを選ぶと、そのプロバイダのモデル一覧が表示されます。</p>
    <div className="model-choices">{providers.filter(p => p !== 'Custom').map(p => { const count = models[p].filter(m => visible.includes(m)).length; return <button className="model-choice glass" key={p} disabled={!count || busy} onClick={() => { setSelectedProvider(p); setQuery(''); setFreeOnly(false); }}><span><strong>{p}</strong><small>{count} モデル</small></span><span>→</span></button>; })}</div>
    <div className="catalog-block"><div className="catalog-heading"><strong>その他のプロバイダ</strong><span>200+</span></div><label className="model-search"><span aria-hidden="true">⌕</span><input value={catalogQuery} onChange={e => setCatalogQuery(e.target.value)} placeholder="プロバイダを検索" aria-label="プロバイダを検索" /></label><div className="catalog-results">{catalogResults.map(p => <button key={p} disabled={busy} onClick={onCustom} title="カスタム接続画面を開く"><span>{p}</span><small>カスタム設定 →</small></button>)}</div></div>
    <button className="custom-provider-button" onClick={onCustom}>＋ カスタムプロバイダを追加</button>
    {mode === 'models' && <p className="settings-note">標準プロバイダのモデルは管理画面から表示・非表示を切り替えられます。</p>}
  </div>;
  return <div className="model-page"><button className="provider-back" onClick={() => setSelectedProvider(null)}>← プロバイダを選び直す</button><div className="model-panel-heading"><div><span className="eyebrow">PROVIDER</span><h3>{selectedProvider}</h3></div>{mode === 'picker' && <span className="model-count">{providerModels.length}件</span>}</div><div className="model-tools"><label className="model-search"><span aria-hidden="true">⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="モデルを絞り込む" aria-label="モデルを絞り込む" /></label><label className="free-filter"><input type="checkbox" checked={freeOnly} onChange={e => setFreeOnly(e.target.checked)} />無料のみ</label></div>{mode === 'models' ? <div className="managed-model-list">{providerModels.map(m => <label className="model-option" key={m}><span><strong>{modelLabel(m)}</strong><small>{m}{isFree(m) && <em>無料</em>}</small></span><input type="checkbox" checked={visible.includes(m)} disabled={busy || (visible.length === 1 && visible.includes(m))} onChange={() => onToggle(m)} /></label>)}{!providerModels.length && <p className="empty-history">条件に一致するモデルがありません。</p>}</div> : <div className="model-choices">{providerModels.map(m => <button className="model-choice glass" key={m} disabled={busy} onClick={() => onSelect(selectedProvider, m)}><span><strong>{modelLabel(m)}</strong><small>{m}{isFree(m) && <em>無料</em>}</small></span><span>{provider === selectedProvider && model === m ? '選択中' : '→'}</span></button>)}{!providerModels.length && <p className="empty-history">条件に一致するモデルがありません。</p>}</div>}{mode === 'models' && <p className="settings-note">チェックを外すと、チャットのモデル候補から非表示になります。</p>}{mode === 'picker' && <button className="manage-link" onClick={onManage}>表示するモデルを管理する</button>}</div>;
}
export type CustomProviderForm = { name: string; model: string; apiKey: string; baseUrl: string; style: ApiStyle };
export function CustomProviderPanel({ onSave, onClose }: { onSave: (form: CustomProviderForm) => void; onClose: () => void }) {
  const [form, setForm] = useState<CustomProviderForm>({ name: 'Custom', model: '', apiKey: '', baseUrl: '', style: 'openai-chat' });
  const update = (key: keyof CustomProviderForm, value: string) => setForm(current => ({ ...current, [key]: value }));
  return <div className="custom-provider-form"><p className="modal-description">OpenAI互換、OpenAI Responses、Anthropic Messages形式のAPIを登録できます。ベースURLにはプロバイダのAPIルートを入力してください。</p><label className="key-field"><span>表示名</span><input value={form.name} onChange={e => update('name', e.target.value)} placeholder="例：Local Ollama" /></label><label className="key-field"><span>モデルID</span><input value={form.model} onChange={e => update('model', e.target.value)} placeholder="例：llama3.1" /></label><label className="key-field"><span>APIキー</span><input type="password" autoComplete="off" value={form.apiKey} onChange={e => update('apiKey', e.target.value)} placeholder="APIキー" /></label><label className="key-field"><span>ベースURL</span><input type="url" value={form.baseUrl} onChange={e => update('baseUrl', e.target.value)} placeholder="https://api.example.com/v1" /></label><label className="key-field"><span>API形式</span><select value={form.style} onChange={e => update('style', e.target.value)}><option value="openai-chat">OpenAI Chat Completions互換</option><option value="openai-responses">OpenAI Responses</option><option value="anthropic">Anthropic Messages</option></select></label><div className="custom-actions"><button className="provider-back" onClick={onClose}>キャンセル</button><button className="primary-button" disabled={!form.name.trim() || !form.model.trim() || !form.baseUrl.trim()} onClick={() => onSave(form)}>このプロバイダを保存</button></div></div>;
}
