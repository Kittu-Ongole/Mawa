# MAWA Development Roadmap

This roadmap is outcome-driven. A phase is complete only when its acceptance criteria pass.

## Phase 0 — Repository foundation

- [x] Create repository overview
- [x] Document proposed architecture
- [x] Document phased roadmap
- [x] Establish security expectations
- [ ] Select and validate the initial stack
- [ ] Add project scaffold and local development instructions
- [ ] Add CI for linting and tests

**Exit criteria:** a reproducible starter project builds and its automated checks pass.

## Phase 1 — First working vertical slice

- [ ] Responsive Android-friendly interface
- [ ] Backend health endpoint
- [ ] Secure configuration and environment validation
- [ ] Model-provider adapter interface
- [ ] One working model integration (credentials supplied privately by the owner)
- [ ] Text conversation with clear error handling
- [ ] Basic tests and deployment instructions

**Exit criteria:** a user can open MAWA on Android, send a message, receive a response, and see honest provider/network errors.

## Phase 2 — Memory and project context

- [ ] User-controlled conversation history
- [ ] Project workspace and notes
- [ ] Memory read/write permissions
- [ ] Provenance and confidence metadata
- [ ] Export and deletion controls
- [ ] Retrieval quality tests

**Exit criteria:** memory is useful, inspectable, controllable, and does not silently retain secrets.

## Phase 3 — Tool use and bounded autonomy

- [ ] Tool registry with typed schemas
- [ ] Task planner and persistent task state
- [ ] Per-tool permissions and approval checkpoints
- [ ] Execution timeouts and budgets
- [ ] Result verification and evidence
- [ ] Retry, cancellation, and safe recovery
- [ ] Audit trail

**Exit criteria:** MAWA can complete a bounded multi-step task using an approved tool and report verified results.

## Phase 4 — Specialist agents and research

- [ ] Coordinator and specialist agent interfaces
- [ ] Research with citations and source-quality checks
- [ ] Coding and debugging workflows
- [ ] Evaluation datasets and regression tests
- [ ] Agent handoff and conflict resolution

## Phase 5 — Multimodal and creative workspace

- [ ] Speech input/output adapters
- [ ] Image and document understanding
- [ ] Audio/video workflow adapters
- [ ] Creative project management
- [ ] Accessibility and multilingual UX

## Phase 6 — Science, world models, and simulation

- [ ] Mathematics and computation tools
- [ ] Scientific data connectors
- [ ] Domain-specific simulation adapters
- [ ] Assumption and uncertainty reporting
- [ ] Validation against trusted reference cases

Simulations are decision-support tools, not proof of real-world outcomes. High-risk physical or chemical procedures are outside autonomous execution.

## Phase 7 — Ecosystem and controlled evolution

- [ ] Capability discovery and plugin catalog
- [ ] Compatibility and security review for adapters
- [ ] Offline/low-bandwidth improvements
- [ ] Performance and cost optimization
- [ ] Backup, restore, and disaster-recovery drills
- [ ] Continuous evaluation and safe versioned upgrades

## Release rule

A feature is not complete because an interface exists. It must have a working implementation, tests, security review appropriate to its risk, documentation, and a reproducible demonstration.
