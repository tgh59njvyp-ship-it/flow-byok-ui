import { useEffect, useRef, useState } from 'react';
import { askAI, fetchLatestModels, featuredProviders, models, providerMeta, providerConfigs, saveCustomProvider, type Message, type Provider } from './ai';
import './layout.css';
import ModelPanel, { CustomProviderPanel, loadVisibleModels, modelLabel, providers, type CustomProviderForm } from './components/ModelPanel';

type Chat = { id: string; title: string; messages: Message[]; updated: number };
type IconName = 'plus' | 'history' | 'settings' | 'arrow' | 'close' | 'spark' | 'key' | 'trash' | 'stop';
function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, string> = {
    plus: 'M12 5v14M5 12h14', history: 'M3 11a9 9 0 1 1 2.6 7M3 4v7h7M12 7v5l3 2',
    settings: 'M4 7h16M4 17h16M8 4v6M16 14v6', arrow: 'M12 19V5M6 11l6-6 6 6',
    close: 'm6 6 12 12M6 18 18 6', spark: 'm12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z',
    key: 'M14 5a5 5 0 1 1 0 10l-2-2-7 7H2v-3l7-7a5 5 0 0 1 5-5Z',
    trash: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7', stop: 'M7 7h10v10H7Z',
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
function loadChats(): Chat[] {
  try {
    const value = JSON.parse(localStorage.getItem('flow.chats') || '[]');
    return Array.isArray(value) ? value.filter(c => typeof c.id === 'string' && typeof c.title === 'string' && Array.isArray(c.messages) && c.messages.every((m: Message) => ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')) : [];
  } catch { return []; }
}
export default function App() {
  const [chats, setChats] = useState<Chat[]>(loadChats);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [visibleModels, setVisibleModels] = useState(loadVisibleModels);
  const [provider, setProvider] = useState<Provider>(() => providers.find(p => models[p].includes(visibleModels[0]))!);
  const [model, setModel] = useState(visibleModels[0]);
  const [modelSaveError, setModelSaveError] = useState('');
  const [keys, setKeys] = useState<Record<Provider, string>>({ OpenAI: '', Gemini: '', Anthropic: '', Claude: '', DeepSeek: '', Mistral: '', Groq: '', 'xAI': '', OpenRouter: '' });
  const [keyProvider, setKeyProvider] = useState<Provider | null>(null);
  const [modelLoading, setModelLoading] = useState(false);
  const [modelListError, setModelListError] = useState('');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [storageError, setStorageError] = useState(false);
  const [panel, setPanel] = useState<'settings' | 'history' | 'models' | 'picker' | 'custom' | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const controller = useRef<AbortController | null>(null);
  const chat = chats.find(c => c.id === activeId);
  const messages = chat?.messages || [];
  useEffect(() => { try { localStorage.setItem('flow.chats', JSON.stringify(chats)); setStorageError(false); } catch { setStorageError(true); } }, [chats]);
  useEffect(() => {
    if (panel) { modal.current?.show(); modal.current?.querySelector<HTMLButtonElement>('button')?.focus(); }
    else modal.current?.close();
    const onEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setPanel(null); };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [panel]);
  useEffect(() => {
    const container = bottom.current?.parentElement;
    container?.scrollTo({ top: container.scrollHeight, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }, [messages.length, busy]);
  useEffect(() => () => controller.current?.abort(), []);
  function toggleModel(target: string) {
    if (busy) return;
    const next = visibleModels.includes(target) ? visibleModels.filter(m => m !== target) : [...visibleModels, target];
    if (!next.length) return;
    setVisibleModels(next);
    if (!next.includes(model)) {
      const nextProvider = providers.find(p => models[p].includes(next[0]))!;
      setProvider(nextProvider); setModel(next[0]);
    }
    try { localStorage.setItem('flow.visibleModels', JSON.stringify(next)); setModelSaveError(''); }
    catch { setModelSaveError('表示設定を端末に保存できませんでした。このページを開いている間のみ反映されます。'); }
  }
  function saveCustom(form: CustomProviderForm) {
    saveCustomProvider(form);
    setKeys(previous => ({ ...previous, Custom: form.apiKey }));
    setVisibleModels(previous => previous.includes(form.model) ? previous : [...previous, form.model]);
    setProvider('Custom');
    setModel(form.model);
    setModelSaveError('');
    setPanel(null);
  }
  async function getLatestModels() {
    if (!keyProvider || !keys[keyProvider]?.trim()) { setModelListError('先にプロバイダとAPIキーを入力してください。'); return; }
    setModelLoading(true); setModelListError('');
    try {
      const list = await fetchLatestModels(keyProvider, keys[keyProvider].trim(), providerMeta[keyProvider]?.baseUrl || providerConfigs[keyProvider]?.baseUrl);
      if (!list.length) throw new Error('利用可能なモデルが見つかりませんでした。');
      models[keyProvider] = list;
      const next = Array.from(new Set([...visibleModels, ...list]));
      setVisibleModels(next);
      try { localStorage.setItem('flow.visibleModels', JSON.stringify(next)); } catch { setModelSaveError('モデル一覧を端末に保存できませんでした。'); }
      setProvider(keyProvider); setModel(list[0]);
    } catch (err) { setModelListError(err instanceof Error ? err.message : 'モデル一覧の取得に失敗しました。'); }
    finally { setModelLoading(false); }
  }
  function newChat() { if (busy) return; setActiveId(null); setDraft(''); setError(''); setPanel(null); input.current?.focus(); }
  async function send() {
    if (!draft.trim() || busy) return;
    if (!keys[provider]?.trim()) { setKeyProvider(provider); setPanel('settings'); return; }
    const content = draft.trim();
    const id = activeId || crypto.randomUUID();
    const next: Message[] = [...messages, { role: 'user', content }];
    const entry: Chat = { id, title: chat?.title || content.slice(0, 36), messages: next, updated: Date.now() };
    setChats(prev => [entry, ...prev.filter(c => c.id !== id)]);
    setActiveId(id); setDraft(''); setError(''); setBusy(true);
    const abort = new AbortController(); controller.current = abort;
    try {
      const answer = await askAI(provider, model, keys[provider].trim(), next, abort.signal);
      setChats(prev => prev.map(c => c.id === id ? { ...c, messages: [...next, { role: 'assistant', content: answer }] } : c));
    } catch (err) {
      setError(abort.signal.aborted ? '生成を停止しました。入力内容を戻しました。' : err instanceof Error ? err.message : 'エラーが発生しました。');
      setDraft(content);
      setChats(prev => prev.map(c => c.id === id ? { ...c, messages: next.slice(0, -1) } : c));
    } finally { setBusy(false); controller.current = null; }
  }
  return <div className="app">
    <div className="atmosphere" aria-hidden="true"><div className="orb orb-one" /><div className="orb orb-two" /><div className="orb orb-three" /></div>
    <header className="header"><a href="#" className="brand" onClick={e => { e.preventDefault(); newChat(); }} aria-label="flow 新しいチャット">flow<span className="brand-dot" /></a><span className="header-caption">A little space for big ideas.</span><button className="connection glass" onClick={() => setPanel('settings')}><span className={keys[provider] ? 'status connected' : 'status'} />{keys[provider] ? '接続の準備完了' : 'APIキーを接続'}<Icon name="key" size={14} /></button></header>
    <main className={messages.length ? 'main conversation' : 'main'}>
      {!messages.length ? <section className="welcome"><div className="liquid-mark" aria-hidden="true"><svg viewBox="0 0 80 80" fill="none"><path d="M19 46c13 0 12-23 26-23 10 0 12 10 5 16-8 7-20 4-23 14-2 7 5 12 12 8 5-3 6-9 15-9" stroke="white" strokeWidth="5" strokeLinecap="round" /></svg></div><div className="eyebrow">YOUR MIND, IN FLOW</div><h1>思考を、自由に。</h1><p>あなたのAIと、あなたのペースで。<br />小さなひらめきから、はじめよう。</p><div className="suggestions">{['アイデアを広げる', '文章を整える', 'わかりやすく学ぶ'].map((s, i) => <button className="suggestion glass" key={s} onClick={() => { setDraft(['新しいアイデアを一緒に考えてください。テーマは、', '次の文章を自然で読みやすく整えてください。\n\n', '次のテーマについて、初心者にもわかりやすく教えてください。\n\n'][i]); input.current?.focus(); }}><Icon name="spark" size={15} />{s}<span className="suggestion-arrow">↗</span></button>)}</div></section> : <section className="messages" aria-label="会話">{messages.map((m, i) => <article className={`message ${m.role}`} key={i}>{m.role === 'assistant' && <span className="assistant-label"><span className="mini-mark">f</span>{provider}</span>}<div className="message-content">{m.content}</div></article>)}{busy && <div className="thinking" role="status"><span /><span /><span />考えています</div>}<div ref={bottom} /></section>}
      <div className="composer-area">
        {(error || storageError) && <p className="error" role="alert">{error || '端末に保存できませんでした。ストレージの空き容量をご確認ください。'}</p>}
        <form className="composer glass" onSubmit={e => { e.preventDefault(); void send(); }}>
          <textarea ref={input} value={draft} onChange={e => setDraft(e.target.value)} placeholder="なんでも、ここから。" aria-label="メッセージ" rows={2} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
          <div className="composer-bottom">
            <button type="button" className="model-trigger" disabled={busy} onClick={() => setPanel('picker')} aria-label={`モデル切り替え：${provider} ${model}`}><Icon name="spark" size={16} /><span className="chosen-model">{provider} · {modelLabel(model)}</span><span>⌄</span></button>
            {busy ? <button type="button" className="send" aria-label="生成を停止" onClick={() => controller.current?.abort()}><Icon name="stop" /></button> : <button type="submit" className="send" disabled={!draft.trim()} aria-label="送信"><Icon name="arrow" /></button>}
          </div>
        </form>
        <p className="privacy"><Icon name="key" size={12} />あなたのキー。あなたの会話。履歴はこの端末だけに。</p>
      </div>
    </main>
    <footer className="footer"><nav className="dock glass" aria-label="メインナビゲーション">
      <button className={!panel ? 'selected' : ''} onClick={newChat} disabled={busy} aria-label="新しいチャット"><Icon name="plus" /><span>チャット</span></button>
      <button className={panel === 'history' ? 'selected' : ''} onClick={() => setPanel('history')}><Icon name="history" /><span>履歴</span></button>
      <button className={panel === 'models' || panel === 'picker' ? 'selected' : ''} onClick={() => setPanel('models')}><Icon name="spark" /><span>モデル</span></button>
      <button className={panel === 'settings' ? 'selected' : ''} onClick={() => setPanel('settings')}><Icon name="settings" /><span>設定</span></button>
    </nav></footer>
    <dialog ref={modal} className="modal glass" aria-labelledby="panel-title" onCancel={() => setPanel(null)}>
      <div className="modal-inner">
        <div className="modal-heading"><div><span className="eyebrow">YOUR FLOW</span><h2 id="panel-title">{panel === 'settings' ? 'あなたのAIを、つなぐ。' : panel === 'models' ? '表示するモデル' : panel === 'picker' ? 'モデルを切り替える' : panel === 'custom' ? 'カスタムプロバイダ' : 'これまでの会話'}</h2></div><button className="icon-button" aria-label="チャットに戻る" onClick={() => setPanel(null)}><Icon name="close" /></button></div>
        {panel === 'models' || panel === 'picker' ? <>
          {modelSaveError && <p className="error" role="alert">{modelSaveError}</p>}
          <ModelPanel key={panel} mode={panel} visible={visibleModels} provider={provider} model={model} busy={busy} onToggle={toggleModel} onSelect={(p, m) => { if (busy) return; setProvider(p); setModel(m); setPanel(null); }} onManage={() => setPanel('models')} onCustom={() => setPanel('custom')} />
        </> : panel === 'custom' ? <CustomProviderPanel onSave={saveCustom} onClose={() => setPanel('models')} /> : panel === 'settings' ? <>
          <p className="modal-description">プロバイダを選ぶと、APIキーの入力欄が表示されます。キーはこのページを開いている間だけ保持します。</p>
          <div className="provider-pills" aria-label="プロバイダを選択">{featuredProviders.map(p => <button key={p} className={keyProvider === p ? 'active' : ''} onClick={() => { setKeyProvider(p); setModelListError(''); }}><span className="provider-logo" style={{ backgroundColor: providerMeta[p].color }}>{providerMeta[p].icon}</span>{p}</button>)}</div>
          {keyProvider && <div className="provider-key-panel"><h3><span className="provider-logo large" style={{ backgroundColor: providerMeta[keyProvider].color }}>{providerMeta[keyProvider].icon}</span>{keyProvider} APIキー</h3><label className="key-field"><span>APIキー<a href={keyProvider === 'OpenAI' ? 'https://platform.openai.com/api-keys' : keyProvider === 'Anthropic' ? 'https://console.anthropic.com/settings/keys' : keyProvider === 'Gemini' ? 'https://aistudio.google.com/apikey' : '#'} target="_blank" rel="noreferrer">キーを取得 ↗</a></span><input type="password" autoComplete="off" spellCheck={false} placeholder={`${keyProvider} APIキー`} value={keys[keyProvider] || ''} onChange={e => setKeys(prev => ({ ...prev, [keyProvider]: e.target.value }))} /></label><button type="button" className="primary-button" onClick={() => setKeyProvider(null)}>保存</button></div>}
          {modelListError && <p className="error" role="alert">{modelListError}</p>}
          <button type="button" className="custom-provider-button" disabled={modelLoading} onClick={() => void getLatestModels()}>{modelLoading ? 'モデルを取得中…' : '最新モデルを取得'}</button>
          <p className="settings-note">モデル一覧の取得には、プロバイダ選択とAPIキーが必要です。サービス側のCORS制限により取得できない場合があります。</p>
          <button className="custom-provider-button" onClick={() => setPanel('custom')}>＋ カスタムプロバイダを追加</button><button className="primary-button" onClick={() => setPanel(null)}>チャットに戻る<Icon name="arrow" size={18} /></button>
        </> : <div className="history-list">
          {!chats.length && <p className="empty-history">まだ会話はありません。<br />ひとつ目のひらめきから、はじめましょう。</p>}
          {chats.map(c => <div className="history-item" key={c.id}><button disabled={busy} onClick={() => { setActiveId(c.id); setDraft(''); setError(''); setPanel(null); }}><strong>{c.title}</strong><span>{new Date(c.updated).toLocaleDateString('ja-JP')} · {c.messages.length} メッセージ</span></button><button className="icon-button" disabled={busy} aria-label={`${c.title}を削除`} onClick={() => { if (window.confirm('この会話を削除しますか？')) { setChats(prev => prev.filter(x => x.id !== c.id)); if (activeId === c.id) setActiveId(null); } }}><Icon name="trash" size={17} /></button></div>)}
        </div>}
      </div>
    </dialog>
  </div>;
}
