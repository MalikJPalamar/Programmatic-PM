import { useState, useEffect } from 'react';
import {
  Brain, Sparkles, GitBranch, AlertTriangle, CheckCircle2,
  ChevronDown, ChevronRight, Plus, RotateCw, History,
  TrendingUp, TrendingDown, Minus as MinusIcon, X,
} from 'lucide-react';
import type { CRDVersion, ChangeRequest, RiskItem } from '../api/client';
import {
  getCRDVersions, generateCRD, runBreakdown,
  getChangeRequests, submitChangeRequest,
  approveChangeRequest, rejectChangeRequest,
} from '../api/client';

interface Props {
  projectId: string;
  projectName: string;
  hasCRD: boolean;
  onRefresh: () => void;
}

const SEVERITY_COLOR: Record<string, string> = {
  low: 'text-slate-400 bg-slate-800',
  medium: 'text-amber-400 bg-amber-950',
  high: 'text-orange-400 bg-orange-950',
  critical: 'text-red-400 bg-red-950',
};

const REC_COLOR: Record<string, string> = {
  approve: 'text-emerald-400',
  approve_with_conditions: 'text-blue-400',
  reconsider: 'text-amber-400',
  reject: 'text-red-400',
};

const COST_ICON = {
  lower: <TrendingDown size={14} className="text-emerald-400" />,
  same: <MinusIcon size={14} className="text-slate-400" />,
  higher: <TrendingUp size={14} className="text-orange-400" />,
};

type ActiveTab = 'generate' | 'breakdown' | 'versions' | 'changes';

export default function CustodianPanel({ projectId, hasCRD, onRefresh }: Props) {
  const [tab, setTab] = useState<ActiveTab>(hasCRD ? 'breakdown' : 'generate');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Generate CRD
  const [goal, setGoal] = useState('');
  const [extraContext, setExtraContext] = useState('');
  const [genResult, setGenResult] = useState<{ outcome_statement: string; key_requirements: string[] } | null>(null);

  // Breakdown
  const [breakdownResult, setBreakdownResult] = useState<{
    sprints_created: number; components_created: number; agents_created: number;
  } | null>(null);

  // CRD Versions
  const [versions, setVersions] = useState<CRDVersion[]>([]);
  const [expandedVersion, setExpandedVersion] = useState<string | null>(null);

  // Change Requests
  const [changeRequests, setCRs] = useState<ChangeRequest[]>([]);
  const [crTitle, setCRTitle] = useState('');
  const [crDesc, setCRDesc] = useState('');
  const [showCRForm, setShowCRForm] = useState(false);
  const [expandedCR, setExpandedCR] = useState<string | null>(null);

  useEffect(() => {
    if (tab === 'versions') loadVersions();
    if (tab === 'changes') loadCRs();
  }, [tab]);

  async function loadVersions() {
    try {
      setVersions(await getCRDVersions(projectId));
    } catch { /* silent */ }
  }

  async function loadCRs() {
    try {
      setCRs(await getChangeRequests(projectId));
    } catch { /* silent */ }
  }

  function wrap(fn: () => Promise<void>) {
    return async () => {
      setLoading(true);
      setError('');
      setSuccess('');
      try {
        await fn();
      } catch (e: unknown) {
        const err = e as { response?: { data?: { detail?: string } }; message?: string };
        setError(err?.response?.data?.detail ?? err?.message ?? 'An error occurred');
      } finally {
        setLoading(false);
      }
    };
  }

  const doGenerateCRD = wrap(async () => {
    if (!goal.trim()) { setError('Goal is required'); return; }
    const result = await generateCRD(projectId, { goal: goal.trim(), extra_context: extraContext.trim() });
    setGenResult({ outcome_statement: result.outcome_statement, key_requirements: result.key_requirements });
    setSuccess('CRD generated and saved as version ' + result.version.version_number);
    onRefresh();
  });

  const doBreakdown = wrap(async () => {
    const result = await runBreakdown(projectId, { create_agents: true });
    setBreakdownResult({
      sprints_created: result.sprints_created,
      components_created: result.components_created,
      agents_created: result.agents_created,
    });
    setSuccess(`Created ${result.sprints_created} sprints, ${result.components_created} components, ${result.agents_created} agents`);
    onRefresh();
  });

  const doSubmitCR = wrap(async () => {
    if (!crTitle.trim()) { setError('Title is required'); return; }
    const cr = await submitChangeRequest(projectId, { title: crTitle.trim(), description: crDesc.trim() });
    setCRs(prev => [cr, ...prev]);
    setCRTitle('');
    setCRDesc('');
    setShowCRForm(false);
    setExpandedCR(cr.id);
    setSuccess('Change request analysed by CRD Custodian');
    onRefresh();
  });

  const TABS: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'generate', label: 'Generate CRD', icon: <Sparkles size={14} /> },
    { id: 'breakdown', label: 'Breakdown', icon: <Brain size={14} /> },
    { id: 'versions', label: 'History', icon: <History size={14} /> },
    { id: 'changes', label: 'Changes', icon: <GitBranch size={14} /> },
  ];

  return (
    <div className="flex flex-col h-full bg-slate-950">
      {/* Header */}
      <div className="bg-gradient-to-r from-violet-950 to-indigo-950 border-b border-violet-800 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-violet-700 flex items-center justify-center">
            <Brain size={18} className="text-violet-200" />
          </div>
          <div>
            <h2 className="text-white font-bold text-base">CRD Custodian</h2>
            <p className="text-violet-300 text-xs">Requirements architect · Version control · Impact analysis</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 bg-slate-900">
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold transition-colors border-b-2 ${
              tab === t.id
                ? 'border-violet-500 text-violet-300'
                : 'border-transparent text-slate-500 hover:text-slate-300'
            }`}
          >
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {/* Status messages */}
        {error && (
          <div className="bg-red-950 border border-red-800 text-red-300 text-sm rounded-lg p-3 flex items-start gap-2">
            <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
            <span>{error}</span>
            <button onClick={() => setError('')} className="ml-auto flex-shrink-0"><X size={12} /></button>
          </div>
        )}
        {success && (
          <div className="bg-emerald-950 border border-emerald-800 text-emerald-300 text-sm rounded-lg p-3 flex items-center gap-2">
            <CheckCircle2 size={14} />
            {success}
          </div>
        )}

        {/* ── Generate CRD ── */}
        {tab === 'generate' && (
          <div className="space-y-4">
            <div className="text-sm text-slate-400 leading-relaxed">
              The Custodian will reverse-engineer your project from the desired outcome and write a complete
              CRD in MDX format — with functional requirements, constraints, success metrics, and scope boundaries.
            </div>

            <div>
              <label className="block text-xs text-slate-400 font-semibold uppercase tracking-wide mb-1">
                Desired Outcome / Goal *
              </label>
              <textarea
                className="w-full bg-slate-800 text-white text-sm rounded-lg px-3 py-2.5 border border-slate-600 placeholder-slate-500 resize-none"
                placeholder="What does success look like when this project is complete? Be specific about the end state."
                rows={4}
                value={goal}
                onChange={e => setGoal(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 font-semibold uppercase tracking-wide mb-1">
                Extra Context (optional)
              </label>
              <textarea
                className="w-full bg-slate-800 text-white text-sm rounded-lg px-3 py-2.5 border border-slate-600 placeholder-slate-500 resize-none"
                placeholder="Tech constraints, team size, compliance requirements, existing systems, budget signals…"
                rows={3}
                value={extraContext}
                onChange={e => setExtraContext(e.target.value)}
              />
            </div>

            <button
              onClick={doGenerateCRD}
              disabled={loading || !goal.trim()}
              className="w-full flex items-center justify-center gap-2 bg-violet-700 hover:bg-violet-600 text-white font-semibold py-2.5 rounded-lg disabled:opacity-50 transition-colors"
            >
              {loading ? <RotateCw size={15} className="animate-spin" /> : <Sparkles size={15} />}
              {loading ? 'Custodian is writing…' : 'Generate CRD'}
            </button>

            {genResult && (
              <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 space-y-3">
                <div>
                  <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide mb-1">Outcome Statement</div>
                  <p className="text-emerald-300 text-sm italic">"{genResult.outcome_statement}"</p>
                </div>
                <div>
                  <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide mb-2">Key Requirements</div>
                  <ul className="space-y-1">
                    {genResult.key_requirements.map((r, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                        <span className="text-violet-400 font-mono text-xs mt-0.5">{String(i + 1).padStart(2, '0')}</span>
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="text-xs text-slate-500 text-center pt-1">
                  CRD saved → switch to History tab to view full MDX
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Breakdown ── */}
        {tab === 'breakdown' && (
          <div className="space-y-4">
            <div className="text-sm text-slate-400 leading-relaxed">
              The Custodian reads your CRD and breaks the project into{' '}
              <span className="text-white font-medium">Sprints</span> and{' '}
              <span className="text-white font-medium">Components</span>, writing an{' '}
              <span className="text-emerald-300 font-medium">Ideal State Condition</span> for each
              using TDD-first thinking — the ISC is the passing test, written before implementation begins.
            </div>

            {!hasCRD && (
              <div className="bg-amber-950 border border-amber-800 rounded-lg p-3 text-amber-300 text-sm flex items-center gap-2">
                <AlertTriangle size={14} />
                No CRD yet. Generate one first using the Generate CRD tab.
              </div>
            )}

            <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 space-y-2 text-xs text-slate-400">
              <div className="font-semibold text-slate-300 text-sm mb-2">What the Custodian does</div>
              <div className="flex items-start gap-2">
                <span className="text-violet-400 mt-0.5">1.</span>
                Reverse-engineers from the outcome to find the minimum necessary components
              </div>
              <div className="flex items-start gap-2">
                <span className="text-violet-400 mt-0.5">2.</span>
                Groups components into sequential Sprint phases
              </div>
              <div className="flex items-start gap-2">
                <span className="text-violet-400 mt-0.5">3.</span>
                Writes each ISC as: GIVEN [context] WHEN [action] THEN [measurable result]
              </div>
              <div className="flex items-start gap-2">
                <span className="text-violet-400 mt-0.5">4.</span>
                Maps dependencies — no component can start until its upstream is fulfilled
              </div>
              <div className="flex items-start gap-2">
                <span className="text-violet-400 mt-0.5">5.</span>
                Suggests Human or AI agent types per component
              </div>
            </div>

            <button
              onClick={doBreakdown}
              disabled={loading || !hasCRD}
              className="w-full flex items-center justify-center gap-2 bg-violet-700 hover:bg-violet-600 text-white font-semibold py-2.5 rounded-lg disabled:opacity-50 transition-colors"
            >
              {loading ? <RotateCw size={15} className="animate-spin" /> : <Brain size={15} />}
              {loading ? 'Custodian is decomposing…' : 'Break Down Project'}
            </button>

            {breakdownResult && (
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Sprints', value: breakdownResult.sprints_created, color: 'text-blue-400' },
                  { label: 'Components', value: breakdownResult.components_created, color: 'text-violet-400' },
                  { label: 'Agents', value: breakdownResult.agents_created, color: 'text-emerald-400' },
                ].map(stat => (
                  <div key={stat.label} className="bg-slate-900 border border-slate-700 rounded-xl p-3 text-center">
                    <div className={`text-2xl font-bold ${stat.color}`}>{stat.value}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{stat.label}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── CRD Version History ── */}
        {tab === 'versions' && (
          <div className="space-y-3">
            {versions.length === 0 && (
              <div className="text-slate-500 text-center py-8 text-sm">
                No CRD versions yet. Generate your first CRD to start tracking history.
              </div>
            )}
            {versions.map(v => (
              <div key={v.id} className="bg-slate-900 border border-slate-700 rounded-xl overflow-hidden">
                <button
                  className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-800 transition-colors"
                  onClick={() => setExpandedVersion(expandedVersion === v.id ? null : v.id)}
                >
                  <div className="flex items-center gap-3">
                    <span className="bg-violet-900 text-violet-300 text-xs font-mono font-bold px-2 py-0.5 rounded">
                      v{v.version_number}
                    </span>
                    <span className="text-white text-sm font-medium">{v.change_summary}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span>{v.authored_by}</span>
                    <span>{new Date(v.created_at).toLocaleDateString()}</span>
                    {expandedVersion === v.id ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </div>
                </button>
                {expandedVersion === v.id && (
                  <div className="border-t border-slate-700 p-4">
                    <pre className="text-xs text-slate-300 whitespace-pre-wrap font-mono leading-relaxed max-h-96 overflow-y-auto">
                      {v.content}
                    </pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ── Change Requests ── */}
        {tab === 'changes' && (
          <div className="space-y-4">
            <div className="text-sm text-slate-400 leading-relaxed">
              Propose a change to the CRD. The Custodian analyses impact across cost, timeline, tooling,
              risk, and required agents — then produces an updated CRD version if approved.
            </div>

            <button
              onClick={() => setShowCRForm(!showCRForm)}
              className="flex items-center gap-1.5 text-sm text-violet-400 hover:text-violet-300 font-semibold"
            >
              <Plus size={14} /> Propose Change
            </button>

            {showCRForm && (
              <div className="bg-slate-900 border border-violet-800 rounded-xl p-4 space-y-3">
                <h3 className="text-white font-semibold text-sm">New Change Request</h3>
                <input
                  className="w-full bg-slate-800 text-white text-sm rounded-lg px-3 py-2 border border-slate-600 placeholder-slate-500"
                  placeholder="Change title (e.g. Add OAuth2 social login)"
                  value={crTitle}
                  onChange={e => setCRTitle(e.target.value)}
                />
                <textarea
                  className="w-full bg-slate-800 text-white text-sm rounded-lg px-3 py-2 border border-slate-600 placeholder-slate-500 resize-none"
                  placeholder="Describe the proposed change and why it is needed…"
                  rows={4}
                  value={crDesc}
                  onChange={e => setCRDesc(e.target.value)}
                />
                <div className="flex gap-2">
                  <button
                    onClick={doSubmitCR}
                    disabled={loading || !crTitle.trim()}
                    className="flex-1 flex items-center justify-center gap-2 bg-violet-700 hover:bg-violet-600 text-white text-sm font-semibold py-2 rounded-lg disabled:opacity-50"
                  >
                    {loading ? <RotateCw size={13} className="animate-spin" /> : <Brain size={13} />}
                    {loading ? 'Analysing…' : 'Submit & Analyse'}
                  </button>
                  <button
                    onClick={() => setShowCRForm(false)}
                    className="px-4 bg-slate-800 text-slate-400 text-sm rounded-lg"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {changeRequests.length === 0 && !showCRForm && (
              <div className="text-slate-500 text-center py-6 text-sm">No change requests yet.</div>
            )}

            <div className="space-y-3">
              {changeRequests.map(cr => {
                const recMatch = cr.custodian_recommendation.match(/^\[(.*?)\]/);
                const rec = recMatch ? recMatch[1].toLowerCase() : '';
                const rationale = cr.custodian_recommendation.replace(/^\[.*?\]\s*/, '');
                const isExpanded = expandedCR === cr.id;

                return (
                  <div key={cr.id} className="bg-slate-900 border border-slate-700 rounded-xl overflow-hidden">
                    <button
                      className="w-full flex items-start justify-between px-4 py-3 hover:bg-slate-800 transition-colors text-left"
                      onClick={() => setExpandedCR(isExpanded ? null : cr.id)}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <span className={`text-xs font-bold uppercase ${
                            cr.status === 'approved' ? 'text-emerald-400' :
                            cr.status === 'rejected' ? 'text-red-400' :
                            cr.status === 'analyzed' ? 'text-blue-400' : 'text-slate-400'
                          }`}>{cr.status}</span>
                          <span className="text-white text-sm font-medium">{cr.title}</span>
                        </div>
                        <div className="text-xs text-slate-500">{new Date(cr.created_at).toLocaleString()}</div>
                      </div>
                      <div className="flex items-center gap-2 ml-3 flex-shrink-0">
                        {cr.impact_cost !== 'same' && (
                          <span>{COST_ICON[cr.impact_cost as keyof typeof COST_ICON]}</span>
                        )}
                        {cr.impact_timeline_days != null && cr.impact_timeline_days !== 0 && (
                          <span className={`text-xs font-mono ${cr.impact_timeline_days > 0 ? 'text-orange-400' : 'text-emerald-400'}`}>
                            {cr.impact_timeline_days > 0 ? '+' : ''}{cr.impact_timeline_days}d
                          </span>
                        )}
                        {isExpanded ? <ChevronDown size={14} className="text-slate-500" /> : <ChevronRight size={14} className="text-slate-500" />}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-slate-700 p-4 space-y-4">
                        {/* Recommendation banner */}
                        {rec && (
                          <div className={`text-sm font-semibold ${REC_COLOR[rec] ?? 'text-slate-400'}`}>
                            Custodian: {rec.replace(/_/g, ' ').toUpperCase()}
                          </div>
                        )}
                        {rationale && <p className="text-slate-300 text-sm">{rationale}</p>}

                        {/* Impact grid */}
                        <div className="grid grid-cols-2 gap-3">
                          <div className="bg-slate-800 rounded-lg p-3">
                            <div className="text-xs text-slate-500 font-semibold uppercase mb-1">Cost Impact</div>
                            <div className="flex items-center gap-1.5">
                              {COST_ICON[cr.impact_cost as keyof typeof COST_ICON]}
                              <span className="text-white text-sm capitalize">{cr.impact_cost}</span>
                            </div>
                            {cr.impact_cost_explanation && (
                              <p className="text-xs text-slate-400 mt-1">{cr.impact_cost_explanation}</p>
                            )}
                          </div>
                          <div className="bg-slate-800 rounded-lg p-3">
                            <div className="text-xs text-slate-500 font-semibold uppercase mb-1">Timeline</div>
                            <div className={`text-sm font-mono font-bold ${
                              (cr.impact_timeline_days ?? 0) > 0 ? 'text-orange-400' :
                              (cr.impact_timeline_days ?? 0) < 0 ? 'text-emerald-400' : 'text-slate-400'
                            }`}>
                              {cr.impact_timeline_days == null || cr.impact_timeline_days === 0
                                ? 'No change'
                                : `${cr.impact_timeline_days > 0 ? '+' : ''}${cr.impact_timeline_days} days`}
                            </div>
                            {cr.impact_timeline_explanation && (
                              <p className="text-xs text-slate-400 mt-1">{cr.impact_timeline_explanation}</p>
                            )}
                          </div>
                        </div>

                        {/* Risks */}
                        {cr.impact_risks.length > 0 && (
                          <div>
                            <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide mb-2">Risks</div>
                            <div className="space-y-1.5">
                              {cr.impact_risks.map((r: RiskItem, i: number) => (
                                <div key={i} className="flex items-start gap-2">
                                  <span className={`text-xs rounded px-1.5 py-0.5 flex-shrink-0 font-semibold ${SEVERITY_COLOR[r.severity]}`}>
                                    {r.severity}
                                  </span>
                                  <span className="text-sm text-slate-300">{r.risk}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Tooling */}
                        {cr.impact_tooling.length > 0 && (
                          <div>
                            <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide mb-2">New Tooling Required</div>
                            <div className="flex flex-wrap gap-2">
                              {cr.impact_tooling.map((t: string, i: number) => (
                                <span key={i} className="bg-slate-800 border border-slate-600 text-slate-300 text-xs rounded-full px-3 py-1">
                                  {t}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Components affected */}
                        {cr.impact_components_affected.length > 0 && (
                          <div>
                            <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide mb-2">Components to Re-open</div>
                            <div className="flex flex-wrap gap-2">
                              {cr.impact_components_affected.map((c: string, i: number) => (
                                <span key={i} className="bg-orange-950 border border-orange-800 text-orange-300 text-xs rounded-full px-3 py-1">
                                  {c}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Agents needed */}
                        {cr.impact_agents_needed.length > 0 && (
                          <div>
                            <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide mb-2">Agents Needed</div>
                            <div className="space-y-1">
                              {cr.impact_agents_needed.map((a, i: number) => (
                                <div key={i} className="flex items-center gap-2 text-xs text-slate-300">
                                  <span>{a.type === 'ai' ? '🤖' : '👤'}</span>
                                  <span className="font-medium">{a.skill}</span>
                                  {a.reason && <span className="text-slate-500">— {a.reason}</span>}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Actions */}
                        {cr.status === 'analyzed' && (
                          <div className="flex gap-2 pt-2 border-t border-slate-700">
                            <button
                              onClick={() => approveChangeRequest(projectId, cr.id).then(() => { loadCRs(); onRefresh(); })}
                              className="flex items-center gap-1.5 bg-emerald-800 hover:bg-emerald-700 text-emerald-200 text-xs font-semibold px-3 py-1.5 rounded-lg"
                            >
                              <CheckCircle2 size={12} /> Approve
                            </button>
                            <button
                              onClick={() => rejectChangeRequest(projectId, cr.id).then(() => loadCRs())}
                              className="flex items-center gap-1.5 bg-red-950 hover:bg-red-900 text-red-300 text-xs font-semibold px-3 py-1.5 rounded-lg"
                            >
                              <X size={12} /> Reject
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
