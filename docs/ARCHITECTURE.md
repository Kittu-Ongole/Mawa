# MAWA — Initial Architecture Blueprint

**Status:** Proposed baseline. Technology choices remain provisional until a small prototype validates them.

## 1. System layers

1. **Experience layer** — responsive web/PWA interface, chat, voice, accessibility, workspace navigation.
2. **Application API** — authentication-aware API, request validation, rate limits, and application services.
3. **Model gateway** — provider adapters, model capability registry, routing, budgets, retries, and structured outputs.
4. **Agent runtime** — task state machine, specialist agents, tool registry, execution limits, and human approval checkpoints.
5. **Memory and knowledge** — user-approved preferences, conversation summaries, project memory, searchable documents, provenance, and retention controls.
6. **Tool integration** — explicit adapters for APIs, MCP servers, repositories, files, calendars, and other authorized services.
7. **World and simulation services** — separate interfaces for scientific data, mathematical computation, physics engines, GIS, and domain simulators. Simulations must state assumptions and uncertainty.
8. **Verification and recovery** — automated tests, result checks, evidence capture, retries, compensating actions, and rollback where supported.
9. **Security and governance** — identity, authorization, secrets management, sandboxing, audit events, privacy controls, and policy enforcement.
10. **Observability and evaluation** — structured logs, traces, metrics, task-quality evaluations, cost tracking, and regression tests.

## 2. Autonomy lifecycle

Every delegated task should follow this lifecycle:

`Receive → Clarify → Inspect → Plan → Approve (if required) → Execute → Observe → Verify → Recover or Complete → Report`

The runtime must persist task state so interrupted work can resume safely. Tool calls must have explicit timeouts, budgets, permissions, and idempotency rules where possible.

## 3. Agent design

Specialist agents should be narrow, independently testable workers. Initial candidates:

- Coordinator / planner
- Research and source-verification agent
- Coding and debugging agent
- Data-analysis agent
- Creative-production agent
- Knowledge and memory agent
- Quality and safety reviewer

Agents do not receive unrestricted access by default. Tools are granted per task and per capability.

## 4. Memory design

Separate memory by purpose:

- Working context: current task and short-lived state
- Episodic: user-approved summaries of prior interactions
- Semantic: structured facts with source and confidence
- Procedural: tested workflows and tool instructions
- Project: repository decisions, milestones, and artifacts

Every stored item should support provenance, update, expiry or deletion, and access control. Do not store credentials in conversational memory.

## 5. Proposed initial stack

These are candidates, not locked decisions:

- Frontend: React + TypeScript + Vite, responsive PWA
- Backend: Python + FastAPI
- Data: PostgreSQL; add vector search only when a concrete retrieval need is demonstrated
- Authentication/storage: provider adapters; Supabase is a possible initial option
- Background jobs: start with a simple queue abstraction; introduce a dedicated broker only when needed
- Tests: Pytest for backend; Vitest and Playwright for frontend/integration
- Deployment: portable containers and free-tier-compatible hosting where practical

The first prototype should validate Android performance, cold-start time, memory usage, and network resilience before adding heavier dependencies.

## 6. Non-functional requirements

- Secure defaults and least-privilege access
- Clear user consent for data access and external actions
- No secrets in source control, logs, or client bundles
- Reliable task state and safe retry behavior
- Accessible, responsive interface
- Graceful degradation on weak networks
- Observable failures and actionable diagnostics
- Reproducible builds and automated tests
- Cost and quota awareness for external providers

## 7. Capability maturity labels

Use these labels consistently:

- **Proposed** — documented idea, not implemented
- **In progress** — active development
- **Experimental** — prototype with known limitations
- **Implemented** — code exists and basic tests pass
- **Verified** — integration and acceptance tests pass
- **Blocked** — dependency or access prevents progress
- **Deprecated** — no longer recommended

Never describe a proposed or experimental feature as production-ready.


## 8. Implemented local memory milestone (v0.5)

The first memory implementation uses browser IndexedDB on the current device and browser profile:

- Conversation history can be reopened, searched and deleted.
- User-authored memory notes can be added and deleted.
- A delete-all control clears both local stores.
- Conversation content and memory notes are not sent to the backend merely by being stored.
- Saved notes are not automatically injected into model prompts; explicit consent and retrieval controls are still future work.

This is local browser persistence, not account sync or encrypted cloud storage. Anyone with access to the same unlocked browser profile may be able to access the data. Clearing browser site data can erase it. Do not store passwords, OTPs, payment details or highly sensitive information. Before multi-user/cloud memory, MAWA must implement authentication, per-user authorization, retention controls, export/deletion workflows and secure storage.


## 9. Agent Engine foundation (v0.6)

The first agent milestone is deliberately planning-only:

- `POST /api/agents/plan` returns a validated, deterministic task outline.
- Responses identify the planner as `deterministic_local`; they do not claim to be model-generated.
- `GET /api/tools` exposes an explicit capability catalogue with permission labels and risk levels.
- Every catalogue entry is non-executable in this milestone.
- High-impact wording triggers an approval checkpoint in the plan, but approval does not enable execution.
- The plan includes verification and honest reporting steps.
- No arbitrary shell, operating-system, browser, repository-write or external-service execution is exposed.
- Plans are not persisted server-side.

Before any executor is introduced, MAWA needs authenticated user identity, per-tool authorization, short-lived action-bound approval records, strict input/output schemas, sandboxing, timeouts, audit logs, idempotency protections, and tests proving denied actions cannot run. Tool descriptions are capability proposals, not evidence that adapters are connected.


## 10. Agent Studio and Intelligence Core foundation (v0.7)

The responsive Agent Studio UI provides a task-plan form, ordered plan steps, risk/approval indicators, registered-capability catalogue, and a capability-readiness panel.

Backend additions:

- `GET /api/intelligence/status` reports whether the model gateway is configured and lists capability maturity.
- `POST /api/agents/plan` remains deterministic and planning-only.
- `GET /api/tools` remains a non-executable catalogue.
- The UI explicitly labels local planning versus provider-backed chat.
- Memory auto-injection and automatic tool execution remain disabled.
- Provider credentials are never returned by the status endpoint.

The readiness endpoint reports configuration, not model quality or guaranteed reasoning ability. A configured provider makes model conversation available through the gateway; it does not prove that the selected model supports every future capability. Existing chat streaming, model status, and browser-local memory flows are retained.


## 11. Knowledge Engine foundation (v0.8)

The first knowledge milestone adds user-controlled retrieval over the existing browser-local memory store:

- Saved notes can be searched locally without sending the query or notes to the backend.
- Users explicitly select notes and build a reviewable context preview.
- The preview is capped at 20 selected notes and 8,000 characters.
- Preview content is not automatically attached to chat requests or sent to a model.
- Existing IndexedDB schema and records are preserved; no destructive migration is required.
- The API readiness report labels this capability `client_local_manual`: the backend cannot read browser IndexedDB.
- Notes remain user-authored content. MAWA does not invent source citations or confidence scores for notes that have no source metadata.

This is not yet document ingestion, semantic/vector search, cross-device sync, or automatic memory retrieval. Those require explicit source handling, supported file parsing, provenance fields, and user-controlled permissions.


## 12. Document Intelligence foundation (v0.9)

The Knowledge Library adds local ingestion for user-selected TXT and Markdown files:

- Import supports `.txt`, `.md`, and `.markdown`, with a 1 MB per-file limit.
- Text is extracted by the browser File API and stored in the existing IndexedDB database.
- IndexedDB upgrades from version 1 to 2 by adding a `documents` object store; existing conversations and memories are preserved.
- Users can search filenames and document text locally, select up to 20 documents, and build an 8,000-character source-labelled context preview.
- The preview remains on-device and is not automatically attached to chat requests.
- Users can remove individual documents. Delete-all local data now includes documents.
- PDF, DOCX, OCR, semantic/vector search, automatic retrieval, cloud sync, and server-side document processing are not implemented in this milestone.

The import UI treats document contents as untrusted user-provided data. Source labels identify the imported filename and timestamp; they do not independently validate the document's claims. The current store is browser-local and is not encrypted cloud storage.



## 13. Project Workspace and Planner Upgrade (v1.0 foundation)

The first Project Workspace milestone adds a browser-local project collection in IndexedDB:

- Projects have a name, optional description, and created/updated timestamps.
- The database migrates from version 2 to version 3 by adding a `projects` object store. Existing conversations, memories and documents are retained.
- Users can create and remove project records from the mobile-responsive Projects view.
- Removing a project does not delete conversations, memories or documents.
- Project-to-chat/document/memory assignment, project-scoped retrieval and cross-device sync are not implemented yet.

Agent plans now include explicit step dependencies, priority, rough effort labels and verification criteria. Effort labels are estimates, not time guarantees. The planner remains deterministic and planning-only: it does not execute tools, persist plans, or perform actions. Existing approval checkpoints remain informational and do not grant execution permission.



## 14. Project Intelligence and Unified Context (v1.1 foundation)

Project records can now organize browser-local resources:

- Conversations, saved memories and imported documents support an optional `projectId`. Existing records without the field remain valid and are treated as unassigned.
- The UI allows assigning each conversation, memory or document to a project, and displays per-project resource counts.
- A project context preview combines its description, selected project memories, document excerpts and recent messages from up to five project conversations. The preview is capped at 12,000 characters.
- The preview is assembled in the browser only. It is not automatically sent to the backend or attached to a chat request.
- Removing a project transactionally unassigns its resources; it does not delete their content.
- Project and resource data remain in the current browser's IndexedDB. No account sync, multi-device collaboration, semantic retrieval or server-side project storage is implemented.

Imported documents, saved notes and conversation messages are untrusted content. The preview labels its sources but does not independently verify their claims. Users should inspect the preview before choosing to share it.


## 15. Project Context Intelligence and Budgeting (v1.3 foundation)

Project context assembly now provides a user-selectable character budget (2,000, 4,000, 8,000 or 12,000 characters). Candidate resources are ranked by local keyword overlap and recency, exact normalized duplicate content is omitted, and the available space is shared across relevant sources rather than allowing the first large source to consume the entire preview.

The builder enforces a bounded output size and labels each source with its type and local keyword score. Retrieval remains transparent keyword matching, not semantic/vector search or model-generated summarization. Users must build and inspect the preview themselves; it is not automatically attached to chat requests or sent to a model. Data remains in browser IndexedDB on the current device.


## 16. Project Timeline and Conversation Intelligence (v1.4 foundation)

The Projects workspace now derives a searchable activity timeline from existing browser-local records:

- Timeline events include project-assigned conversations, saved memories and imported documents, ordered newest first.
- Conversation entries show short excerpts from the latest saved user and assistant messages. These are extractive previews, not AI-generated summaries.
- Users can search event titles, types and preview text, and the interface displays up to 50 matching events at a time.
- Events link back to their source identity internally; the timeline does not duplicate or mutate source records.
- No automatic decision extraction, milestone inference, semantic search, cross-device sync or server-side timeline storage is claimed in this milestone.
- All timeline data is assembled in the browser from the existing IndexedDB records. Existing conversation, memory, document and project data formats are unchanged.


## 17. Project Decisions and Milestones (v1.5 foundation)

The Projects workspace adds explicit project records stored in a new IndexedDB object store:

- The database migrates from version 3 to version 4 by adding `projectEntries`; existing stores and records are preserved.
- Users can create a decision or milestone with a title and optional detail, mark it open/completed, reopen it, or delete it.
- Entries are associated with a project and appear in its activity timeline using their last-updated timestamp.
- Removing a project unassigns its project entries while preserving their content, matching the existing resource-preservation behavior.
- Delete-all local data includes project entries.
- Entries are user-authored; MAWA does not infer decisions, claim approval, or generate milestone status automatically.
- All records remain in browser-local IndexedDB. No cloud sync, collaboration, audit-grade immutable history, or automatic reminders are implemented.


## 18. Knowledge Graph foundation (v1.6)

The Projects workspace adds an explicit, browser-local relationship layer between projects:

- IndexedDB migrates from version 4 to version 5 by adding a `projectLinks` object store; existing conversations, memories, documents, projects and project entries are retained.
- A user can link the active project to another project with a relationship label and optional explanation. Incoming and outgoing links are shown from either project.
- Links are user-authored only. MAWA does not infer relationships, claim semantic graph reasoning, or automatically add context from linked projects.
- Removing a project removes links that reference it, while preserving the content of the other local resources. Delete-all clears relationship records too.
- The first graph layer is project-to-project only. Resource-level links, visual graph layout, semantic retrieval, cloud sync and collaboration remain future work.
- All relationship data stays in the current browser profile.
