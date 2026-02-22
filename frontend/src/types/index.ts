export type ComponentStatus = 'pending' | 'in_progress' | 'blocked' | 'fulfilled';
export type AgentType = 'human' | 'ai';
export type TicketSeverity = 'low' | 'medium' | 'high' | 'critical';
export type TicketStatus = 'open' | 'resolved';
export type ProjectStatus = 'active' | 'completed' | 'on_hold';
export type SprintStatus = 'pending' | 'active' | 'completed';

export interface Agent {
  id: string;
  name: string;
  type: AgentType;
  color: string;
  created_at: string;
}

export interface Ticket {
  id: string;
  component_id: string;
  title: string;
  description: string;
  severity: TicketSeverity;
  status: TicketStatus;
  created_at: string;
  resolved_at: string | null;
}

export interface Component {
  id: string;
  sprint_id: string;
  project_id: string;
  name: string;
  description: string;
  ideal_state_condition: string;
  status: ComponentStatus;
  complexity: string;
  first_principles_rationale: string;
  position_x: number;
  position_y: number;
  created_at: string;
  updated_at: string;
  agents: Agent[];
  depends_on: string[];
  tickets: Ticket[];
}

export interface Sprint {
  id: string;
  project_id: string;
  name: string;
  description: string;
  rationale: string;
  order: number;
  status: SprintStatus;
  created_at: string;
  components: Component[];
}

export interface Project {
  id: string;
  name: string;
  description: string;
  crd_content: string;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
  sprints: Sprint[];
}

export interface ProjectSummary {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  created_at: string;
  sprint_count: number;
  component_count: number;
  fulfilled_count: number;
}
