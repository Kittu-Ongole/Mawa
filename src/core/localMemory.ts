export type LocalMessage = { role: "user" | "assistant"; content: string };
export type LocalConversation = {
  id: string;
  title: string;
  messages: LocalMessage[];
  updatedAt: number;
  projectId?: string | null;
};
export type LocalMemory = {
  id: string;
  content: string;
  createdAt: number;
  projectId?: string | null;
};
export type LocalProject = {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
};
export type LocalProjectEntry = { id: string; projectId: string | null; kind: "decision" | "milestone"; title: string; detail: string; status: "open" | "completed"; createdAt: number; updatedAt: number };
export type LocalProjectLink = { id: string; sourceProjectId: string; targetProjectId: string; relationship: string; detail: string; createdAt: number };
export type LocalDocument = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  content: string;
  importedAt: number;
  projectId?: string | null;
};

const DB_NAME = "mawa-local-memory";
const DB_VERSION = 5;

function makeId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("This browser does not support local IndexedDB storage."));
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("conversations")) {
        db.createObjectStore("conversations", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("memories")) {
        db.createObjectStore("memories", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("documents")) {
        db.createObjectStore("documents", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("projects")) {
        db.createObjectStore("projects", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("projectEntries")) {
        db.createObjectStore("projectEntries", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("projectLinks")) {
        db.createObjectStore("projectLinks", { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local storage."));
  });
}

async function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Local storage request failed."));
  });
}

async function withStore<T>(
  storeName: "conversations" | "memories" | "documents" | "projects" | "projectEntries" | "projectLinks",
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase();
  try {
    const transaction = db.transaction(storeName, mode);
    return await requestResult(operation(transaction.objectStore(storeName)));
  } finally {
    db.close();
  }
}

function contextTerms(value: string): string[] {
  return [...new Set(value.toLocaleLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])];
}

function relevanceScore(value: string, terms: string[]): number {
  const normalized = value.toLocaleLowerCase();
  return terms.reduce((score, term) => score + (normalized.includes(term) ? 1 : 0), 0);
}

export function buildProjectContext(project: LocalProject, memories: LocalMemory[], documents: LocalDocument[], conversations: LocalConversation[], query = "", maxCharacters = 12_000, entries: LocalProjectEntry[] = []): string {
  const budget = Math.max(500, Math.min(24_000, Math.floor(maxCharacters)));
  const terms = contextTerms(query);
  const candidates: { label: string; content: string; score: number; updatedAt: number }[] = [];
  for (const item of memories.filter((entry) => entry.projectId === project.id)) candidates.push({ label: `Memory · ${item.id}`, content: item.content.trim(), score: relevanceScore(item.content, terms), updatedAt: item.createdAt });
  for (const item of documents.filter((entry) => entry.projectId === project.id)) candidates.push({ label: `Document · ${item.name} · ${item.id}`, content: item.content.trim(), score: relevanceScore(`${item.name} ${item.content}`, terms), updatedAt: item.importedAt });
  for (const item of entries.filter((entry) => entry.projectId === project.id)) candidates.push({ label: `${item.kind === "decision" ? "Decision" : "Milestone"} · ${item.title} · ${item.id}`, content: `${item.status} · ${item.detail}`, score: relevanceScore(`${item.title} ${item.detail}`, terms), updatedAt: item.updatedAt });
  for (const item of conversations.filter((entry) => entry.projectId === project.id)) {
    const content = item.messages.slice(-6).map((message) => `${message.role}: ${message.content}`).join("\n");
    candidates.push({ label: `Conversation · ${item.title} · ${item.id}`, content, score: relevanceScore(`${item.title} ${content}`, terms), updatedAt: item.updatedAt });
  }
  candidates.sort((a, b) => b.score - a.score || b.updatedAt - a.updatedAt);
  const seen = new Set<string>();
  const unique = candidates.filter((item) => {
    const normalized = item.content.toLocaleLowerCase().replace(/\s+/g, " ").trim();
    if (!normalized || seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });
  let output = `MAWA project context (review before sharing)\nProject: ${project.name}\nDescription: ${project.description || "None"}\nRetrieval: local keyword overlap, not semantic search.\nQuery: ${query || "Most recent project resources"}\nAllocation: relevance-ranked, with space reserved across sources.`;
  if (output.length >= budget) return output.slice(0, budget - 1) + "…";
  if (unique.length === 0) return output;
  const remaining = budget - output.length;
  const perSource = Math.max(160, Math.floor((remaining - unique.length * 48) / unique.length));
  for (const item of unique) {
    const header = `\n\n[Source: ${item.label} · keyword score: ${item.score}]\n`;
    const available = budget - output.length - header.length;
    if (available <= 0) break;
    const allowance = Math.min(perSource, available);
    const body = item.content.length > allowance ? item.content.slice(0, Math.max(0, allowance - 1)) + "…" : item.content;
    output += header + body;
    if (output.length >= budget) break;
  }
  return output.length > budget ? output.slice(0, budget - 1) + "…" : output;
}

export type ProjectTimelineEvent = { id: string; kind: "conversation" | "memory" | "document" | "decision" | "milestone"; title: string; detail: string; timestamp: number; resourceId: string };

export function buildProjectTimeline(project: LocalProject, memories: LocalMemory[], documents: LocalDocument[], conversations: LocalConversation[], query = "", entries: LocalProjectEntry[] = []): ProjectTimelineEvent[] {
  const term = query.trim().toLocaleLowerCase();
  const events: ProjectTimelineEvent[] = [];
  for (const item of conversations.filter((entry) => entry.projectId === project.id)) {
    const lastUser = [...item.messages].reverse().find((message) => message.role === "user")?.content ?? "";
    const lastAssistant = [...item.messages].reverse().find((message) => message.role === "assistant")?.content ?? "";
    events.push({ id: `conversation:${item.id}`, kind: "conversation", title: item.title, detail: [lastUser, lastAssistant].filter(Boolean).map((value) => value.slice(0, 180)).join(" · ") || "Conversation created; no messages saved.", timestamp: item.updatedAt, resourceId: item.id });
  }
  for (const item of memories.filter((entry) => entry.projectId === project.id)) {
    events.push({ id: `memory:${item.id}`, kind: "memory", title: "Saved memory", detail: item.content.slice(0, 220), timestamp: item.createdAt, resourceId: item.id });
  }
  for (const item of documents.filter((entry) => entry.projectId === project.id)) {
    events.push({ id: `document:${item.id}`, kind: "document", title: item.name, detail: item.content.slice(0, 220), timestamp: item.importedAt, resourceId: item.id });
  }
  for (const item of entries.filter((entry) => entry.projectId === project.id)) events.push({ id: `${item.kind}:${item.id}`, kind: item.kind, title: item.title, detail: `${item.status === "completed" ? "Completed" : "Open"} · ${item.detail}`, timestamp: item.updatedAt, resourceId: item.id });
  return events.filter((event) => !term || [event.title, event.detail, event.kind].some((value) => value.toLocaleLowerCase().includes(term))).sort((a, b) => b.timestamp - a.timestamp);
}

export function searchMemories(memories: LocalMemory[], query: string): LocalMemory[] {
  const term = query.trim().toLocaleLowerCase();
  if (!term) return memories;
  return memories.filter((memory) => memory.content.toLocaleLowerCase().includes(term));
}

export function buildMemoryContext(
  memories: LocalMemory[],
  selectedIds: string[],
  maxCharacters = 8_000,
): string {
  const selected = memories.filter((memory) => selectedIds.includes(memory.id)).slice(0, 20);
  if (selected.length === 0) return "";
  const heading = "User-selected MAWA memory context (review before sharing):\n";
  const sections = selected.map((memory, index) =>
    `[${index + 1}] Saved note · ${new Date(memory.createdAt).toISOString()}\n${memory.content.trim()}`,
  );
  let output = heading;
  for (const section of sections) {
    const addition = `\n\n${section}`;
    if (output.length + addition.length > maxCharacters) break;
    output += addition;
  }
  return output;
}

export function searchDocuments(documents: LocalDocument[], query: string): LocalDocument[] {
  const term = query.trim().toLocaleLowerCase();
  if (!term) return documents;
  return documents.filter((document) =>
    document.name.toLocaleLowerCase().includes(term) ||
    document.content.toLocaleLowerCase().includes(term),
  );
}

export function buildDocumentContext(
  documents: LocalDocument[],
  selectedIds: string[],
  maxCharacters = 8_000,
): string {
  const selected = documents.filter((document) => selectedIds.includes(document.id)).slice(0, 20);
  if (selected.length === 0) return "";
  let output = "User-selected MAWA document context (review before sharing):";
  for (const document of selected) {
    const header = `\n\n[Source: ${document.name} · imported ${new Date(document.importedAt).toISOString()}]\n`;
    const remaining = maxCharacters - output.length - header.length;
    if (remaining <= 0) break;
    const body = document.content.trim();
    output += header + (body.length > remaining ? `${body.slice(0, Math.max(0, remaining - 1))}…` : body);
    if (body.length > remaining) break;
  }
  return output;
}

export const localMemory = {
  newConversation(messages: LocalMessage[] = [], projectId: string | null = null): LocalConversation {
    return {
      id: makeId(),
      title: messages.find((message) => message.role === "user")?.content.slice(0, 56) || "New conversation",
      messages,
      updatedAt: Date.now(),
      projectId,
    };
  },

  listConversations(): Promise<LocalConversation[]> {
    return withStore("conversations", "readonly", (store) => store.getAll())
      .then((items) => items.sort((a, b) => b.updatedAt - a.updatedAt));
  },

  saveConversation(conversation: LocalConversation): Promise<IDBValidKey> {
    return withStore("conversations", "readwrite", (store) => store.put(conversation));
  },

  deleteConversation(id: string): Promise<undefined> {
    return withStore("conversations", "readwrite", (store) => store.delete(id));
  },

  listMemories(): Promise<LocalMemory[]> {
    return withStore("memories", "readonly", (store) => store.getAll())
      .then((items) => items.sort((a, b) => b.createdAt - a.createdAt));
  },

  addMemory(content: string): Promise<IDBValidKey> {
    const memory: LocalMemory = { id: makeId(), content: content.trim(), createdAt: Date.now() };
    return withStore("memories", "readwrite", (store) => store.add(memory));
  },

  deleteMemory(id: string): Promise<undefined> {
    return withStore("memories", "readwrite", (store) => store.delete(id));
  },

  listProjectLinks(): Promise<LocalProjectLink[]> {
    return withStore("projectLinks", "readonly", (store) => store.getAll()).then((items) => items.sort((a, b) => b.createdAt - a.createdAt));
  },

  addProjectLink(sourceProjectId: string, targetProjectId: string, relationship: string, detail: string): Promise<IDBValidKey> {
    if (!sourceProjectId || !targetProjectId || sourceProjectId === targetProjectId || !relationship.trim()) return Promise.reject(new Error("Choose two different projects and enter a relationship."));
    const link: LocalProjectLink = { id: makeId(), sourceProjectId, targetProjectId, relationship: relationship.trim(), detail: detail.trim(), createdAt: Date.now() };
    return withStore("projectLinks", "readwrite", (store) => store.add(link));
  },

  deleteProjectLink(id: string): Promise<undefined> {
    return withStore("projectLinks", "readwrite", (store) => store.delete(id));
  },

  listProjectEntries(): Promise<LocalProjectEntry[]> {
    return withStore("projectEntries", "readonly", (store) => store.getAll()).then((items) => items.sort((a, b) => b.updatedAt - a.updatedAt));
  },

  addProjectEntry(projectId: string, kind: "decision" | "milestone", title: string, detail: string): Promise<IDBValidKey> {
    const now = Date.now();
    const entry: LocalProjectEntry = { id: makeId(), projectId, kind, title: title.trim(), detail: detail.trim(), status: "open", createdAt: now, updatedAt: now };
    return withStore("projectEntries", "readwrite", (store) => store.add(entry));
  },

  updateProjectEntry(id: string, changes: Partial<Pick<LocalProjectEntry, "title" | "detail" | "status">>): Promise<void> {
    return openDatabase().then((db) => new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("projectEntries", "readwrite");
      const store = transaction.objectStore("projectEntries");
      const request = store.get(id);
      request.onsuccess = () => {
        if (!request.result) { transaction.abort(); reject(new Error("Project entry not found.")); return; }
        store.put({ ...request.result, ...changes, updatedAt: Date.now() });
      };
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error("Could not update project entry.")); };
      transaction.onabort = () => { db.close(); };
    }));
  },

  deleteProjectEntry(id: string): Promise<undefined> {
    return withStore("projectEntries", "readwrite", (store) => store.delete(id));
  },

  listProjects(): Promise<LocalProject[]> {
    return withStore("projects", "readonly", (store) => store.getAll())
      .then((items) => items.sort((a, b) => b.updatedAt - a.updatedAt));
  },

  addProject(name: string, description: string): Promise<IDBValidKey> {
    const now = Date.now();
    const project: LocalProject = { id: makeId(), name: name.trim(), description: description.trim(), createdAt: now, updatedAt: now };
    return withStore("projects", "readwrite", (store) => store.add(project));
  },

  deleteProject(id: string): Promise<undefined> {
    return openDatabase().then((db) => new Promise<undefined>((resolve, reject) => {
      const transaction = db.transaction(["projects", "conversations", "memories", "documents", "projectEntries", "projectLinks"], "readwrite");
      for (const storeName of ["conversations", "memories", "documents", "projectEntries"] as const) {
        const store = transaction.objectStore(storeName);
        const cursorRequest = store.openCursor();
        cursorRequest.onsuccess = () => {
          const cursor = cursorRequest.result;
          if (!cursor) return;
          const item = cursor.value as Record<string, unknown>;
          if (item.projectId === id) { item.projectId = null; cursor.update(item); }
          cursor.continue();
        };
      }
      const links = transaction.objectStore("projectLinks");
      const linkCursor = links.openCursor();
      linkCursor.onsuccess = () => { const cursor = linkCursor.result; if (!cursor) return; const link = cursor.value as LocalProjectLink; if (link.sourceProjectId === id || link.targetProjectId === id) cursor.delete(); cursor.continue(); };
      transaction.objectStore("projects").delete(id);
      transaction.oncomplete = () => { db.close(); resolve(undefined); };
      transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error("Could not remove project.")); };
      transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error("Project removal was cancelled.")); };
    }));
  },

  assignResource(storeName: "conversations" | "memories" | "documents", id: string, projectId: string | null): Promise<void> {
    return openDatabase().then((db) => new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(storeName, "readwrite");
      const store = transaction.objectStore(storeName);
      const request = store.get(id);
      request.onsuccess = () => {
        if (!request.result) { transaction.abort(); reject(new Error("The selected item no longer exists.")); return; }
        const item = request.result as Record<string, unknown>;
        item.projectId = projectId;
        if (storeName === "conversations") item.updatedAt = Date.now();
        store.put(item);
      };
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error("Could not assign item to project.")); };
      transaction.onabort = () => { db.close(); };
    }));
  },

  listDocuments(): Promise<LocalDocument[]> {
    return withStore("documents", "readonly", (store) => store.getAll())
      .then((items) => items.sort((a, b) => b.importedAt - a.importedAt));
  },

  addDocument(input: Omit<LocalDocument, "id" | "importedAt">): Promise<IDBValidKey> {
    const document: LocalDocument = { ...input, id: makeId(), importedAt: Date.now() };
    return withStore("documents", "readwrite", (store) => store.add(document));
  },

  deleteDocument(id: string): Promise<undefined> {
    return withStore("documents", "readwrite", (store) => store.delete(id));
  },

  clearAll(): Promise<void> {
    return Promise.all([
      withStore("conversations", "readwrite", (store) => store.clear()),
      withStore("memories", "readwrite", (store) => store.clear()),
      withStore("documents", "readwrite", (store) => store.clear()),
      withStore("projects", "readwrite", (store) => store.clear()),
      withStore("projectEntries", "readwrite", (store) => store.clear()),
      withStore("projectLinks", "readwrite", (store) => store.clear()),
    ]).then(() => undefined);
  },
};
