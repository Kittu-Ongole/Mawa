import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { BrainCircuit, CheckCircle2, ChevronRight, CircleHelp, ClipboardList, Database, FileText, Menu, MessageSquare, Plus, Search, Send, ShieldCheck, Sparkles, Trash2, Upload, Wifi } from "lucide-react";
import { buildDocumentContext, buildMemoryContext, buildProjectContext, buildProjectTimeline, localMemory, searchDocuments, searchMemories, type LocalConversation, type LocalDocument, type LocalMemory, type LocalMessage, type LocalProjectEntry, type LocalProjectLink } from "./core/localMemory";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";
type Health = { status: string; service: string };
type PlanStep = { id: string; title: string; description: string; status: string; approval_required: boolean; dependencies: string[]; priority: "high" | "normal" | "low"; estimated_effort: "small" | "medium" | "large"; verification_criteria: string[] };
type AgentPlan = { status: string; planner: string; execution_enabled: boolean; task: string; risk_level: "low" | "moderate" | "high"; approval_required: boolean; steps: PlanStep[]; limitations: string[] };
type AgentTool = { id: string; name: string; description: string; permission: string; risk_level: string; execution_enabled: boolean };
type IntelligenceStatus = { ready: boolean; mode: string; provider: string | null; model: string | null; capabilities: { id: string; name: string; status: string; detail: string }[]; safety: { automatic_actions_enabled: boolean; memory_auto_injection_enabled: boolean; provider_secrets_exposed_to_client: boolean } };

export default function App() {
  const [health, setHealth] = useState<"checking" | "online" | "offline">("checking");
  const [configured, setConfigured] = useState(false);
  const [modelName, setModelName] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [view, setView] = useState<"assistant" | "memory" | "documents" | "agents" | "projects">("assistant");
  const [projects, setProjects] = useState<import("./core/localMemory").LocalProject[]>([]);
  const [projectEntries, setProjectEntries] = useState<LocalProjectEntry[]>([]);
  const [projectLinks, setProjectLinks] = useState<LocalProjectLink[]>([]);
  const [linkTargetId, setLinkTargetId] = useState("");
  const [linkRelationship, setLinkRelationship] = useState("");
  const [linkDetail, setLinkDetail] = useState("");
  const [entryKind, setEntryKind] = useState<"decision" | "milestone">("milestone");
  const [entryTitle, setEntryTitle] = useState("");
  const [entryDetail, setEntryDetail] = useState("");
  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [projectNotice, setProjectNotice] = useState("");
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [projectContextPreview, setProjectContextPreview] = useState("");
  const [contextBudget, setContextBudget] = useState(8000);
  const [timelineSearch, setTimelineSearch] = useState("");
  const [agentTask, setAgentTask] = useState("");
  const [agentPlan, setAgentPlan] = useState<AgentPlan | null>(null);
  const [agentTools, setAgentTools] = useState<AgentTool[]>([]);
  const [intelligence, setIntelligence] = useState<IntelligenceStatus | null>(null);
  const [agentBusy, setAgentBusy] = useState(false);
  const [agentError, setAgentError] = useState("");
  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [conversations, setConversations] = useState<LocalConversation[]>([]);
  const [memories, setMemories] = useState<LocalMemory[]>([]);
  const [documents, setDocuments] = useState<LocalDocument[]>([]);
  const [documentSearch, setDocumentSearch] = useState("");
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);
  const [documentContextPreview, setDocumentContextPreview] = useState("");
  const [documentNotice, setDocumentNotice] = useState("");
  const [documentBusy, setDocumentBusy] = useState(false);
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
    const [savedConversations, savedMemories, savedDocuments, savedProjects, savedEntries, savedLinks] = await Promise.all([
      localMemory.listConversations(),
      localMemory.listMemories(),
      localMemory.listDocuments(),
      localMemory.listProjects(),
      localMemory.listProjectEntries(),
      localMemory.listProjectLinks(),
    ]);
    setConversations(savedConversations);
    setMemories(savedMemories);
    setDocuments(savedDocuments);
    setProjects(savedProjects);
    setProjectEntries(savedEntries);
    setProjectLinks(savedLinks);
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
  const filteredDocuments = useMemo(() => searchDocuments(documents, documentSearch), [documents, documentSearch]);
  const activeProject = projects.find((item) => item.id === activeProjectId) ?? null;
  const projectTimeline = useMemo(() => activeProject ? buildProjectTimeline(activeProject, memories, documents, conversations, timelineSearch, projectEntries) : [], [activeProject, memories, documents, conversations, timelineSearch, projectEntries]);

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

  async function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectName.trim()) return;
    try {
      await localMemory.addProject(projectName, projectDescription);
      setProjectName(""); setProjectDescription("");
      setProjectNotice("Project created on this device.");
      await refreshLocalData();
    } catch (error) { setProjectNotice(error instanceof Error ? error.message : "Could not create project."); }
  }

  async function createProjectLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeProjectId || !linkTargetId || !linkRelationship.trim()) return;
    try { await localMemory.addProjectLink(activeProjectId, linkTargetId, linkRelationship, linkDetail); setLinkTargetId(""); setLinkRelationship(""); setLinkDetail(""); await refreshLocalData(); setProjectNotice("Project relationship saved locally."); }
    catch (error) { setProjectNotice(error instanceof Error ? error.message : "Could not save relationship."); }
  }

  async function deleteProjectLink(id: string) {
    try { await localMemory.deleteProjectLink(id); await refreshLocalData(); setProjectNotice("Project relationship removed."); }
    catch (error) { setProjectNotice(error instanceof Error ? error.message : "Could not remove relationship."); }
  }

  async function createProjectEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeProjectId || !entryTitle.trim()) return;
    try {
      await localMemory.addProjectEntry(activeProjectId, entryKind, entryTitle, entryDetail);
      setEntryTitle(""); setEntryDetail("");
      await refreshLocalData();
      setProjectNotice(`${entryKind === "decision" ? "Decision" : "Milestone"} saved locally.`);
    } catch (error) { setProjectNotice(error instanceof Error ? error.message : "Could not save project entry."); }
  }

  async function toggleProjectEntry(entry: LocalProjectEntry) {
    try { await localMemory.updateProjectEntry(entry.id, { status: entry.status === "completed" ? "open" : "completed" }); await refreshLocalData(); }
    catch (error) { setProjectNotice(error instanceof Error ? error.message : "Could not update entry."); }
  }

  async function deleteProjectEntry(id: string) {
    try { await localMemory.deleteProjectEntry(id); await refreshLocalData(); setProjectNotice("Project entry deleted."); }
    catch (error) { setProjectNotice(error instanceof Error ? error.message : "Could not delete entry."); }
  }

  async function assignToProject(storeName: "conversations" | "memories" | "documents", id: string, projectId: string) {
    try {
      await localMemory.assignResource(storeName, id, projectId || null);
      await refreshLocalData();
      setProjectNotice("Project assignment saved on this device.");
      setProjectContextPreview("");
    } catch (error) { setProjectNotice(error instanceof Error ? error.message : "Could not update project assignment."); }
  }

  function buildActiveProjectContext() {
    const project = projects.find((item) => item.id === activeProjectId);
    if (!project) return;
    const latestQuery = [...messages].reverse().find((message) => message.role === "user")?.content ?? "";
    setProjectContextPreview(buildProjectContext(project, memories, documents, conversations, latestQuery, contextBudget, projectEntries));
    setProjectNotice("Project context assembled locally. Nothing has been sent to a model.");
  }

  async function removeProject(id: string) {
    try { await localMemory.deleteProject(id); await refreshLocalData(); setProjectNotice("Project removed. Existing chats, notes and documents were not deleted."); }
    catch (error) { setProjectNotice(error instanceof Error ? error.message : "Could not remove project."); }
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

  async function importDocuments(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    setDocumentBusy(true);
    setDocumentNotice("");
    try {
      for (const file of files) {
        const lower = file.name.toLocaleLowerCase();
        if (!lower.endsWith(".txt") && !lower.endsWith(".md") && !lower.endsWith(".markdown")) {
          throw new Error(`Unsupported file: ${file.name}. Import TXT or Markdown files only in this version.`);
        }
        if (file.size > 1_000_000) {
          throw new Error(`${file.name} is larger than the 1 MB per-file limit.`);
        }
        const content = await file.text();
        if (!content.trim()) throw new Error(`${file.name} is empty.`);
        await localMemory.addDocument({
          name: file.name,
          mimeType: file.type || "text/plain",
          size: file.size,
          content,
        });
      }
      await refreshLocalData();
      setDocumentNotice(`Imported ${files.length} document(s) to this browser only.`);
    } catch (error) {
      setDocumentNotice(error instanceof Error ? error.message : "Document import failed.");
      await refreshLocalData().catch(() => undefined);
    } finally {
      setDocumentBusy(false);
    }
  }

  function toggleDocumentSelection(id: string) {
    setSelectedDocumentIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : current.length >= 20 ? current : [...current, id],
    );
    setDocumentContextPreview("");
  }

  function previewSelectedDocuments() {
    const preview = buildDocumentContext(documents, selectedDocumentIds);
    setDocumentContextPreview(preview);
    setDocumentNotice(preview ? "Document context preview created locally. It has not been sent to MAWA." : "Select at least one document.");
  }

  async function removeDocument(id: string) {
    try {
      await localMemory.deleteDocument(id);
      setSelectedDocumentIds((current) => current.filter((item) => item !== id));
      setDocumentContextPreview("");
      await refreshLocalData();
      setDocumentNotice("Document removed from this device.");
    } catch (error) {
      setDocumentNotice(error instanceof Error ? error.message : "Could not delete document.");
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
    if (!window.confirm("Delete all MAWA conversations, memories, documents and projects stored on this device? This cannot be undone.")) return;
    try {
      await localMemory.clearAll();
      setActiveId(null);
      setMessages([]);
      setSelectedMemoryIds([]);
      setContextPreview("");
      setNotice("All local conversations, memories, documents and projects were deleted.");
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
      ? conversations.find((item) => item.id === activeId) ?? localMemory.newConversation(userMessages, activeProjectId)
      : localMemory.newConversation(userMessages, activeProjectId);
    const conversationId = conversation.id;
    const title = conversation.messages.length ? conversation.title : text.slice(0, 56);
    setActiveId(conversationId);
    setMessages([...userMessages, { role: "assistant", content: "" }]);
    setDraft("");
    setBusy(true);
    setNotice("");
    try {
      await localMemory.saveConversation({ id: conversationId, title, messages: userMessages, updatedAt: Date.now(), projectId: conversation.projectId ?? null });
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
      await localMemory.saveConversation({ id: conversationId, title, messages: finalMessages, updatedAt: Date.now(), projectId: conversation.projectId ?? null });
      await refreshLocalData();
      if (!answer) setNotice("The provider finished without returning text.");
    } catch (error) {
      setMessages(userMessages);
      await localMemory.saveConversation({ id: conversationId, title, messages: userMessages, updatedAt: Date.now(), projectId: conversation.projectId ?? null }).catch(() => undefined);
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
        <button className={`nav-item ${view === "documents" ? "active" : ""}`} onClick={() => { setView("documents"); setMenuOpen(false); }}><FileText size={17} /> Knowledge <span className="nav-count">{documents.length}</span></button>
        <button className={`nav-item ${view === "memory" ? "active" : ""}`} onClick={() => { setView("memory"); setMenuOpen(false); }}><Database size={17} /> Memory <span className="nav-count">{memories.length}</span></button>
        <button className={`nav-item ${view === "agents" ? "active" : ""}`} onClick={() => void openAgents()}><ClipboardList size={17} /> Agent Studio</button>
        <button className={`nav-item ${view === "projects" ? "active" : ""}`} onClick={() => { setView("projects"); setMenuOpen(false); }}><Database size={17} /> Projects <span className="nav-count">{projects.length}</span></button>
        <div className="nav-label">CONVERSATIONS</div>
        <label className="history-search"><Search size={14} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search history…" /></label>
        <div className="history-list">
          {filteredConversations.length === 0 ? <span className="history-empty">{search ? "No matches found" : "Your chats will appear here"}</span> : filteredConversations.slice(0, 30).map((conversation) => (
            <div className={`history-item ${activeId === conversation.id ? "selected" : ""}`} key={conversation.id}>
              <button onClick={() => openConversation(conversation)} title={conversation.title}>{conversation.title}</button>
              <select className="history-project-select" aria-label={`Assign ${conversation.title} to project`} value={conversation.projectId ?? ""} onChange={(event) => void assignToProject("conversations", conversation.id, event.target.value)}><option value="">No project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select><button className="history-delete" onClick={() => void removeConversation(conversation.id)} aria-label="Delete conversation"><Trash2 size={13} /></button>
            </div>
          ))}
        </div>
        <div className="sidebar-bottom"><ShieldCheck size={17} /><span>Private local storage · {storageReady ? "Ready" : "Loading"}</span></div>
      </aside>

      <section className="main">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu"><Menu size={20} /></button>
          <div className="crumb">Workspace <ChevronRight size={14} /> <strong>{view === "memory" ? "Memory" : view === "documents" ? "Knowledge" : view === "agents" ? "Agent Studio" : view === "projects" ? "Projects" : "Assistant"}</strong></div>
          <div className="status"><span className={`status-dot ${health}`} /> API {health}</div>
        </header>

        <div className="content chat-content">
          <div className="eyebrow"><span className="eyebrow-line" /> YOUR UNIVERSAL AI WORKSPACE</div>
          <h1>Think beyond.<br /><span>Build with MAWA.</span></h1>
          <p className="intro">A growing workspace for intelligence, research, creativity and responsible automation.</p>

          {view === "projects" ? (
            <section className="memory-panel project-panel">
              <div className="memory-heading"><div><h2>Project Workspace</h2><p>Create separate local spaces for goals, research and builds. This is the first project-organization layer.</p></div><span className="local-label"><ShieldCheck size={13} /> Local only</span></div>
              <form className="memory-form" onSubmit={createProject}>
                <input value={projectName} onChange={(event) => setProjectName(event.target.value)} maxLength={80} placeholder="Project name" aria-label="Project name" />
                <textarea value={projectDescription} onChange={(event) => setProjectDescription(event.target.value)} rows={3} maxLength={1000} placeholder="What is this project about? (optional)" />
                <button className="send-button" type="submit" disabled={!projectName.trim()}><Plus size={16} /> Create project</button>
              </form>
              <p className="privacy-hint">Projects are stored in this browser's IndexedDB. This milestone creates project spaces but does not yet automatically move existing chats, memories or documents into them.</p>
              <div className="project-list">{projects.length === 0 ? <div className="memory-empty"><Database size={25} /><strong>No projects yet</strong><span>Create a project to start organizing work.</span></div> : projects.map((project) => <article className={`project-card ${activeProjectId === project.id ? "project-active" : ""}`} key={project.id}><div><strong>{project.name}</strong><p>{project.description || "No description added."}</p><time>{conversations.filter((item) => item.projectId === project.id).length} chats · {memories.filter((item) => item.projectId === project.id).length} notes · {documents.filter((item) => item.projectId === project.id).length} documents · {projectEntries.filter((item) => item.projectId === project.id).length} records</time></div><div className="project-actions"><button type="button" onClick={() => { setActiveProjectId(project.id); setProjectContextPreview(""); }}>Open workspace</button><button type="button" onClick={() => void removeProject(project.id)}><Trash2 size={14} /> Remove</button></div></article>)}</div>{activeProjectId && projects.some((item) => item.id === activeProjectId) && <section className="project-timeline"><div className="timeline-heading"><div><strong>Project activity</strong><span>{projectTimeline.length} matching events · newest first</span></div><label><Search size={13} /><input value={timelineSearch} onChange={(event) => setTimelineSearch(event.target.value)} placeholder="Search project history…" aria-label="Search project activity" /></label></div>{projectTimeline.length === 0 ? <p className="timeline-empty">No matching activity yet. Assign conversations, memories or documents, or add a decision or milestone below.</p> : <div className="timeline-list">{projectTimeline.slice(0, 50).map((event) => <article className="timeline-event" key={event.id}><span className={`timeline-marker ${event.kind}`} /><div><div className="timeline-event-title"><strong>{event.title}</strong><span>{event.kind}</span></div><p>{event.detail}</p><time>{new Date(event.timestamp).toLocaleString()}</time></div></article>)}</div>}<p className="timeline-footnote">Timeline entries are built from saved local records. Conversation snippets are extractive previews, not AI-generated summaries or verified decisions.</p></section>} {activeProjectId && projects.some((item) => item.id === activeProjectId) && <section className="project-records"><div className="timeline-heading"><div><strong>Decisions & milestones</strong><span>Explicitly recorded project knowledge</span></div></div><form className="project-record-form" onSubmit={createProjectEntry}><select value={entryKind} onChange={(event) => setEntryKind(event.target.value as "decision" | "milestone")} aria-label="Entry type"><option value="milestone">Milestone</option><option value="decision">Decision</option></select><input value={entryTitle} onChange={(event) => setEntryTitle(event.target.value)} maxLength={120} placeholder="Short title" aria-label="Decision or milestone title" required /><textarea value={entryDetail} onChange={(event) => setEntryDetail(event.target.value)} rows={2} maxLength={1000} placeholder="Details or reason (optional)" aria-label="Entry details" /><button className="send-button" type="submit" disabled={!entryTitle.trim()}><Plus size={14} /> Add entry</button></form><div className="project-record-list">{projectEntries.filter((entry) => entry.projectId === activeProjectId).length === 0 ? <p className="timeline-empty">No decisions or milestones recorded yet.</p> : projectEntries.filter((entry) => entry.projectId === activeProjectId).map((entry) => <article className="project-record" key={entry.id}><div><span>{entry.kind} · {entry.status}</span><strong>{entry.title}</strong>{entry.detail && <p>{entry.detail}</p>}</div><div className="project-record-actions"><button type="button" onClick={() => void toggleProjectEntry(entry)}>{entry.status === "completed" ? "Reopen" : "Complete"}</button><button type="button" aria-label={`Delete ${entry.title}`} onClick={() => void deleteProjectEntry(entry.id)}><Trash2 size={13} /></button></div></article>)}</div><p className="timeline-footnote">Entries are user-authored and stored locally on this device. MAWA does not infer or auto-approve decisions.</p></section>} {activeProjectId && projects.some((item) => item.id === activeProjectId) && <section className="context-preview project-context"><div><strong>{projects.find((item) => item.id === activeProjectId)?.name} · Project context</strong><span>Local project resources only</span></div><p>Assign chats, memories and documents from their respective Knowledge and Memory screens. Only items assigned to this project are included below.</p><div className="project-context-controls"><label>Context budget <select value={contextBudget} onChange={(event) => { setContextBudget(Number(event.target.value)); setProjectContextPreview(""); }}><option value={2000}>2,000 characters · compact</option><option value={4000}>4,000 characters · balanced</option><option value={8000}>8,000 characters · detailed</option><option value={12000}>12,000 characters · extended</option></select></label><button type="button" className="send-button context-build" onClick={buildActiveProjectContext}>Build unified context preview</button></div>{projectContextPreview && <textarea readOnly value={projectContextPreview} rows={12} aria-label="Unified project context preview" />}</section>}
              {activeProjectId && projects.some((item) => item.id === activeProjectId) && <section className="project-records"><div className="timeline-heading"><div><strong>Knowledge Graph · Project relationships</strong><span>Explicit links you create · no automatic inference</span></div></div><form className="project-record-form" onSubmit={createProjectLink}><select value={linkTargetId} onChange={(event) => setLinkTargetId(event.target.value)} aria-label="Related project" required><option value="">Choose related project</option>{projects.filter((project) => project.id !== activeProjectId).map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select><input value={linkRelationship} onChange={(event) => setLinkRelationship(event.target.value)} maxLength={100} placeholder="Relationship (e.g. depends on)" aria-label="Relationship" required /><textarea value={linkDetail} onChange={(event) => setLinkDetail(event.target.value)} rows={2} maxLength={500} placeholder="Why are these projects related? (optional)" aria-label="Relationship explanation" /><button className="send-button" type="submit" disabled={!linkTargetId || !linkRelationship.trim()}><Plus size={14} /> Link projects</button></form><div className="project-record-list">{projectLinks.filter((link) => link.sourceProjectId === activeProjectId || link.targetProjectId === activeProjectId).length === 0 ? <p className="timeline-empty">No relationships recorded for this project.</p> : projectLinks.filter((link) => link.sourceProjectId === activeProjectId || link.targetProjectId === activeProjectId).map((link) => { const outgoing = link.sourceProjectId === activeProjectId; const otherId = outgoing ? link.targetProjectId : link.sourceProjectId; const other = projects.find((project) => project.id === otherId); return <article className="project-record" key={link.id}><div><span>{outgoing ? "Outgoing relationship" : "Incoming relationship"}</span><strong>{other?.name ?? "Unavailable project"}</strong><p>{outgoing ? link.relationship : `Related by: ${link.relationship}`}{link.detail ? ` · ${link.detail}` : ""}</p><time>{new Date(link.createdAt).toLocaleString()}</time></div><div className="project-record-actions"><button type="button" onClick={() => void deleteProjectLink(link.id)}>Remove link</button></div></article>; })}</div><p className="timeline-footnote">Relationships are user-authored and stored on this device. Removing either project also removes links that point to it; project content is preserved.</p></section>}
              {projectNotice && <div className="chat-notice" role="status">{projectNotice}</div>}
            </section>
          ) : view === "assistant" ? (
            <div className="chat-panel">
              <div className="chat-panel-head">
                <div><strong><Sparkles size={16} /> MAWA Assistant</strong><small>{configured ? `Connected · ${modelName ?? "Configured model"}` : "Model connection not configured"} · {storageReady ? "History saved locally" : "Checking local storage"}</small></div><select className="history-project-select" aria-label="Project for new conversations" value={activeProjectId ?? ""} onChange={(event) => { setActiveProjectId(event.target.value || null); setProjectContextPreview(""); }}><option value="">No active project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select>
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
          ) : view === "documents" ? (
            <section className="memory-panel document-panel">
              <div className="memory-heading"><div><h2>Knowledge Library</h2><p>Import and search your own text documents. Files stay in this browser.</p></div><span className="local-label"><ShieldCheck size={13} /> Local only</span></div>
              <label className="document-import">
                <Upload size={18} />
                <strong>{documentBusy ? "Importing…" : "Import TXT / Markdown"}</strong>
                <span>Up to 1 MB per file · Multiple files supported</span>
                <input type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" multiple disabled={documentBusy} onChange={importDocuments} />
              </label>
              <p className="privacy-hint">This version reads plain text and Markdown only. PDFs, DOCX, OCR, cloud sync and semantic search are not enabled yet. Imported text is stored in this browser's IndexedDB.</p>
              <div className="memory-tools">
                <label className="memory-search"><Search size={14} /><input value={documentSearch} onChange={(event) => setDocumentSearch(event.target.value)} placeholder="Search document names and text…" /></label>
                <div className="memory-selection-bar"><span>{selectedDocumentIds.length} selected · up to 20 documents</span><button type="button" className="send-button context-build" onClick={previewSelectedDocuments} disabled={!selectedDocumentIds.length}>Build source context</button></div>
              </div>
              <div className="document-list">
                {documents.length === 0 ? <div className="memory-empty"><FileText size={25} /><strong>No documents yet</strong><span>Import a TXT or Markdown file to start your knowledge library.</span></div> : filteredDocuments.length === 0 ? <div className="memory-empty"><Search size={22} /><strong>No matching documents</strong><span>Try another filename or phrase.</span></div> : filteredDocuments.map((document) => <article className={`document-item ${selectedDocumentIds.includes(document.id) ? "memory-selected" : ""}`} key={document.id}><label className="memory-pick"><input type="checkbox" checked={selectedDocumentIds.includes(document.id)} onChange={() => toggleDocumentSelection(document.id)} /><span>Select source</span></label><div className="document-title"><FileText size={16} /><strong>{document.name}</strong></div><p>{document.content.slice(0, 220)}{document.content.length > 220 ? "…" : ""}</p><label className="project-assign">Project <select value={document.projectId ?? ""} onChange={(event) => void assignToProject("documents", document.id, event.target.value)}><option value="">Unassigned</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label><div className="document-meta"><span>{(document.size / 1024).toFixed(1)} KB</span><time>{new Date(document.importedAt).toLocaleString()}</time><button type="button" onClick={() => void removeDocument(document.id)}><Trash2 size={13} /> Remove</button></div></article>)}
              </div>
              {documentContextPreview && <section className="context-preview"><div><strong>Source context preview</strong><span>Local only · Not sent automatically</span></div><textarea readOnly value={documentContextPreview} rows={9} aria-label="Selected document context preview" /><p>Review source labels and excerpts before sharing. Preview is limited to 20 documents and 8,000 characters.</p></section>}
              {documentNotice && <div className="chat-notice" role="status">{documentNotice}</div>}
            </section>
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
                {memories.length === 0 ? <div className="memory-empty"><Database size={25} /><strong>No saved memories yet</strong><span>Only notes you add here will be stored.</span></div> : filteredMemories.length === 0 ? <div className="memory-empty"><Search size={22} /><strong>No matching notes</strong><span>Try a different search phrase.</span></div> : filteredMemories.map((memory) => <article className={`memory-item ${selectedMemoryIds.includes(memory.id) ? "memory-selected" : ""}`} key={memory.id}><label className="memory-pick"><input type="checkbox" checked={selectedMemoryIds.includes(memory.id)} onChange={() => toggleMemorySelection(memory.id)} /><span>Select for context</span></label><p>{memory.content}</p><label className="project-assign">Project <select value={memory.projectId ?? ""} onChange={(event) => void assignToProject("memories", memory.id, event.target.value)}><option value="">Unassigned</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label><div><time>{new Date(memory.createdAt).toLocaleString()}</time><button onClick={() => void removeMemory(memory.id)} aria-label="Delete memory"><Trash2 size={14} /> Delete</button></div></article>)}
              </div>
              {contextPreview && <section className="context-preview"><div><strong>Context preview</strong><span>Local preview only · Not sent automatically</span></div><textarea readOnly value={contextPreview} rows={8} aria-label="Selected memory context preview" /><p>Review this text before copying it into a conversation. Preview is limited to 20 notes and 8,000 characters.</p></section>}
              <button className="clear-data" onClick={() => void clearLocalData()}><Trash2 size={15} /> Delete all local conversations, memories, documents and projects</button>
            </section>
          ) : (
            <section className="agent-panel">
              <div className="agent-heading">
                <div><span className="agent-kicker">MAWA AUTONOMY LAYER</span><h2>Agent Studio</h2><p>Turn a goal into a transparent plan. This version plans only; it does not run tools.</p></div>
                <span className="agent-version">v1.5 project decisions and milestones</span>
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
                <div className="plan-steps">{agentPlan.steps.map((step, index) => <article className="plan-step" key={step.id}><div className="step-number">{index + 1}</div><div><strong>{step.title}</strong><p>{step.description}</p><div className="step-meta"><span>Priority: {step.priority}</span><span>Effort: {step.estimated_effort}</span>{step.dependencies.length > 0 && <span>Depends on: {step.dependencies.join(", ")}</span>}</div>{step.verification_criteria.length > 0 && <ul className="step-criteria">{step.verification_criteria.map((criterion) => <li key={criterion}>{criterion}</li>)}</ul>}{step.approval_required && <span className="approval-note"><ShieldCheck size={12} /> Explicit approval checkpoint</span>}</div><CheckCircle2 size={16} className="step-check" /></article>)}</div>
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
          <footer>MAWA · Multi-purpose AI With Attitude <span>Development build · v1.5.0</span></footer>
        </div>
      </section>
    </main>
  );
}
