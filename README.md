# MAWA

**Multi-purpose AI With Attitude** — a modular, mobile-first AI platform designed to bring conversational intelligence, memory, specialist agents, creative tools, research, and permission-based automation into one workspace.

> MAWA is an ambitious long-term engineering project. Capabilities are considered implemented only when they work, are tested, and have documented limitations. AGI/ASI-level intelligence is a research aspiration, not a current capability or a guaranteed outcome.

## Project principles

- **Mobile-first:** the interface must work well on Android and low-resource devices.
- **Free-first:** prefer open-source tools and free tiers; disclose costs and usage limits before adopting paid dependencies.
- **Modular:** capabilities are independent modules with stable interfaces.
- **Provider-independent:** AI models and external services should be replaceable through adapters.
- **Permission-based autonomy:** inspect, plan, execute, observe, verify, and recover; request approval for sensitive or irreversible actions.
- **Evidence-based:** report what was actually executed and verified; never claim a task succeeded without evidence.
- **Privacy and security:** least privilege, secret isolation, sandboxing, audit trails, and user-controlled data.

## Initial capability areas

1. User interface and multimodal interaction
2. Model gateway and intelligence orchestration
3. Specialist agents and task planning
4. Memory and knowledge management
5. Research and source verification
6. Scientific and world-model integrations
7. Simulation and prediction adapters
8. Coding and developer workspace
9. Creative and productivity workspace
10. Tool/API/plugin integrations
11. Execution, verification, and recovery
12. Security, privacy, and governance
13. Offline and low-bandwidth support
14. Observability, evaluation, and controlled improvement

## Repository status

**Stage:** Foundation / planning.

The repository is being initialized. No application capability should be considered implemented until its code, tests, and documentation are present.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Development roadmap](docs/ROADMAP.md)
- [Security policy](SECURITY.md)

## Development approach

Build one working vertical slice at a time. Start with a small, testable core, then add capabilities through documented interfaces. Avoid coupling the entire platform to one model, cloud vendor, or frontend.

## Contributions and decisions

Major architectural decisions should be recorded in lightweight Architecture Decision Records (ADRs) under `docs/adr/`. Changes should include tests and update documentation where relevant.
