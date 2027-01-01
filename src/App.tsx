import { useEffect, useState } from "react";
import { Activity, BrainCircuit, ChevronRight, CircleHelp, Cpu, Menu, MessageSquare, ShieldCheck, Sparkles, Wifi } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

type Health = { status: string; service: string };

export default function App() {
  const [health, setHealth] = useState<"checking" | "online" | "offline">("checking");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/health`)
      .then((r) => {
        if (!r.ok) throw new Error("API unavailable");
        return r.json() as Promise<Health>;
      })
      .then(() => active && setHealth("online"))
      .catch(() => active && setHealth("offline"));
    return () => { active = false; };
  }, []);

  return (
    <main className="shell">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand"><div className="brand-mark"><BrainCircuit size={22} /></div><div><strong>MAWA</strong><small>Intelligence workspace</small></div></div>
        <button className="nav-item active"><MessageSquare size={17} /> Assistant <span className="nav-dot" /></button>
        <div className="nav-label">WORKSPACE</div>
        <button className="nav-item"><Sparkles size={17} /> Agents</button>
        <button className="nav-item"><Activity size={17} /> Tasks</button>
        <button className="nav-item"><Cpu size={17} /> Models</button>
        <div className="sidebar-bottom"><ShieldCheck size={17} /><span>Permission-first autonomy</span></div>
      </aside>

      <section className="main">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu"><Menu size={20} /></button>
          <div className="crumb">Workspace <ChevronRight size={14} /> <strong>Assistant</strong></div>
          <div className="status"><span className={`status-dot ${health}`} /> API {health}</div>
        </header>

        <div className="content">
          <div className="eyebrow"><span className="eyebrow-line" /> YOUR UNIVERSAL AI WORKSPACE</div>
          <h1>Think beyond.<br /><span>Build with MAWA.</span></h1>
          <p className="intro">One workspace for intelligence, research, creativity and responsible automation.</p>

          <div className="welcome-card">
            <div className="welcome-icon"><Sparkles size={21} /></div>
            <div className="welcome-copy"><strong>MAWA Core is taking shape.</strong><p>The first milestone establishes the interface and API foundation. Model connections and autonomous tools will be added as separately tested modules.</p></div>
            <span className="preview-tag">FOUNDATION</span>
          </div>

          <div className="section-heading"><div><span className="muted-kicker">SYSTEM OVERVIEW</span><h2>Core capabilities</h2></div><span className="phase-pill">Phase 1 · Foundation</span></div>
          <div className="capability-grid">
            <article className="capability"><div className="cap-icon violet"><BrainCircuit size={19} /></div><strong>Intelligence core</strong><p>Provider-independent model gateway and reasoning workflows.</p><span className="cap-state">Planned</span></article>
            <article className="capability"><div className="cap-icon blue"><Activity size={19} /></div><strong>Autonomous agents</strong><p>Bounded task planning, approved tools and verified execution.</p><span className="cap-state">Planned</span></article>
            <article className="capability"><div className="cap-icon teal"><ShieldCheck size={19} /></div><strong>Trust & security</strong><p>Permission checks, audit records and safe failure handling.</p><span className="cap-state live">API foundation</span></article>
          </div>

          <div className="bottom-note"><Wifi size={16} /><span>Designed for mobile-first use. Heavy workloads can be delegated to connected cloud services.</span><CircleHelp size={16} /></div>
          <footer>MAWA · Multi-purpose AI With Attitude <span>Early development build · v0.1.0</span></footer>
        </div>
      </section>
    </main>
  );
}
