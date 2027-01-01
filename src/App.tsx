import { FormEvent, useEffect, useRef, useState } from "react";
import { Activity, BrainCircuit, ChevronRight, CircleHelp, Cpu, Menu, MessageSquare, Plus, Send, ShieldCheck, Sparkles, Wifi } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";
type Health = { status: string; service: string };
type ChatMessage = { role: "user" | "assistant"; content: string };

export default function App() {
  const [health, setHealth] = useState<"checking" | "online" | "offline">("checking");
  const [configured, setConfigured] = useState(false);
  const [modelName, setModelName] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`${API_BASE}/api/health`).then((r) => { if (!r.ok) throw new Error("API unavailable"); return r.json() as Promise<Health>; }),
      fetch(`${API_BASE}/api/models/status`).then((r) => { if (!r.ok) throw new Error("Model status unavailable"); return r.json() as Promise<{ configured: boolean; model: string | null }>; }),
    ]).then(([api, model]) => {
      if (!active) return;
      setHealth(api.status === "ok" ? "online" : "offline");
      setConfigured(model.configured);
      setModelName(model.model);
    }).catch(() => active && setHealth("offline"));
    return () => { active = false; };
  }, []);

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); }, [messages]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user" as const, content: text }, { role: "assistant" as const, content: "" }];
    setMessages(next);
    setDraft("");
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`${API_BASE}/api/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({ messages: next.slice(0, -1).map(({ role, content }) => ({ role, content })) }),
      });
      if (!response.ok) {
        let detail = "Unable to start the model response.";
        try { const body = await response.json(); detail = body.detail?.message ?? detail; } catch { /* use fallback */ }
        throw new Error(detail);
      }
      if (!response.body) throw new Error("Streaming is not supported by this connection.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let answer = "";
      let finished = false;
      while (!finished) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";
        for (const raw of events) {
          const line = raw.split("\n").find((part) => part.startsWith("data:"));
          if (!line) continue;
          const payload = JSON.parse(line.slice(5).trim()) as { type: string; content?: string; message?: string };
          if (payload.type === "token" && payload.content) {
            answer += payload.content;
            setMessages((current) => current.map((item, index) => index === current.length - 1 ? { ...item, content: answer } : item));
          } else if (payload.type === "error") {
            throw new Error(payload.message ?? "The model stream failed.");
          } else if (payload.type === "done") {
            finished = true;
            break;
          }
        }
      }
      if (!answer) setNotice("The provider finished without returning text.");
    } catch (error) {
      setMessages((current) => current[current.length - 1]?.content ? current : current.slice(0, -1));
      setNotice(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand"><div className="brand-mark"><BrainCircuit size={22} /></div><div><strong>MAWA</strong><small>Intelligence workspace</small></div></div>
        <button className="nav-item active"><MessageSquare size={17} /> Assistant <span className="nav-dot" /></button>
        <div className="nav-label">WORKSPACE</div>
        <button className="nav-item" type="button"><Sparkles size={17} /> Agents</button>
        <button className="nav-item" type="button"><Activity size={17} /> Tasks</button>
        <button className="nav-item" type="button"><Cpu size={17} /> Models</button>
        <div className="sidebar-bottom"><ShieldCheck size={17} /><span>Permission-first autonomy</span></div>
      </aside>

      <section className="main">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu"><Menu size={20} /></button>
          <div className="crumb">Workspace <ChevronRight size={14} /> <strong>Assistant</strong></div>
          <div className="status"><span className={`status-dot ${health}`} /> API {health}</div>
        </header>

        <div className="content chat-content">
          <div className="eyebrow"><span className="eyebrow-line" /> YOUR UNIVERSAL AI WORKSPACE</div>
          <h1>Think beyond.<br /><span>Build with MAWA.</span></h1>
          <p className="intro">A growing workspace for intelligence, research, creativity and responsible automation.</p>

          <div className="chat-panel">
            <div className="chat-panel-head">
              <div><strong><Sparkles size={16} /> MAWA Assistant</strong><small>{configured ? `Connected · ${modelName ?? "Configured model"}` : "Model connection not configured"}</small></div>
              <button className="new-chat" type="button" onClick={() => { setMessages([]); setNotice(""); }} disabled={busy}><Plus size={15} /> New chat</button>
            </div>
            <div className="messages" ref={scrollRef}>
              {messages.length === 0 ? <div className="empty-chat"><div className="empty-icon"><BrainCircuit size={25} /></div><strong>What would you like to work on?</strong><p>Ask a question, explore an idea or plan a project. Responses appear as the connected model streams them.</p>{!configured && <span className="setup-note">Connect a supported model on the backend to enable live replies.</span>}</div> : messages.map((message, index) => <div className={`message-row ${message.role}`} key={index}><div className="message-avatar">{message.role === "assistant" ? <BrainCircuit size={16} /> : "You"}</div><div className="message-bubble">{message.content || (busy && index === messages.length - 1 ? <span className="typing">MAWA is thinking…</span> : "")}</div></div>)}
            </div>
            {notice && <div className="chat-notice" role="status">{notice}</div>}
            <form className="composer" onSubmit={sendMessage}>
              <textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Message MAWA…" rows={2} maxLength={12000} disabled={busy || !configured} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} />
              <div className="composer-footer"><span>{configured ? "Enter to send · Shift + Enter for a new line" : "Live chat will activate after a model is configured"}</span><button className="send-button" type="submit" disabled={!configured || busy || !draft.trim()} aria-label="Send message">{busy ? <span className="spinner" /> : <Send size={17} />}</button></div>
            </form>
          </div>

          <div className="bottom-note"><Wifi size={16} /><span>Mobile-first interface · Provider credentials stay on the backend.</span><CircleHelp size={16} /></div>
          <footer>MAWA · Multi-purpose AI With Attitude <span>Development build · v0.4.0</span></footer>
        </div>
      </section>
    </main>
  );
}
