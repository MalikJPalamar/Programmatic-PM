import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { Component } from '../types';

const STATUS_COLORS: Record<string, string> = {
  pending: 'border-slate-500 bg-slate-800',
  in_progress: 'border-blue-500 bg-blue-950',
  blocked: 'border-red-500 bg-red-950',
  fulfilled: 'border-emerald-500 bg-emerald-950',
};

const STATUS_DOT: Record<string, string> = {
  pending: 'bg-slate-400',
  in_progress: 'bg-blue-400',
  blocked: 'bg-red-400',
  fulfilled: 'bg-emerald-400',
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  blocked: 'Blocked',
  fulfilled: 'Fulfilled',
};

export type ComponentNodeData = {
  component: Component;
  onSelect: (component: Component) => void;
};

function ComponentNode({ data }: NodeProps) {
  const { component, onSelect } = data as ComponentNodeData;
  const openTickets = component.tickets.filter(t => t.status === 'open').length;

  return (
    <div
      className={`rounded-lg border-2 p-3 cursor-pointer w-56 shadow-lg transition-all hover:shadow-xl hover:scale-[1.02] ${STATUS_COLORS[component.status]}`}
      onClick={() => onSelect(component)}
    >
      <Handle type="target" position={Position.Left} className="!bg-slate-400 !w-2 !h-2" />

      {/* Header */}
      <div className="flex items-center gap-2 mb-2">
        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${STATUS_DOT[component.status]}`} />
        <span className="text-xs font-semibold text-slate-300 uppercase tracking-wide">
          {STATUS_LABEL[component.status]}
        </span>
        {openTickets > 0 && (
          <span className="ml-auto bg-red-600 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold">
            {openTickets}
          </span>
        )}
      </div>

      {/* Name */}
      <div className="font-semibold text-white text-sm leading-tight mb-1.5">
        {component.name}
      </div>

      {/* ISC snippet */}
      <div className="text-xs text-slate-400 line-clamp-2 mb-2 italic">
        "{component.ideal_state_condition.slice(0, 80)}{component.ideal_state_condition.length > 80 ? '…' : ''}"
      </div>

      {/* Agents */}
      {component.agents.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {component.agents.map(agent => (
            <span
              key={agent.id}
              className="text-xs rounded-full px-2 py-0.5 font-medium"
              style={{ backgroundColor: agent.color + '33', color: agent.color, border: `1px solid ${agent.color}55` }}
            >
              {agent.type === 'ai' ? '🤖 ' : ''}{agent.name}
            </span>
          ))}
        </div>
      )}

      <Handle type="source" position={Position.Right} className="!bg-slate-400 !w-2 !h-2" />
    </div>
  );
}

export default memo(ComponentNode);
