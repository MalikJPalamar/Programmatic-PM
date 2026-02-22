import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, FolderOpen, CheckCircle2, BarChart3, Trash2 } from 'lucide-react';
import type { ProjectSummary } from '../types';
import { getProjects, createProject, deleteProject } from '../api/client';

export default function Dashboard() {
  const nav = useNavigate();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  async function load() {
    setLoading(true);
    try {
      setProjects(await getProjects());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function create() {
    if (!name.trim()) return;
    setCreating(true);
    try {
      const p = await createProject({ name: name.trim(), description: description.trim() });
      nav(`/projects/${p.id}`);
    } finally {
      setCreating(false);
    }
  }

  async function remove(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm('Delete this project and all its data?')) return;
    await deleteProject(id);
    load();
  }

  const STATUS_COLOR: Record<string, string> = {
    active: 'text-blue-400 bg-blue-950 border-blue-800',
    completed: 'text-emerald-400 bg-emerald-950 border-emerald-800',
    on_hold: 'text-amber-400 bg-amber-950 border-amber-800',
  };

  return (
    <div className="min-h-screen bg-slate-950 p-8">
      <div className="max-w-5xl mx-auto">
        {/* Title */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-1">Programmatic PM</h1>
          <p className="text-slate-400 text-sm">Smart-contract project management — every task is a fulfillable contract</p>
        </div>

        {/* Legend */}
        <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 mb-6 flex flex-wrap gap-4 text-xs text-slate-400">
          <span className="font-semibold text-slate-300 mr-2">Edge states:</span>
          <span className="flex items-center gap-1.5"><span className="w-8 h-0.5 bg-emerald-400 inline-block"></span> Fulfilled</span>
          <span className="flex items-center gap-1.5"><span className="w-8 h-0.5 bg-blue-400 inline-block border-dashed border-t border-blue-400"></span> In Progress</span>
          <span className="flex items-center gap-1.5"><span className="w-8 h-0.5 bg-red-400 inline-block"></span> Blocked</span>
          <span className="flex items-center gap-1.5"><span className="w-8 h-0.5 bg-slate-500 inline-block"></span> Pending</span>
        </div>

        {/* New project */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-white">Projects</h2>
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
          >
            <Plus size={16} />
            New Project
          </button>
        </div>

        {showForm && (
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 mb-6 space-y-3">
            <h3 className="text-white font-semibold">New Project</h3>
            <input
              className="w-full bg-slate-800 text-white rounded-lg px-3 py-2 border border-slate-600 placeholder-slate-500"
              placeholder="Project name"
              value={name}
              onChange={e => setName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && create()}
            />
            <input
              className="w-full bg-slate-800 text-white rounded-lg px-3 py-2 border border-slate-600 placeholder-slate-500"
              placeholder="Description (optional)"
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
            <div className="flex gap-3">
              <button
                onClick={create}
                disabled={creating || !name.trim()}
                className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-5 py-2 rounded-lg disabled:opacity-50"
              >
                {creating ? 'Creating…' : 'Create'}
              </button>
              <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-white px-4">Cancel</button>
            </div>
          </div>
        )}

        {/* Project list */}
        {loading ? (
          <div className="text-slate-500 text-center py-12">Loading…</div>
        ) : projects.length === 0 ? (
          <div className="text-center py-16 text-slate-500">
            <FolderOpen size={40} className="mx-auto mb-3 opacity-30" />
            <p>No projects yet. Create one to get started.</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {projects.map(p => {
              const pct = p.component_count > 0
                ? Math.round((p.fulfilled_count / p.component_count) * 100)
                : 0;
              return (
                <div
                  key={p.id}
                  onClick={() => nav(`/projects/${p.id}`)}
                  className="bg-slate-900 border border-slate-700 hover:border-slate-500 rounded-xl p-5 cursor-pointer transition-all hover:shadow-lg group"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="text-white font-semibold text-lg group-hover:text-blue-300 transition-colors">
                          {p.name}
                        </h3>
                        <span className={`text-xs rounded-full px-2 py-0.5 border font-semibold ${STATUS_COLOR[p.status]}`}>
                          {p.status.replace('_', ' ')}
                        </span>
                      </div>
                      {p.description && (
                        <p className="text-slate-400 text-sm mb-3 truncate">{p.description}</p>
                      )}

                      {/* Progress bar */}
                      {p.component_count > 0 && (
                        <div className="mb-3">
                          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                            <span>{p.fulfilled_count}/{p.component_count} contracts fulfilled</span>
                            <span className={pct === 100 ? 'text-emerald-400 font-semibold' : ''}>{pct}%</span>
                          </div>
                          <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${pct === 100 ? 'bg-emerald-400' : 'bg-blue-500'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="flex items-center gap-4 text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          <BarChart3 size={12} />
                          {p.sprint_count} sprint{p.sprint_count !== 1 ? 's' : ''}
                        </span>
                        <span className="flex items-center gap-1">
                          <CheckCircle2 size={12} />
                          {p.component_count} component{p.component_count !== 1 ? 's' : ''}
                        </span>
                        <span>{new Date(p.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <button
                      onClick={e => remove(p.id, e)}
                      className="opacity-0 group-hover:opacity-100 text-slate-600 hover:text-red-400 transition-all"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
