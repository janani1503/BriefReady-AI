
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity, ArrowRight, Bot, Check, CheckCircle2, CircleHelp,
  ClipboardCopy, FileText, LayoutDashboard, ListChecks,
  LoaderCircle, Menu, MessageSquareText, Settings2, ShieldCheck,
  Sparkles, Target, TriangleAlert, X
} from 'lucide-react';
import './styles.css';

const API = (
  import.meta.env.VITE_API_URL ||
  'https://briefready-ai-backend.onrender.com'
).replace(/\/$/, '');

const sample =
  'Build a modern website for my clothing business as soon as possible. I want customers to browse products and contact us.';

function App() {
  const [request, setRequest] = useState(sample);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('overview');
  const [history, setHistory] = useState([]);
  const [brief, setBrief] = useState('');
  const [checks, setChecks] = useState({});
  const [toast, setToast] = useState('');
  const [sidebar, setSidebar] = useState(false);
  const [saving, setSaving] = useState(false);

  // FIX: Declare all missing state variables
  const [health, setHealth] = useState('checking');
  const [industry, setIndustry] = useState('General');
  const [guided, setGuided] = useState({});

  useEffect(() => {
    let active = true;

    fetch(`${API}/api/health`)
      .then(r => {
        if (!r.ok) throw new Error('API unavailable');
        return r.json();
      })
      .then(() => {
        if (active) setHealth('online');
      })
      .catch(() => {
        if (active) setHealth('offline');
      });

    fetch(`${API}/api/history`)
      .then(r => {
        if (!r.ok) throw new Error('History unavailable');
        return r.json();
      })
      .then(items => {
        if (!active || !Array.isArray(items)) return;

        setHistory(
          items.map(x => ({
            title: x.project_title || 'Untitled project',
            date: x.created_at,
            data: x,
            request: x.request || ''
          }))
        );
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const notify = (message) => {
    setToast(message);
    setTimeout(() => setToast(''), 2400);
  };

  async function analyze() {
    if (request.trim().length < 10) {
      setError('Please enter at least 10 characters about your project.');
      return;
    }

    setBusy(true);
    setError('');

    try {
      const response = await fetch(`${API}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request: `${request}\n\nProject domain: ${industry}`
        })
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(
          data.detail || 'Analysis failed. Please check the backend.'
        );
      }

      const data = await response.json();

      if (!data || typeof data !== 'object') {
        throw new Error('The server returned an invalid analysis.');
      }

      data.confirmed = Array.isArray(data.confirmed) ? data.confirmed : [];
      data.unclear = Array.isArray(data.unclear) ? data.unclear : [];
      data.missing = Array.isArray(data.missing) ? data.missing : [];
      data.questions = Array.isArray(data.questions) ? data.questions : [];
      data.deliverables = Array.isArray(data.deliverables) ? data.deliverables : [];
      data.responsibilities = Array.isArray(data.responsibilities) ? data.responsibilities : [];

      setResult(data);
      setBrief(data.brief_markdown || '');
      setChecks({});
      setGuided({});
      setTab('overview');

      setHistory(h => [
        {
          title: data.project_title || 'Untitled project',
          date: new Date().toLocaleString(),
          data,
          request
        },
        ...h
      ].slice(0, 100));

    } catch (e) {
      setError(e.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      notify('Copied to clipboard');
    } catch {
      notify('Clipboard permission unavailable');
    }
  }

  function openHistory(item) {
    setResult(item.data);
    setRequest(item.request || '');
    setBrief(item.data.brief_markdown || '');
    setChecks({});
    setTab('overview');
  }

  async function saveProgress() {
    if (!result?.id) {
      notify('This analysis cannot be saved because it has no server ID.');
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(`${API}/api/history/${result.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brief_markdown: brief,
          checklist: (result.deliverables || []).map(
            (_, i) => !!checks[i]
          )
        })
      });

      if (!response.ok) throw new Error('Save failed');

      notify('Brief and checklist saved');
    } catch (e) {
      notify(e.message || 'Could not save changes');
    } finally {
      setSaving(false);
    }
  }

  async function removeHistory(id) {
    try {
      const response = await fetch(`${API}/api/history/${id}`, {
        method: 'DELETE'
      });

      if (!response.ok) throw new Error('Delete failed');

      setHistory(h => h.filter(x => x.data.id !== id));

      if (result?.id === id) {
        setResult(null);
        setBrief('');
      }

      notify('Analysis deleted');
    } catch {
      notify('Could not delete analysis');
    }
  }

  const done = Object.values(checks).filter(Boolean).length;

  const nav = [
    ['overview', 'Overview', LayoutDashboard],
    ['improve', 'Guided improvement', Sparkles],
    ['questions', 'Client questions', MessageSquareText],
    ['brief', 'Project brief', FileText],
    ['checklist', 'Checklist', ListChecks]
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebar ? 'show' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Bot size={25} /></div>
          <div>
            <b>BriefReady <span>AI</span></b>
            <small>PROJECT CLARITY WORKSPACE</small>
          </div>
          <button className="mobile-close" onClick={() => setSidebar(false)}>
            <X />
          </button>
        </div>

        <div className="workspace">
          <span className="workspace-icon">T</span>
          <div>
            <b>Technova workspace</b>
            <small>Personal workspace</small>
          </div>
          <span className="chev">⌄</span>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav>
          {nav.map(([id, label, Icon]) => (
            <button
              key={id}
              className={`nav-item ${tab === id ? 'active' : ''}`}
              onClick={() => {
                setTab(id);
                setSidebar(false);
              }}
            >
              <Icon size={18} />
              {label}
              {id === 'questions' && result && (
                <em>{result.questions.length}</em>
              )}
            </button>
          ))}
        </nav>

        <div className="nav-label recent-label">RECENT ANALYSES</div>

        <div className="history">
          {history.length ? history.map((h, i) => (
            <button key={i} onClick={() => {
              openHistory(h);
              setSidebar(false);
            }}>
              <FileText size={15} />
              <span>{h.title}</span>
              <i
                className="history-delete"
                title="Delete analysis"
                onClick={e => {
                  e.stopPropagation();
                  removeHistory(h.data.id);
                }}
              >×</i>
            </button>
          )) : (
            <p>Your analysed projects will appear here.</p>
          )}
        </div>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Sparkles size={17} /></div>
            <b>Make every brief clear.</b>
            <p>Turn client conversations into confident project plans.</p>
          </div>
          <div className="profile">
            <div className="avatar">T</div>
            <div>
              <b>Team Technova</b>
              <small>Free workspace</small>
            </div>
            <Settings2 size={17} />
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setSidebar(true)}>
            <Menu />
          </button>

          <div className="crumb">
            Workspace <span>/</span>
            <b>{nav.find(n => n[0] === tab)?.[1] || 'Overview'}</b>
          </div>

          <div className="top-right">
            <span className={`status-dot ${health === 'offline' ? 'offline' : ''}`} />
            {health === 'online'
              ? 'API connected'
              : health === 'offline'
                ? 'API unavailable'
                : 'Checking API'}
            <div className="top-avatar">T</div>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <Sparkles size={14} /> AI REQUIREMENTS ANALYSER
              </div>
              <h1>Turn requests into <span>ready briefs.</span></h1>
              <p>Bring clarity to every client conversation before development begins.</p>
            </div>
            <div className="heading-badge">
              <ShieldCheck size={17} /> Clarity starts here
            </div>
          </div>

          <section className="input-card">
            <div className="section-top">
              <div className="section-icon"><MessageSquareText size={19} /></div>
              <div>
                <h2>Project request</h2>
                <p>Paste the client's email, chat or project description below.</p>
              </div>
              <span className="required-tag">INPUT</span>
            </div>

            <div className="input-controls">
              <label>
                Project domain
                <select value={industry} onChange={e => setIndustry(e.target.value)}>
                  <option>General</option>
                  <option>Software / SaaS</option>
                  <option>E-commerce</option>
                  <option>Healthcare</option>
                  <option>Education</option>
                  <option>Finance</option>
                  <option>Manufacturing</option>
                </select>
              </label>
              <span>Choose a domain to tailor the improvement checklist.</span>
            </div>

            <textarea
              maxLength={20000}
              value={request}
              onChange={e => setRequest(e.target.value)}
              placeholder="Example: Build a modern website for my business..."
            />

            <div className="input-footer">
              <span>
                {request.length} characters
                <span className="dot-sep"> · </span>
                Be as detailed as possible
              </span>

              <div>
                <button className="text-btn" onClick={() => setRequest('')}>
                  Clear
                </button>
                <button className="sample-btn" onClick={() => setRequest(sample)}>
                  Load example
                </button>
                <button
                  className="analyze-btn"
                  disabled={busy}
                  onClick={analyze}
                >
                  {busy
                    ? <LoaderCircle className="spin" size={17} />
                    : <Sparkles size={17} />}
                  {busy ? 'Analysing...' : 'Analyse request'}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>

            {error && (
              <div className="error">
                <TriangleAlert size={16} /> {error}
              </div>
            )}
          </section>

          {result ? (
            <>
              <div className="results-heading">
                <div>
                  <div className="eyebrow">
                    <Activity size={14} /> ANALYSIS RESULTS
                  </div>
                  <h2>{result.project_title || 'Project analysis'}</h2>
                  <p>Here is what BriefReady AI found in the client's request.</p>
                </div>
                <span className="ai-chip">
                  <span /> {result.ai_mode || 'Analysis'}
                </span>
              </div>

              <div className="stat-grid">
                <Stat icon={CheckCircle2} tone="green" label="Confirmed" value={result.confirmed.length} note="Clearly stated" />
                <Stat icon={CircleHelp} tone="amber" label="Unclear" value={result.unclear.length} note="Needs clarification" />
                <Stat icon={X} tone="rose" label="Missing" value={result.missing.length} note="Not provided" />
                <Stat icon={MessageSquareText} tone="blue" label="Questions" value={result.questions.length} note="To ask the client" />
              </div>

              <div className="tabs">
                {nav.map(([id, label, Icon]) => (
                  <button
                    key={id}
                    className={tab === id ? 'selected' : ''}
                    onClick={() => setTab(id)}
                  >
                    <Icon size={16} /> {label}
                  </button>
                ))}
              </div>

              {tab === 'improve' && (
                <GuidedImprovement
                  result={result}
                  request={request}
                  industry={industry}
                  guided={guided}
                  setGuided={setGuided}
                  setRequest={setRequest}
                  notify={notify}
                />
              )}

              {tab === 'overview' && (
                <>
                  <div className="score-card">
                    <div>
                      <span className="eyebrow">REQUIREMENT READINESS</span>
                      <h3>
                        {Math.round(
                          result.confirmed.length /
                          (result.confirmed.length + result.unclear.length + result.missing.length || 1) * 100
                        )}
                        <small>/100</small>
                      </h3>
                      <p>
                        Evidence-based indicator: confirmed items divided by all
                        identified items. It is not a project quality guarantee.
                      </p>
                    </div>
                    <div className="score-ring">
                      {Math.round(
                        result.confirmed.length /
                        (result.confirmed.length + result.unclear.length + result.missing.length || 1) * 100
                      )}%
                    </div>
                  </div>

                  <div className="analysis-grid">
                    <AnalysisPanel title="Confirmed requirements" subtitle="Details explicitly mentioned by the client." tone="green" icon={CheckCircle2} items={result.confirmed} />
                    <AnalysisPanel title="Unclear information" subtitle="Vague wording that needs a precise definition." tone="amber" icon={TriangleAlert} items={result.unclear} />
                    <AnalysisPanel title="Missing information" subtitle="Important details not included in the request." tone="rose" icon={X} items={result.missing} />

                    <div className="next-card">
                      <div className="next-icon"><Target size={19} /></div>
                      <div>
                        <b>Next step: clarify before you build.</b>
                        <p>Send the generated questions to the client, then update the brief with their answers.</p>
                      </div>
                      <button onClick={() => setTab('questions')}>
                        View questions <ArrowRight size={15} />
                      </button>
                    </div>

                    <div className="project-facts">
                      <div><span>Timeline</span><b>{result.timeline || 'Not specified'}</b></div>
                      <div><span>Budget</span><b>{result.budget || 'Not specified'}</b></div>
                      <div>
                        <span>Responsibilities</span>
                        {(result.responsibilities || []).map((x, i) => (
                          <p key={i}>{x}</p>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {tab === 'questions' && (
                <div className="detail-card">
                  <div className="detail-head">
                    <div>
                      <h3>Questions for your client</h3>
                      <p>Use these questions to close the gaps before development starts.</p>
                    </div>
                    <button
                      className="outline-btn"
                      onClick={() => copy(result.questions.map((q, i) => `${i + 1}. ${q}`).join('\n'))}
                    >
                      <ClipboardCopy size={15} /> Copy all
                    </button>
                  </div>

                  <div className="question-list">
                    {result.questions.map((q, i) => (
                      <div className="question" key={i}>
                        <span>{String(i + 1).padStart(2, '0')}</span>
                        <p>{q}</p>
                        <button title="Copy question" onClick={() => copy(q)}>
                          <ClipboardCopy size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'brief' && (
                <div className="detail-card">
                  <div className="detail-head">
                    <div>
                      <h3>Editable project brief</h3>
                      <p>Review and refine the generated brief before sharing it.</p>
                    </div>
                    <button className="outline-btn" onClick={() => copy(brief)}>
                      <ClipboardCopy size={15} /> Copy brief
                    </button>
                  </div>

                  <textarea
                    className="brief-editor"
                    value={brief}
                    onChange={e => setBrief(e.target.value)}
                  />

                  <div className="brief-actions">
                    <span>Editable Markdown · Save changes to persist on the backend</span>
                    <div>
                      <button className="outline-btn" disabled={saving} onClick={saveProgress}>
                        {saving ? 'Saving...' : 'Save changes'}
                      </button>
                      <button className="analyze-btn" onClick={() => window.print()}>
                        <FileText size={16} /> Export / Save PDF
                      </button>
                      <button className="outline-btn" onClick={() => downloadBrief(brief)}>
                        Download .md
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'checklist' && (
                <div className="detail-card">
                  <div className="detail-head">
                    <div>
                      <h3>Deliverables checklist</h3>
                      <p>Track the agreed project outputs and handover tasks.</p>
                    </div>
                    <span className="progress-label">
                      {done}/{result.deliverables.length} completed
                    </span>
                  </div>

                  <div className="progress">
                    <div style={{
                      width: `${result.deliverables.length ? done / result.deliverables.length * 100 : 0}%`
                    }} />
                  </div>

                  <div className="check-list">
                    {result.deliverables.map((d, i) => (
                      <label key={i} className={checks[i] ? 'checked' : ''}>
                        <input
                          type="checkbox"
                          checked={!!checks[i]}
                          onChange={e => setChecks(c => ({
                            ...c,
                            [i]: e.target.checked
                          }))}
                        />
                        <span className="fake-check"><Check size={14} /></span>
                        {d}
                      </label>
                    ))}
                  </div>

                  <div className="brief-actions">
                    <span>Tick each item as it is completed.</span>
                    <div>
                      <button className="outline-btn" onClick={saveProgress}>
                        Save progress
                      </button>
                      <button
                        className="outline-btn"
                        onClick={() => copy(result.deliverables.map((d, i) =>
                          `${checks[i] ? '[x]' : '[ ]'} ${d}`
                        ).join('\n'))}
                      >
                        <ClipboardCopy size={15} /> Copy checklist
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="footer-note">
                <ShieldCheck size={15} />
                Review AI-generated classifications before agreeing scope or estimates with a client.
              </div>
            </>
          ) : (
            <div className="empty-state">
              <div className="empty-visual">
                <div className="orbit orbit-one" />
                <div className="orbit orbit-two" />
                <div className="empty-core"><Bot size={45} /></div>
                <span className="float-icon f1"><Check size={17} /></span>
                <span className="float-icon f2"><CircleHelp size={17} /></span>
                <span className="float-icon f3"><FileText size={17} /></span>
              </div>

              <h2>Your project clarity starts here.</h2>
              <p>
                Paste a project request above and let AI organise the details,
                spot the gaps and prepare your first project brief.
              </p>

              <div className="steps">
                <div><span>01</span><b>Paste request</b><small>Client message</small></div>
                <ArrowRight size={16} />
                <div><span>02</span><b>Analyse details</b><small>Find the gaps</small></div>
                <ArrowRight size={16} />
                <div><span>03</span><b>Build the brief</b><small>Ready to review</small></div>
              </div>
            </div>
          )}
        </div>
      </main>

      {toast && (
        <div className="toast">
          <CheckCircle2 size={17} /> {toast}
        </div>
      )}
    </div>
  );
}

function GuidedImprovement({
  result, request, industry, guided, setGuided, setRequest, notify
}) {
  const prompts = [
    ['Define the outcome', 'What should the finished product help the user achieve?', 'Outcome and success criteria'],
    ['Identify users', 'Who will use this product, and what roles or permissions do they need?', 'Target users and roles'],
    ['List key workflows', 'What are the 3–5 most important actions users must complete?', 'Core workflows'],
    ['Set boundaries', 'What is explicitly out of scope for this release?', 'Scope boundaries'],
    ['Confirm constraints', 'What are the budget, deadline, platform, integrations and compliance constraints?', 'Delivery constraints'],
    ['Set acceptance criteria', 'How will the client decide that each feature is complete and correct?', 'Acceptance criteria']
  ];

  const add = (label, question) => {
    setRequest(v => v.trim() + `\n\n${label}: ${question}`);
    notify('Prompt added to your project request');
  };

  const reviewed = Object.values(guided).filter(Boolean).length;

  return (
    <div className="guided-wrap">
      <div className="guided-intro">
        <div className="guided-icon"><Sparkles /></div>
        <div>
          <div className="eyebrow">INTERACTIVE WORKSHOP · {industry.toUpperCase()}</div>
          <h2>Make the request build-ready</h2>
          <p>
            Work through each step with the client. Add prompts to your draft,
            update the request, then analyse it again to see what improved.
          </p>
        </div>
      </div>

      <div className="guided-progress">
        <span>{reviewed} of {prompts.length} steps reviewed</span>
        <div>
          <i style={{ width: `${reviewed / prompts.length * 100}%` }} />
        </div>
      </div>

      <div className="guided-grid">
        {prompts.map(([title, question, tag], i) => (
          <article className={`guide-step ${guided[i] ? 'done' : ''}`} key={title}>
            <div className="guide-step-top">
              <span>STEP {String(i + 1).padStart(2, '0')}</span>
              {guided[i] && <b>Reviewed ✓</b>}
            </div>

            <h3>{title}</h3>
            <p>{question}</p>

            <div className="guide-actions">
              <button onClick={() => add(tag, question)}>＋ Add prompt</button>
              <label>
                <input
                  type="checkbox"
                  checked={!!guided[i]}
                  onChange={e => setGuided(v => ({
                    ...v,
                    [i]: e.target.checked
                  }))}
                />
                Mark reviewed
              </label>
            </div>
          </article>
        ))}
      </div>

      <div className="guided-bottom">
        <div>
          <b>Next: run a fresh analysis</b>
          <p>After adding client answers to the request, return to the top and select Analyse request.</p>
        </div>
        <button onClick={() => {
          document.querySelector('.input-card')?.scrollIntoView({
            behavior: 'smooth'
          });
        }}>
          Back to request ↑
        </button>
      </div>

      <p className="guided-note">
        Current analysis: {result.confirmed.length} confirmed ·
        {result.unclear.length} unclear ·
        {result.missing.length} missing. Review the Overview tab for current findings.
      </p>
    </div>
  );
}

function Stat({ icon: Icon, tone, label, value, note }) {
  return (
    <div className={`stat-card ${tone}`}>
      <div className="stat-top">
        <span>{label}</span>
        <Icon size={18} />
      </div>
      <div className="stat-value">{value}</div>
      <small>{note}</small>
    </div>
  );
}

function AnalysisPanel({ title, subtitle, tone, icon: Icon, items }) {
  return (
    <div className={`analysis-panel ${tone}`}>
      <div className="panel-head">
        <div className="panel-icon"><Icon size={17} /></div>
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        <b>{items.length}</b>
      </div>

      {items.length ? items.map((x, i) => (
        <div className="finding" key={i}>
          <span className="bullet" />
          <div>
            <b>{typeof x === 'string' ? x : x.text}</b>
            {typeof x === 'object' && x.reason && <small>{x.reason}</small>}
          </div>
        </div>
      )) : (
        <div className="none">No items identified in this category.</div>
      )}
    </div>
  );
}

function downloadBrief(text) {
  const blob = new Blob([text], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'briefready-project-brief.md';
  a.click();
  URL.revokeObjectURL(url);
}

createRoot(document.getElementById('root')).render(<App />);
