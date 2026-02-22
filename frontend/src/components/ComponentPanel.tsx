import { useState } from 'react';
import { X, CheckCircle2, AlertCircle, Clock, Minus, Plus } from 'lucide-react';
import type { Component, ComponentStatus, TicketSeverity } from '../types';
import { updateComponentStatus, createTicket, resolveTicket } from '../api/client';

interface Props {
  component: Component;
  onClose: () => void;
  onRefresh: () => void;
}

const STATUS_CONFIG = {
  pending: { label: 'Pending', color: 'text-slate-400', bg: 'bg-slate-800', icon: Minus },
  in_progress: { label: 'In Progress', color: 'text-blue-400', bg: 'bg-blue-950', icon: Clock },
  blocked: { label: 'Blocked', color: 'text-red-400', bg: 'bg-red-950', icon: AlertCircle },
  fulfilled: { label: 'Fulfilled', color: 'text-emerald-400', bg: 'bg-emerald-950', icon: CheckCircle2 },
};

const SEVERITY_COLOR: Record<TicketSeverity, string> = {
  low: 'bg-slate-700 text-slate-300',
  medium: 'bg-amber-900 text-amber-300',
  high: 'bg-orange-900 text-orange-300',
  critical: 'bg-red-900 text-red-300',
};

const TRANSITIONS: Record<ComponentStatus, ComponentStatus[]> = {
  pending: ['in_progress'],
  in_progress: ['fulfilled', 'blocked'],
  blocked: ['in_progress'],
  fulfilled: [],
};

export default function ComponentPanel({ component, onClose, onRefresh }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showTicketForm, setShowTicketForm] = useState(false);
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');
  const [ticketSeverity, setTicketSeverity] = useState<TicketSeverity>('medium');

  const cfg = STATUS_CONFIG[component.status];
  const Icon = cfg.icon;

  async function changeStatus(newStatus: ComponentStatus) {
    setLoading(true);
    setError('');
    try {
      await updateComponentStatus(component.project_id, component.id, newStatus);
      onRefresh();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } };
      setError(err?.response?.data?.detail ?? 'Failed to update status');
    } finally {
      setLoading(false);
    }
  }

  async function submitTicket() {
    if (!ticketTitle.trim()) return;
    setLoading(true);
    setError('');
    try {
      await createTicket(component.id, { title: ticketTitle, description: ticketDesc, severity: ticketSeverity });
      setShowTicketForm(false);
      setTicketTitle('');
      setTicketDesc('');
      onRefresh();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } };
      setError(err?.response?.data?.detail ?? 'Failed to create ticket');
    } finally {
      setLoading(false);
    }
  }

  async function doResolve(ticketId: string) {
    setLoading(true);
    try {
      await resolveTicket(component.id, ticketId);
      onRefresh();
    } finally {
      setLoading(false);
    }
  }

  const transitions = TRANSITIONS[component.status];
  const openTickets = component.tickets.filter(t => t.status === 'open');
  const resolvedTickets = component.tickets.filter(t => t.status === 'resolved');

  return (
    <div className="w-96 bg-slate-900 border-l border-slate-700 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className={`p-4 border-b border-slate-700 ${cfg.bg}`}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className={`flex items-center gap-2 text-sm font-semibold mb-1 ${cfg.color}`}>
              <Icon size={14} />
              {cfg.label}
            </div>
            <h2 className="text-white font-bold text-base leading-tight">{component.name}</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white flex-shrink-0 mt-1">
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {error && (
          <div className="bg-red-950 border border-red-700 text-red-300 text-sm rounded-lg p-3">
            {error}
          </div>
        )}

        {/* Description */}
        {component.description && (
          <div>
            <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide mb-1">Description</div>
            <p className="text-slate-300 text-sm">{component.description}</p>
          </div>
        )}

        {/* Ideal State Condition */}
        <div>
          <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide mb-1">Ideal State Condition</div>
          <div className="bg-slate-800 border border-slate-600 rounded-lg p-3 text-sm text-emerald-300 italic">
            "{component.ideal_state_condition}"
          </div>
        </div>

        {/* Complexity + First Principles Rationale */}
        {(component.complexity || component.first_principles_rationale) && (
          <div className="space-y-2">
            {component.complexity && (
              <div className="flex items-center gap-2">
                <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide">Complexity</div>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  component.complexity === 'high' ? 'bg-red-900 text-red-300' :
                  component.complexity === 'medium' ? 'bg-amber-900 text-amber-300' :
                  'bg-slate-700 text-slate-300'
                }`}>
                  {component.complexity}
                </span>
              </div>
            )}
            {component.first_principles_rationale && (
              <div>
                <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide mb-1">Why This Exists</div>
                <p className="text-slate-400 text-xs leading-relaxed">{component.first_principles_rationale}</p>
              </div>
            )}
          </div>
        )}

        {/* Agents */}
        {component.agents.length > 0 && (
          <div>
            <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide mb-2">Assigned Agents</div>
            <div className="flex flex-wrap gap-2">
              {component.agents.map(agent => (
                <span
                  key={agent.id}
                  className="flex items-center gap-1 text-sm rounded-full px-3 py-1 font-medium"
                  style={{ backgroundColor: agent.color + '22', color: agent.color, border: `1px solid ${agent.color}44` }}
                >
                  {agent.type === 'ai' ? '🤖' : '👤'} {agent.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Dependencies */}
        {component.depends_on.length > 0 && (
          <div>
            <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide mb-1">
              Dependencies ({component.depends_on.length})
            </div>
            <div className="text-xs text-slate-400">
              {component.depends_on.length} upstream component{component.depends_on.length !== 1 ? 's' : ''} must be fulfilled first
            </div>
          </div>
        )}

        {/* Status transitions */}
        {transitions.length > 0 && (
          <div>
            <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide mb-2">Change Status</div>
            <div className="flex flex-wrap gap-2">
              {transitions.map(s => {
                const c = STATUS_CONFIG[s];
                const Ic = c.icon;
                return (
                  <button
                    key={s}
                    onClick={() => changeStatus(s)}
                    disabled={loading}
                    className={`flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg font-medium border transition-all disabled:opacity-50 ${c.color} ${c.bg} border-current hover:opacity-80`}
                  >
                    <Ic size={12} />
                    Mark {c.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tickets */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide">
              Tickets ({openTickets.length} open)
            </div>
            <button
              onClick={() => setShowTicketForm(!showTicketForm)}
              className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 font-medium"
            >
              <Plus size={12} />
              Add Blocker
            </button>
          </div>

          {showTicketForm && (
            <div className="bg-slate-800 border border-red-800 rounded-lg p-3 mb-3 space-y-2">
              <input
                className="w-full bg-slate-700 text-white text-sm rounded px-2 py-1.5 border border-slate-600 placeholder-slate-500"
                placeholder="Ticket title (what's blocking?)"
                value={ticketTitle}
                onChange={e => setTicketTitle(e.target.value)}
              />
              <textarea
                className="w-full bg-slate-700 text-white text-sm rounded px-2 py-1.5 border border-slate-600 placeholder-slate-500 resize-none"
                placeholder="Description (optional)"
                rows={2}
                value={ticketDesc}
                onChange={e => setTicketDesc(e.target.value)}
              />
              <select
                className="w-full bg-slate-700 text-white text-sm rounded px-2 py-1.5 border border-slate-600"
                value={ticketSeverity}
                onChange={e => setTicketSeverity(e.target.value as TicketSeverity)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
              <div className="flex gap-2">
                <button
                  onClick={submitTicket}
                  disabled={loading || !ticketTitle.trim()}
                  className="flex-1 bg-red-700 hover:bg-red-600 text-white text-sm py-1.5 rounded font-medium disabled:opacity-50"
                >
                  Create Ticket
                </button>
                <button
                  onClick={() => setShowTicketForm(false)}
                  className="px-3 bg-slate-700 hover:bg-slate-600 text-slate-300 text-sm rounded"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {openTickets.length === 0 && !showTicketForm && (
            <div className="text-xs text-slate-500 italic">No open tickets</div>
          )}

          <div className="space-y-2">
            {openTickets.map(ticket => (
              <div key={ticket.id} className="bg-red-950 border border-red-800 rounded-lg p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-xs rounded px-1.5 py-0.5 font-semibold ${SEVERITY_COLOR[ticket.severity]}`}>
                        {ticket.severity}
                      </span>
                      <span className="text-white text-sm font-medium">{ticket.title}</span>
                    </div>
                    {ticket.description && (
                      <p className="text-red-300 text-xs">{ticket.description}</p>
                    )}
                  </div>
                  <button
                    onClick={() => doResolve(ticket.id)}
                    disabled={loading}
                    className="flex-shrink-0 text-emerald-400 hover:text-emerald-300 disabled:opacity-50"
                    title="Resolve ticket"
                  >
                    <CheckCircle2 size={16} />
                  </button>
                </div>
              </div>
            ))}

            {resolvedTickets.length > 0 && (
              <div className="mt-3">
                <div className="text-xs text-slate-600 font-semibold uppercase tracking-wide mb-1">
                  Resolved ({resolvedTickets.length})
                </div>
                {resolvedTickets.map(ticket => (
                  <div key={ticket.id} className="bg-slate-800 border border-slate-700 rounded-lg p-2 mb-1 opacity-60">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={12} className="text-emerald-500 flex-shrink-0" />
                      <span className="text-slate-400 text-xs line-through">{ticket.title}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
