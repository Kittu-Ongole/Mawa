import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { BrainCircuit, CheckCircle2, ChevronRight, CircleHelp, ClipboardList, Database, Menu, MessageSquare, Plus, Search, Send, ShieldCheck, Sparkles, Trash2, Wifi } from "lucide-react";
import { buildMemoryContext, localMemory, searchMemories, type LocalConversation, type LocalMemory, type LocalMessage } from "./core/localMemory";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";
type Health = { status: string; service: string };
type PlanStep = { id: string; title: string; description: string; status: string; approval_required: boolean };
type AgentPlan = { status: string; planner: string; execution_enabled: boolean; task: string; risk_level: "low" | "moderate" | "high"; approval_required: boolean; steps: PlanStep[]; limitations: string[] };
type AgentTool = { id: string; name: string; description: string; permission: string; risk_level: string; execution_enabled: boolean };
type IntelligenceStatus = { ready: boolean; mode: string; provider: string | null; model: string | null; capabilities: { id: string; name: string; status: string; detail: string }[]; safety: { automatic_actions_enabled: boolean; memory_auto_injection_enabled: boolean; provider_secrets_exposed_to_client: boolean } };

export default function App() {
  const [health, setHealth] = useState<"checking" | "online" | "offline">("checking");
  const [configured, setConfigured] = useState(false);
  const [modelName, setModelName] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [view, setView] = useState<"assistant" | "memory" | "agents">("assistant");
  const [agentTask, setAgentTask] = useState("");
  const [agentPlan, setAgentPlan] = useState<AgentPlan | null>(null);
  const [agentTools, setAgentTools] = useState<AgentTool[]>([]);
  const [intelligence, setIntelligence] = useState<IntelligenceStatus | null>(null);
  const [agentBusy, setAgentBusy] = useState(false);
  const [agentError, setAgentError] = useState("");
  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [conversations, setConversations] = useState<LocalConversation[]>([]);
  const [memories, setMemories] = useState<LocalMemory[]>([]);
  const [memorySearch, setMemorySearch] = useState("");
  const [selectedMemoryIds, setSelectedMemoryIds] = useState<string[]>([]);
  const [contextPreview, setContextPreview] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [memoryDraft, setMemoryDraft] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [storageReady, setStorageReady] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  async function refreshLocalData() {
    const [savedConversations, savedMemories] = await Promise.all([
      localMemory.listConversations(),
      localMemory.listMemories(),
    ]);
    setConversations(savedConversations);
    setMemories(savedMemories);
    setStorageReady(true);
  }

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
    refreshLocalData().catch((error: unknown) => {
      if (active) setNotice(error instanceof Error ? error.message : "Local browser storage is unavailable.");
    });
    return () => { active = false; };
  }, []);

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); }, [messages]);

  const filteredConversations = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return conversations;
    return conversations.filter((item) =>
      item.title.toLowerCase().includes(term) ||
      item.messages.some((message) => message.content.toLowerCase().includes(term)),
    );
  }, [conversations, search]);

  const filteredMemories = useMemo(() => searchMemories(memories, memorySearch), [memories, memorySearch]);

  function startNewChat() {
    if (busy) return;
    setActiveId(null);
    setMessages([]);
    setDraft("");
    setNotice("");
    setView("assistant");
    setMenuOpen(false);
  }

  function openConversation(conversation: LocalConversation) {
    if (busy) return;
    setActiveId(conversation.id);
    setMessages(conversation.messages);
    setView("assistant");
    setNotice("");
    setMenuOpen(false);
  }

  async function removeConversation(id: string) {
    try {
      await localMemory.deleteConversation(id);
      if (activeId === id) {
        setActiveId(null);
        setMessages([]);
      }
      await refreshLocalData();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not delete conversation.");
    }
  }

  async function openAgents() {
    setView("agents");
    setMenuOpen(false);
    setAgentError("");
    try {
      const [statusResponse, toolsResponse] = await Promise.all([
        fetch(`${API_BASE}/api/intelligence/status`),
        fetch(`${API_BASE}/api/tools`),
      ]);
      if (!statusResponse.ok || !toolsResponse.ok) throw new Error("Could not load Agent Studio data.");
      const status = await statusResponse.json() as IntelligenceStatus;
      const tools = await toolsResponse.json() as { tools: AgentTool[] };
      setIntelligence(status);
      setAgentTools(tools.tools);
    } catch (error) {
      setAgentError(error instanceof Error ? error.message : "Agent Studio is unavailable.");
    }
  }

  async function createAgentPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const task = agentTask.trim();
    if (task.length < 3 || agentBusy) return;
    setAgentBusy(true);
    setAgentError("");
    setAgentPlan(null);
    try {
      const response = await fetch(`${API_BASE}/api/agents/plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.detail?.message ?? "Could not create a task plan.");
      setAgentPlan(body as AgentPlan);
    } catch (error) {
      setAgentError(error instanceof Error ? error.message : "Planning failed.");
    } finally {
      setAgentBusy(false);
    }
  }

  async function saveMemory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = memoryDraft.trim();
    if (!value) return;
    try {
      await localMemory.addMemory(value);
      setMemoryDraft("");
      await refreshLocalData();
      setNotice("Saved on this device only.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save memory.");
    }
  }

  function toggleMemorySelection(id: string) {
    setSelectedMemoryIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
    setContextPreview("");
  }

  function previewSelectedMemoryContext() {
    const preview = buildMemoryContext(memories, selectedMemoryIds);
    setContextPreview(preview);
    setNotice(preview ? "Context preview created. It has not been sent to MAWA or any model." : "Select at least one saved note first.");
  }

  async function removeMemory(id: string) {
    try {
      await localMemory.deleteMemory(id);
      setSelectedMemoryIds((current) => current.filter((item) => item !== id));
      setContextPreview("");
      await refreshLocalData();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not delete memory.");
    }
  }

  async function clearLocalData() {
    if (!window.confirm("Delete all MAWA conversations and saved memories stored on this device? This cannot be undone.")) return;
    try {
      await localMemory.clearAll();
      setActiveId(null);
      setMessages([]);
      setSelectedMemoryIds([]);
      setContextPreview("");
      setNotice("All local conversations and memories were deleted.");
      await refreshLocalData();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not clear local data.");
    }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy || !configured) return;
    const userMessages: LocalMessage[] = [...messages, { role: "user", content: text }];
    const conversation = activeId
      ? conversations.find((item) => item.id === activeId) ?? localMemory.newConversation(userMessages)
      : localMemory.newConversation(userMessages);
    const conversationId = conversation.id;
    const title = conversation.messages.length ? conversation.title : text.slice(0, 56);
    setActiveId(conversationId);
    setMessages([...userMessages, { role: "assistant", content: "" }]);
    setDraft("");
    setBusy(true);
    setNotice("");
    try {
      await localMemory.saveConversation({ id: conversationId, title, messages: userMessages, updatedAt: Date.now() });
      await refreshLocalData();
      const response = await fetch(`${API_BASE}/api/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({ messages: userMessages }),
      });
      if (!response.ok) {
        let detail = "Unable to start the model response.";
        try { const body = await response.json(); detail = body.detail?.message ?? detail; } catch { /* keep fallback */ }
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
            setMessages([...userMessages, { role: "assistant", content: answer }]);
          } else if (payload.type === "error") {
            throw new Error(payload.message ?? "The model stream failed.");
          } else if (payload.type === "done") {
            finished = true;
            break;
          }
        }
      }
      const finalMessages = answer
        ? [...userMessages, { role: "assistant" as const, content: answer }]
        : userMessages;
      setMessages(finalMessages);
      await localMemory.saveConversation({ id: conversationId, title, messages: finalMessages, updatedAt: Date.now() });
      await refreshLocalData();
      if (!answer) setNotice("The provider finished without returning text.");
    } catch (error) {
      setMessages(userMessages);
      await localMemory.saveConversation({ id: conversationId, title, messages: userMessages, updatedAt: Date.now() }).catch(() => undefined);
      setNotice(error instanceof Error ? error.message : "Something went wrong.");
      await refreshLocalData().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand"><div className="brand-mark"><BrainCircuit size={22} /></div><div><strong>MAWA</strong><small>Intelligence workspace</small></div></div>
        <button className={`nav-item ${view === "assistant" ? "active" : ""}`} onClick={() => setView("assistant")}><MessageSquare size={17} /> Assistant</button>
        <button className={`nav-item ${view === "memory" ? "active" : ""}`} onClick={() => { setView("memory"); setMenuOpen(false); }}><Database size={17} /> Memory <span className="nav-count">{memories.length}</span></button>
        <button className={`nav-item ${view === "agents" ? "active" : ""}`} onClick={() => void openAgents()}><ClipboardList size={17} /> Agent Studio</button>
        <div className="nav-label">CONVERSATIONS</div>
        <label className="history-search"><Search size={14} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search history…" /></label>
        <div className="history-list">
          {filteredConversations.length === 0 ? <span className="history-empty">{search ? "No matches found" : "Your chats will appear here"}</span> : filteredConversations.slice(0, 30).map((conversation) => (
            <div className={`history-item ${activeId === conversation.id ? "selected" : ""}`} key={conversation.id}>
              <button onClick={() => openConversation(conversation)} title={conversation.title}>{conversation.title}</button>
              <button className="history-delete" onClick={() => void removeConversation(conversation.id)} aria-label="Delete conversation"><Trash2 size={13} /></button>
            </div>
          ))}
        </div>
        <div className="sidebar-bottom"><ShieldCheck size={17} /><span>Private local storage · {storageReady ? "Ready" : "Loading"}</span></div>
      </aside>

      <section className="main">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu"><Menu size={20} /></button>
          <div className="crumb">Workspace <ChevronRight size={14} /> <strong>{view === "memory" ? "Memory" : view === "agents" ? "Agent Studio" : "Assistant"}</strong></div>
          <div className="status"><span className={`status-dot ${health}`} /> API {health}</div>
        </header>

        <div className="content chat-content">
          <div className="eyebrow"><span className="eyebrow-line" /> YOUR UNIVERSAL AI WORKSPACE</div>
          <h1>Think beyond.<br /><span>Build with MAWA.</span></h1>
          <p className="intro">A growing workspace for intelligence, research, creativity and responsible automation.</p>

          {view === "assistant" ? (
            <div className="chat-panel">
              <div className="chat-panel-head">
                <div><strong><Sparkles size={16} /> MAWA Assistant</strong><small>{configured ? `Connected · ${modelName ?? "Configured model"}` : "Model connection not configured"} · {storageReady ? "History saved locally" : "Checking local storage"}</small></div>
                <button className="new-chat" type="button" onClick={startNewChat} disabled={busy}><Plus size={15} /> New chat</button>
              </div>
              <div className="messages" ref={scrollRef}>
                {messages.length === 0 ? <div className="empty-chat"><div className="empty-icon"><BrainCircuit size={25} /></div><strong>What would you like to work on?</strong><p>Ask a question, explore an idea or plan a project. Your conversations are saved in this browser on this device.</p>{!configured && <span className="setup-note">Connect a supported model on the backend to enable live replies.</span>}</div> : messages.map((message, index) => <div className={`message-row ${message.role}`} key={index}><div className="message-avatar">{message.role === "assistant" ? <BrainCircuit size={16} /> : "You"}</div><div className="message-bubble">{message.content || (busy && index === messages.length - 1 ? <span className="typing">MAWA is thinking…</span> : "")}</div></div>)}
              </div>
              {notice && <div className="chat-notice" role="status">{notice}</div>}
              <form className="composer" onSubmit={sendMessage}>
                <textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Message MAWA…" rows={2} maxLength={12000} disabled={busy || !configured} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} />
                <div className="composer-footer"><span>{configured ? "Enter to send · Shift + Enter for a new line" : "Live chat will activate after a model is configured"}</span><button className="send-button" type="submit" disabled={!configured || busy || !draft.trim()} aria-label="Send message">{busy ? <span className="spinner" /> : <Send size={17} />}</button></div>
              </form>
            </div>
          ) : view === "memory" ? (
            <section className="memory-panel">
              <div className="memory-heading"><div><h2>MAWA Memory</h2><p>Save useful notes you choose to keep across conversations.</p></div><span className="local-label"><ShieldCheck size={13} /> This device only</span></div>
              <form className="memory-form" onSubmit={saveMemory}>
                <textarea value={memoryDraft} onChange={(event) => setMemoryDraft(event.target.value)} rows={3} maxLength={2000} placeholder="Add a memory or project note…" />
                <button className="send-button" type="submit" disabled={!memoryDraft.trim()}><Plus size={17} /> Save memory</button>
              </form>
              <p className="privacy-hint">Do not save passwords, OTPs, payment details or highly sensitive personal information. Saved notes are not automatically sent to the AI model.</p>
              <div className="memory-tools">
                <label className="memory-search"><Search size={14} /><input value={memorySearch} onChange={(event) => setMemorySearch(event.target.value)} placeholder="Search saved knowledge…" /></label>
                <div className="memory-selection-bar"><span>{selectedMemoryIds.length} selected · up to 20 notes per preview</span><button type="button" className="send-button context-build" onClick={previewSelectedMemoryContext} disabled={selectedMemoryIds.length === 0}>Build context preview</button></div>
              </div>
              <div className="memory-list">
                {memories.length === 0 ? <div className="memory-empty"><Database size={25} /><strong>No saved memories yet</strong><span>Only notes you add here will be stored.</span></div> : filteredMemories.length === 0 ? <div className="memory-empty"><Search size={22} /><strong>No matching notes</strong><span>Try a different search phrase.</span></div> : filteredMemories.map((memory) => <article className={`memory-item ${selectedMemoryIds.includes(memory.id) ? "memory-selected" : ""}`} key={memory.id}><label className="memory-pick"><input type="checkbox" checked={selectedMemoryIds.includes(memory.id)} onChange={() => toggleMemorySelection(memory.id)} /><span>Select for context</span></label><p>{memory.content}</p><div><time>{new Date(memory.createdAt).toLocaleString()}</time><button onClick={() => void removeMemory(memory.id)} aria-label="Delete memory"><Trash2 size={14} /> Delete</button></div></article>)}
              </div>
              {contextPreview && <section className="context-preview"><div><strong>Context preview</strong><span>Local preview only · Not sent automatically</span></div><textarea readOnly value={contextPreview} rows={8} aria-label="Selected memory context preview" /><p>Review this text before copying it into a conversation. Preview is limited to 20 notes and 8,000 characters.</p></section>}
              <button className="clear-data" onClick={() => void clearLocalData()}><Trash2 size={15} /> Delete all local conversations and memories</button>
            </section>
          ) : (
            <section className="agent-panel">
              <div className="agent-heading">
                <div><span className="agent-kicker">MAWA AUTONOMY LAYER</span><h2>Agent Studio</h2><p>Turn a goal into a transparent plan. This version plans only; it does not run tools.</p></div>
                <span className="agent-version">v0.8 knowledge foundation</span>
              </div>
              <div className="intelligence-card">
                <div className="intelligence-title"><BrainCircuit size={18} /><strong>Intelligence Core</strong><span className={intelligence?.ready ? "core-state ready" : "core-state"}>{intelligence?.ready ? "Provider connected" : "Local foundation"}</span></div>
                <p>{intelligence?.ready ? `Model gateway configured · ${intelligence.model ?? "model name unavailable"}` : "No model provider configured. Planning is available locally; live AI reasoning requires a backend model provider."}</p>
                <div className="capability-statuses">
                  {(intelligence?.capabilities ?? []).map((capability) => <div className="capability-status" key={capability.id}><span>{capability.name}</span><strong>{capability.status.replaceAll("_", " ")}</strong></div>)}
                </div>
              </div>
              <form className="agent-form" onSubmit={createAgentPlan}>
                <label htmlFor="agent-task">What should MAWA plan?</label>
                <textarea id="agent-task" value={agentTask} onChange={(event) => setAgentTask(event.target.value)} rows={3} maxLength={4000} placeholder="Example: Help me plan and review a new software project…" />
                <div className="agent-form-footer"><span>3–4,000 characters · No tools will execute</span><button className="send-button agent-submit" type="submit" disabled={agentBusy || agentTask.trim().length < 3}>{agentBusy ? <span className="spinner" /> : <Sparkles size={15} />} Create plan</button></div>
              </form>
              {agentError && <div className="chat-notice" role="alert">{agentError}</div>}
              {agentPlan && <div className="plan-result">
                <div className="plan-title"><div><span className="agent-kicker">TASK PLAN</span><h3>{agentPlan.task}</h3></div><span className={`risk-pill ${agentPlan.risk_level}`}>{agentPlan.risk_level} risk</span></div>
                <div className="plan-meta"><span>Planner: {agentPlan.planner.replaceAll("_", " ")}</span><span>{agentPlan.execution_enabled ? "Execution enabled" : "Planning only"}</span>{agentPlan.approval_required && <span>Approval checkpoint required</span>}</div>
                <div className="plan-steps">{agentPlan.steps.map((step, index) => <article className="plan-step" key={step.id}><div className="step-number">{index + 1}</div><div><strong>{step.title}</strong><p>{step.description}</p>{step.approval_required && <span className="approval-note"><ShieldCheck size={12} /> Explicit approval checkpoint</span>}</div><CheckCircle2 size={16} className="step-check" /></article>)}</div>
                <div className="plan-limitations"><strong>Current limitations</strong>{agentPlan.limitations.map((item) => <p key={item}>• {item}</p>)}</div>
              </div>}
              <div className="registry-card"><div className="registry-heading"><strong>Registered capabilities</strong><span>Catalogue only · execution disabled</span></div>
                {agentTools.map((tool) => <div className="registry-item" key={tool.id}><div><strong>{tool.name}</strong><small>{tool.description}</small><span>{tool.id} · permission: {tool.permission}</span></div><em>{tool.risk_level}</em></div>)}
                {agentTools.length === 0 && <p className="registry-empty">Tool catalogue will appear when the API is online.</p>}
              </div>
              <div className="agent-safety"><ShieldCheck size={16} /><span>Automatic actions are disabled. Local memories are not sent to the model automatically. High-impact tasks remain planning-only.</span></div>
            </section>
          )}

          {notice && view === "memory" && <div className="chat-notice" role="status">{notice}</div>}
          <div className="bottom-note"><Wifi size={16} /><span>Mobile-first interface · Local history stays in this browser profile.</span><CircleHelp size={16} /></div>
          <footer>MAWA · Multi-purpose AI With Attitude <span>Development build · v0.8.0</span></footer>
        </div>
      </section>
    </main>
  );
}
