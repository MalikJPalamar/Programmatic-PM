import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, RefreshCw, BookOpen } from 'lucide-react';
import { ReactFlowProvider } from '@xyflow/react';
import type { Agent, Component, Project } from '../types';
import { getProject, getComponents, getAgents, createSprint, createAgent } from '../api/client';
import ProjectGraph from '../components/ProjectGraph';
import ComponentPanel from '../components/ComponentPanel';
import CreateComponentModal from '../components/CreateComponentModal';
import CustodianPanel from '../components/CustodianPanel';

type Tab = 'graph' | 'crd' | 'agents' | 'custodian';

export default function ProjectView() {
  const { projectId } = useParams<{ projectId: string }>();
  const nav = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [components, setComponents] = useState<Component[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedComponent, setSelectedComponent] = useState<Component | null>(null);
  const [tab, setTab] = useState<Tab>('graph');
  const [loading, setLoading] = useState(true);
  const [showCreateComponent, setShowCreateComponent] = useState(false);
  const [showAddSprint, setShowAddSprint] = useState(false);
  const [sprintName, setSprintName] = useState('');
  const [showAddAgent, setShowAddAgent] = useState(false);
  const [agentName, setAgentName] = useState('');
  const [agentType, setAgentType] = useState<'human' | 'ai'>('human');
  const [agentColor, setAgentColor] = useState('#6366f1');

  const load = useCallback(async () => {
    if (!projectId) return;
    try {
      const [proj, comps, ags] = await Promise.all([
        getProject(projectId),
        getComponents(projectId),
        getAgents(),
      ]);
      setProject(proj);
      setComponents(comps);
      setAgents(ags);
      // Refresh selected component from latest data
      if (selectedComponent) {
        const updated = comps.find(c => c.id === selectedComponent.id);
        if (updated) setSelectedComponent(updated);
      }
    } finally {
      setLoading(false);
    }
  }, [projectId, selectedComponent?.id]);

  useEffect(() => { load(); }, [projectId]);

  async function addSprint() {
    if (!sprintName.trim() || !projectId) return;
    const order = (project?.sprints.length ?? 0);
    await createSprint(projectId, { name: sprintName.trim(), order });
    setSprintName('');
    setShowAddSprint(false);
    load();
  }

  async function addAgent() {
    if (!agentName.trim()) return;
    await createAgent({ name: agentName.trim(), type: agentType, color: agentColor });
    setAgentName('');
    setShowAddAgent(false);
    load();
  }

  if (loading || !project) {
    return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-500">Loading…</div>;
  }

  const totalComponents = components.length;
  const fulfilledComponents = components.filter(c => c.status === 'fulfilled').length;
  const blockedComponents = components.filter(c => c.status === 'blocked').length;
  const pct = totalComponents > 0 ? Math.round((fulfilledComponents / totalComponents) * 100) : 0;

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      {/* Top nav */}
      <div className="bg-slate-900 border-b border-slate-700 px-6 py-3 flex items-center gap-4 flex-shrink-0">
        <button onClick={() => nav('/')} className="text-slate-400 hover:text-white flex items-center gap-1 text-sm">
          <ArrowLeft size={16} /> Projects
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-white font-bold truncate">{project.name}</h1>
        </div>

        {/* Progress pill */}
        <div className="flex items-center gap-2 bg-slate-800 rounded-lg px-3 py-1.5 text-xs">
          <div className="w-20 h-1.5 bg-slate-700 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${pct === 100 ? 'bg-emerald-400' : 'bg-blue-500'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-slate-300 font-semibold">{pct}%</span>
          {blockedComponents > 0 && (
            <span className="text-red-400 font-semibold">{blockedComponents} blocked</span>
          )}
        </div>

        <button onClick={() => load()} className="text-slate-400 hover:text-white" title="Refresh">
          <RefreshCw size={16} />
        </button>

        {/* Tabs */}
        <div className="flex bg-slate-800 rounded-lg overflow-hidden text-sm">
          {(['graph', 'crd', 'agents', 'custodian'] as Tab[]).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-1.5 font-medium transition-colors capitalize ${
                tab === t
                  ? t === 'custodian' ? 'bg-violet-700 text-white' : 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t === 'crd' ? 'CRD' : t === 'custodian' ? '🧠 Custodian' : t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {tab === 'graph' && (
          <button
            onClick={() => setShowCreateComponent(true)}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold px-3 py-1.5 rounded-lg transition-colors"
          >
            <Plus size={14} /> Component
          </button>
        )}
      </div>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {tab === 'graph' && (
          <>
            <div className="flex-1 overflow-hidden">
              {project.sprints.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-4">
                  <p>No sprints yet. Add a sprint to get started.</p>
                  <button
                    onClick={() => setShowAddSprint(true)}
                    className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm px-4 py-2 rounded-lg border border-slate-600"
                  >
                    <Plus size={14} /> Add Sprint
                  </button>
                </div>
              ) : (
                <ReactFlowProvider key={components.map(c => `${c.id}:${c.status}`).join('|')}>
                  <ProjectGraph
                    projectId={project.id}
                    sprints={project.sprints}
                    components={components}
                    onSelectComponent={c => setSelectedComponent(c)}
                    onRefresh={load}
                  />
                </ReactFlowProvider>
              )}
            </div>

            {/* Sprint sidebar */}
            <div className="w-48 bg-slate-900 border-l border-slate-700 flex flex-col p-3 flex-shrink-0">
              <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide mb-2">Sprints</div>
              {project.sprints.map(s => (
                <div key={s.id} className="text-sm text-slate-300 py-1.5 px-2 rounded hover:bg-slate-800 truncate">
                  {s.name}
                </div>
              ))}
              {showAddSprint ? (
                <div className="mt-2 space-y-2">
                  <input
                    className="w-full bg-slate-800 text-white text-xs rounded px-2 py-1.5 border border-slate-600 placeholder-slate-600"
                    placeholder="Sprint name"
                    value={sprintName}
                    onChange={e => setSprintName(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && addSprint()}
                    autoFocus
                  />
                  <div className="flex gap-1">
                    <button onClick={addSprint} className="flex-1 bg-blue-700 text-white text-xs py-1 rounded">Add</button>
                    <button onClick={() => setShowAddSprint(false)} className="px-2 bg-slate-700 text-slate-400 text-xs rounded">✕</button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowAddSprint(true)}
                  className="mt-2 flex items-center gap-1 text-xs text-slate-500 hover:text-slate-300 px-2 py-1"
                >
                  <Plus size={12} /> Add Sprint
                </button>
              )}
            </div>

            {/* Component detail panel */}
            {selectedComponent && (
              <ComponentPanel
                component={selectedComponent}
                onClose={() => setSelectedComponent(null)}
                onRefresh={load}
              />
            )}
          </>
        )}

        {tab === 'crd' && (
          <div className="flex-1 overflow-y-auto p-8">
            <div className="max-w-3xl mx-auto">
              <div className="flex items-center gap-2 mb-4">
                <BookOpen size={18} className="text-blue-400" />
                <h2 className="text-white font-bold text-xl">Critical Requirements Document</h2>
              </div>
              {project.crd_content ? (
                <pre className="bg-slate-900 border border-slate-700 rounded-xl p-6 text-slate-300 text-sm leading-relaxed whitespace-pre-wrap font-mono">
                  {project.crd_content}
                </pre>
              ) : (
                <div className="text-slate-500 italic">No CRD content yet. Edit the project to add it.</div>
              )}
            </div>
          </div>
        )}

        {tab === 'agents' && (
          <div className="flex-1 overflow-y-auto p-8">
            <div className="max-w-2xl mx-auto">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-white font-bold text-xl">Agents</h2>
                <button
                  onClick={() => setShowAddAgent(!showAddAgent)}
                  className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold px-3 py-1.5 rounded-lg"
                >
                  <Plus size={14} /> Add Agent
                </button>
              </div>

              {showAddAgent && (
                <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 mb-4 space-y-3">
                  <input
                    className="w-full bg-slate-800 text-white text-sm rounded-lg px-3 py-2 border border-slate-600 placeholder-slate-500"
                    placeholder="Agent name"
                    value={agentName}
                    onChange={e => setAgentName(e.target.value)}
                  />
                  <div className="flex gap-3">
                    <select
                      className="flex-1 bg-slate-800 text-white text-sm rounded-lg px-3 py-2 border border-slate-600"
                      value={agentType}
                      onChange={e => setAgentType(e.target.value as 'human' | 'ai')}
                    >
                      <option value="human">Human</option>
                      <option value="ai">AI</option>
                    </select>
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-slate-400">Color</label>
                      <input
                        type="color"
                        value={agentColor}
                        onChange={e => setAgentColor(e.target.value)}
                        className="w-8 h-8 rounded cursor-pointer bg-transparent border-0"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={addAgent} className="flex-1 bg-blue-600 hover:bg-blue-500 text-white text-sm py-2 rounded-lg font-medium">
                      Add Agent
                    </button>
                    <button onClick={() => setShowAddAgent(false)} className="px-4 bg-slate-800 text-slate-400 rounded-lg">Cancel</button>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {agents.map(agent => (
                  <div key={agent.id} className="bg-slate-900 border border-slate-700 rounded-xl p-4 flex items-center gap-4">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold flex-shrink-0"
                      style={{ backgroundColor: agent.color + '33', color: agent.color, border: `2px solid ${agent.color}` }}
                    >
                      {agent.type === 'ai' ? '🤖' : agent.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1">
                      <div className="text-white font-semibold">{agent.name}</div>
                      <div className="text-slate-400 text-sm capitalize">{agent.type} agent</div>
                    </div>
                    <div className="text-xs text-slate-600 font-mono">{agent.id.slice(0, 8)}</div>
                  </div>
                ))}
                {agents.length === 0 && (
                  <div className="text-slate-500 text-center py-8">No agents yet.</div>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'custodian' && (
          <div className="flex-1 overflow-hidden">
            <CustodianPanel
              projectId={project.id}
              projectName={project.name}
              hasCRD={!!project.crd_content}
              onRefresh={load}
            />
          </div>
        )}
      </div>

      {showCreateComponent && (
        <CreateComponentModal
          projectId={project.id}
          sprints={project.sprints}
          agents={agents}
          components={components}
          onClose={() => setShowCreateComponent(false)}
          onCreated={load}
        />
      )}
    </div>
  );
}
