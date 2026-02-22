import { useCallback } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type Connection,
  BackgroundVariant,
  MarkerType,
} from '@xyflow/react';
import type { Component, Sprint } from '../types';
import ComponentNode, { type ComponentNodeData } from './ComponentNode';
import { updateComponent } from '../api/client';

const nodeTypes = { component: ComponentNode };

interface Props {
  projectId: string;
  sprints: Sprint[];
  components: Component[];
  onSelectComponent: (c: Component) => void;
  onRefresh: () => void;
}

/** Returns the edge class (controls CSS stroke style) based on the upstream component status */
function edgeClass(upstreamStatus: string): string {
  return `edge-${upstreamStatus}`;
}

export default function ProjectGraph({ projectId, sprints, components, onSelectComponent, onRefresh }: Props) {
  // Build swim lane background nodes (one per sprint)
  const laneHeight = 220;
  const laneGap = 30;
  const laneWidth = Math.max(1200, components.length * 280);

  const laneNodes: Node[] = sprints.map((sprint, i) => ({
    id: `lane-${sprint.id}`,
    type: 'default',
    position: { x: -60, y: i * (laneHeight + laneGap) - 10 },
    data: { label: null },
    style: {
      width: laneWidth,
      height: laneHeight,
      background: 'rgba(30,41,59,0.5)',
      border: '1px solid #334155',
      borderRadius: 12,
      zIndex: -1,
      pointerEvents: 'none' as const,
    },
    selectable: false,
    draggable: false,
    connectable: false,
    deletable: false,
  }));

  // Sprint label nodes
  const labelNodes: Node[] = sprints.map((sprint, i) => ({
    id: `label-${sprint.id}`,
    type: 'default',
    position: { x: -50, y: i * (laneHeight + laneGap) - 8 },
    data: { label: sprint.name },
    style: {
      background: 'transparent',
      border: 'none',
      color: '#64748b',
      fontSize: 11,
      fontWeight: 600,
      textTransform: 'uppercase' as const,
      letterSpacing: 2,
      pointerEvents: 'none' as const,
      width: 'auto',
    },
    selectable: false,
    draggable: false,
    connectable: false,
    deletable: false,
  }));

  // Build component nodes, auto-positioning by sprint lane if position is (0,0)
  const sprintComponentCounts: Record<string, number> = {};
  const componentNodes: Node[] = components.map((comp) => {
    const sprintIndex = sprints.findIndex(s => s.id === comp.sprint_id);
    const laneY = sprintIndex * (laneHeight + laneGap);

    // Auto-layout: assign x based on order within sprint
    const count = sprintComponentCounts[comp.sprint_id] ?? 0;
    sprintComponentCounts[comp.sprint_id] = count + 1;

    const x = comp.position_x !== 0 ? comp.position_x : 50 + count * 280;
    const y = comp.position_y !== 0 ? comp.position_y : laneY + 50;

    const nodeData: ComponentNodeData = {
      component: comp,
      onSelect: onSelectComponent,
    };

    return {
      id: comp.id,
      type: 'component',
      position: { x, y },
      data: nodeData as Record<string, unknown>,
    };
  });

  // Build dependency edges — edge style driven by the upstream (source) component's status
  const componentMap = new Map(components.map(c => [c.id, c]));
  const edges: Edge[] = [];
  components.forEach(comp => {
    comp.depends_on.forEach(depId => {
      const upstream = componentMap.get(depId);
      if (!upstream) return;
      edges.push({
        id: `${depId}->${comp.id}`,
        source: depId,
        target: comp.id,
        className: edgeClass(upstream.status),
        markerEnd: { type: MarkerType.ArrowClosed },
        animated: upstream.status === 'in_progress',
      });
    });
  });

  const initialNodes = [...laneNodes, ...labelNodes, ...componentNodes];
  const [nodes, , onNodesChange] = useNodesState(initialNodes);
  const [edgesState, , onEdgesChange] = useEdgesState(edges);

  const onConnect = useCallback((connection: Connection) => {
    // Connections made in graph = adding a dependency (not wired in prototype)
    console.log('connect', connection);
  }, []);

  const onNodeDragStop = useCallback(async (_: unknown, node: Node) => {
    if (!node.id.startsWith('lane-') && !node.id.startsWith('label-')) {
      await updateComponent(projectId, node.id, {
        position_x: node.position.x,
        position_y: node.position.y,
      }).catch(() => null);
      onRefresh();
    }
  }, [projectId, onRefresh]);

  return (
    <div className="w-full h-full">
      <ReactFlow
        nodes={nodes}
        edges={edgesState}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeDragStop={onNodeDragStop}
        fitView
        fitViewOptions={{ padding: 0.15 }}
        minZoom={0.2}
        maxZoom={2}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#1e293b" />
        <Controls className="!bg-slate-800 !border-slate-600 !text-slate-300" />
        <MiniMap
          nodeColor={(n) => {
            if (n.id.startsWith('lane-') || n.id.startsWith('label-')) return 'transparent';
            const comp = components.find(c => c.id === n.id);
            if (!comp) return '#475569';
            return { pending: '#475569', in_progress: '#3b82f6', blocked: '#ef4444', fulfilled: '#10b981' }[comp.status] ?? '#475569';
          }}
          className="!bg-slate-900 !border-slate-700"
        />
      </ReactFlow>
    </div>
  );
}
