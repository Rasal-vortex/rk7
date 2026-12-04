import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Bot, ChevronDown, LoaderCircle, MessageCircle, Mic, MicOff, Send, Trash2, X } from "lucide-react";
import { ChatbotEngine } from "./engine";

const voiceActive = (state) => ["connecting", "listening", "processing", "speaking"].includes(state);
const stateCopy = {
  connecting: "Connecting to voice…",
  listening: "Listening · speak naturally",
  processing: "Getting ready…",
  speaking: "RK7 Assistant is speaking",
};

export default function Chatbot() {
  const engine = useMemo(() => new ChatbotEngine(), []);
  const [snapshot, setSnapshot] = useState(() => engine.getSnapshot());
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => engine.subscribe(() => setSnapshot(engine.getSnapshot())), [engine]);
  useEffect(() => () => engine.destroy(), [engine]);
  useEffect(() => { if (open) bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [open, snapshot.messages.length, snapshot.textPending]);
  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);

  const submit = async (event) => {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || !snapshot.canSendText) return;
    setDraft("");
    await engine.sendText(text);
    inputRef.current?.focus();
  };
  const closePanel = () => { engine.close(); setOpen(false); setConfirmClear(false); };

  return <div className="rk7-chatbot-root">
    {open && <section className="rk7-chat-panel" aria-label="RK7 Assistant">
      <header className="rk7-chat-header">
        <div className="rk7-chat-brand-mark"><Bot size={19} strokeWidth={1.8} /></div>
        <div className="rk7-chat-heading"><span className="eyebrow">HERE TO HELP</span><h2>RK7 Assistant</h2><span className="rk7-chat-online"><i /> About RK7 and our services</span></div>
        <div className="rk7-chat-head-actions">
          <button type="button" aria-label="Clear conversation" title="Clear conversation" onClick={() => setConfirmClear(true)}><Trash2 size={17} /></button>
          <button type="button" aria-label="Close assistant" title="Close assistant" onClick={closePanel}><X size={19} /></button>
        </div>
      </header>

      {confirmClear && <div className="rk7-chat-confirm" role="alertdialog" aria-label="Clear conversation">
        <p>Clear this conversation from this device?</p>
        <button type="button" onClick={() => { engine.clearHistory(); setConfirmClear(false); }}>Clear conversation</button>
        <button type="button" onClick={() => setConfirmClear(false)}>Keep it</button>
      </div>}

      <div className="rk7-chat-messages" aria-live="polite" aria-relevant="additions text">
        <div className="rk7-chat-welcome">
          <span className="eyebrow">WELCOME TO RK7</span>
          <p>Hi, I’m the RK7 Assistant. Ask me about construction, event management, tool rentals, or getting in touch with our team.</p>
        </div>
        {snapshot.messages.map((item) => <article className={`rk7-chat-message is-${item.role}`} key={item.id}>
          {item.role === "model" && <span className="rk7-chat-avatar"><Bot size={14} /></span>}
          <div className="rk7-chat-bubble">
            <p>{item.content}</p>
            {item.type === "voice" && <small>Voice conversation</small>}
          </div>
        </article>)}
        {snapshot.textPending && <div className="rk7-chat-message is-model"><span className="rk7-chat-avatar"><Bot size={14} /></span><div className="rk7-chat-bubble rk7-chat-loading"><LoaderCircle size={15} className="rk7-spin" /> Thinking…</div></div>}
        {snapshot.textError && <p className="rk7-chat-error" role="status">{snapshot.textError}</p>}
        {snapshot.voiceError && <p className="rk7-chat-error" role="status">{snapshot.voiceError}</p>}
        {voiceActive(snapshot.voiceState) && <div className="rk7-chat-voice-status" role="status"><span className="rk7-chat-pulse" />{stateCopy[snapshot.voiceState]}</div>}
        <div ref={bottomRef} />
      </div>

      <div className="rk7-chat-compose-wrap">
        {voiceActive(snapshot.voiceState) ? <div className="rk7-chat-voice-controls">
          <span><span className="rk7-chat-pulse" />{stateCopy[snapshot.voiceState]}</span>
          <button type="button" onClick={() => engine.stopVoice()}><MicOff size={16} /> End voice</button>
        </div> : <form className="rk7-chat-compose" onSubmit={submit}>
          <label className="rk7-chat-input-label" htmlFor="rk7-chat-input">Message RK7 Assistant</label>
          <textarea id="rk7-chat-input" ref={inputRef} value={draft} maxLength={4000} rows={1} placeholder="Ask us anything…" disabled={!snapshot.canSendText}
            onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); submit(event); } }} />
          <button className="rk7-chat-send" type="submit" aria-label="Send message" disabled={!draft.trim() || !snapshot.canSendText}><Send size={17} /></button>
        </form>}
        <div className="rk7-chat-actions">
          {!voiceActive(snapshot.voiceState) ? <button className="rk7-chat-mic" type="button" onClick={() => engine.startVoice()} disabled={!snapshot.canStartVoice} aria-label="Start voice conversation"><Mic size={15} /><span>Talk</span></button> : null}
        </div>
      </div>
    </section>}
    <button className={`rk7-chat-launcher${open ? " is-open" : ""}`} type="button" onClick={() => { if (open) closePanel(); else setOpen(true); }} aria-label={open ? "Close RK7 Assistant" : "Chat with RK7 Assistant"} aria-expanded={open}>
      {open ? <ChevronDown size={22} /> : <><MessageCircle size={19} /><span>Ask RK7</span></>}
      {!open && <span className="rk7-chat-launcher-dot" />}
    </button>
  </div>;
}
