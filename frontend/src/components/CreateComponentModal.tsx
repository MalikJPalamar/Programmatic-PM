import { useState } from 'react';
import { X } from 'lucide-react';
import type { Agent, Component, Sprint } from '../types';
import { createComponent } from '../api/client';

interface Props {
  projectId: string;
  sprints: Sprint[];
  agents: Agent[];
  components: Component[];
  onClose: () => void;
  onCreated: () => void;
}

export default function CreateComponentModal({ projectId, sprints, agents, components, onClose, onCreated }: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isc, setIsc] = useState('');
  const [sprintId, setSprintId] = useState(sprints[0]?.id ?? '');
  const [agentIds, setAgentIds] = useState<string[]>([]);
  const [dependsOn, setDependsOn] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function toggleAgent(id: string) {
    setAgentIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  }

  function toggleDep(id: string) {
    setDependsOn(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  }

  async function submit() {
    if (!name.trim() || !isc.trim() || !sprintId) {
      setError('Name, Sprint, and Ideal State Condition are required.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await createComponent(projectId, {
        sprint_id: sprintId,
        name: name.trim(),
        description: description.trim(),
        ideal_state_condition: isc.trim(),
        agent_ids: agentIds,
        depends_on: dependsOn,
      });
      onCreated();
      onClose();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } };
      setError(err?.response?.data?.detail ?? 'Failed to create component');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-slate-700">
          <h2 className="text-white font-bold text-lg">New Component</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X size={20} /></button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="bg-red-950 border border-red-700 text-red-300 text-sm rounded-lg p-3">{error}</div>
          )}

          <div>
            <label className="block text-xs text-slate-400 font-semibold uppercase tracking-wide mb-1">Sprint *</label>
            <select
              className="w-full bg-slate-800 text-white text-sm rounded-lg px-3 py-2 border border-slate-600"
              value={sprintId}
              onChange={e => setSprintId(e.target.value)}
            >
              {sprints.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 font-semibold uppercase tracking-wide mb-1">Component Name *</label>
            <input
              className="w-full bg-slate-800 text-white text-sm rounded-lg px-3 py-2 border border-slate-600 placeholder-slate-500"
              placeholder="e.g. User Registration API"
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 font-semibold uppercase tracking-wide mb-1">Description</label>
            <textarea
              className="w-full bg-slate-800 text-white text-sm rounded-lg px-3 py-2 border border-slate-600 placeholder-slate-500 resize-none"
              placeholder="What does this component accomplish?"
              rows={2}
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 font-semibold uppercase tracking-wide mb-1">
              Ideal State Condition *
            </label>
            <div className="text-xs text-slate-500 mb-1">Binary, verifiable statement of "done". Must be unambiguous.</div>
            <textarea
              className="w-full bg-slate-800 text-emerald-300 text-sm rounded-lg px-3 py-2 border border-slate-600 placeholder-slate-500 resize-none italic"
              placeholder="e.g. POST /auth/register returns 201 with user object; duplicate email returns 409; all edge cases covered by tests."
              rows={3}
              value={isc}
              onChange={e => setIsc(e.target.value)}
            />
          </div>

          {agents.length > 0 && (
            <div>
              <label className="block text-xs text-slate-400 font-semibold uppercase tracking-wide mb-2">Assign Agents</label>
              <div className="flex flex-wrap gap-2">
                {agents.map(agent => (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() => toggleAgent(agent.id)}
                    className={`flex items-center gap-1 text-sm rounded-full px-3 py-1 font-medium border transition-all`}
                    style={agentIds.includes(agent.id)
                      ? { backgroundColor: agent.color + '33', color: agent.color, borderColor: agent.color }
                      : { backgroundColor: 'transparent', color: '#64748b', borderColor: '#334155' }
                    }
                  >
                    {agent.type === 'ai' ? '🤖' : '👤'} {agent.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {components.length > 0 && (
            <div>
              <label className="block text-xs text-slate-400 font-semibold uppercase tracking-wide mb-2">Dependencies</label>
              <div className="text-xs text-slate-500 mb-2">This component can only start when these are fulfilled.</div>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {components.map(c => (
                  <label key={c.id} className="flex items-center gap-2 cursor-pointer group">
                    <input
                      type="checkbox"
                      checked={dependsOn.includes(c.id)}
                      onChange={() => toggleDep(c.id)}
                      className="rounded"
                    />
                    <span className="text-sm text-slate-300 group-hover:text-white">{c.name}</span>
                    <span className="text-xs text-slate-500">({c.status})</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-3 p-5 border-t border-slate-700">
          <button
            onClick={submit}
            disabled={loading}
            className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2 rounded-lg disabled:opacity-50 transition-colors"
          >
            {loading ? 'Creating…' : 'Create Component'}
          </button>
          <button
            onClick={onClose}
            className="px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
