import axios from 'axios';
import type {
  Agent, Component, Project, ProjectSummary, Sprint, Ticket,
  ComponentStatus, TicketSeverity,
} from '../types';

const api = axios.create({ baseURL: '/api' });

// ── Projects ──────────────────────────────────────────────────────────────

export const getProjects = () =>
  api.get<ProjectSummary[]>('/projects').then(r => r.data);

export const createProject = (data: { name: string; description?: string; crd_content?: string }) =>
  api.post<Project>('/projects', data).then(r => r.data);

export const getProject = (id: string) =>
  api.get<Project>(`/projects/${id}`).then(r => r.data);

export const updateProject = (id: string, data: Partial<{ name: string; description: string; crd_content: string; status: string }>) =>
  api.patch<Project>(`/projects/${id}`, data).then(r => r.data);

export const deleteProject = (id: string) =>
  api.delete(`/projects/${id}`);

// ── Sprints ───────────────────────────────────────────────────────────────

export const createSprint = (projectId: string, data: { name: string; description?: string; order?: number }) =>
  api.post<Sprint>(`/projects/${projectId}/sprints`, data).then(r => r.data);

export const deleteSprint = (projectId: string, sprintId: string) =>
  api.delete(`/projects/${projectId}/sprints/${sprintId}`);

// ── Components ────────────────────────────────────────────────────────────

export const getComponents = (projectId: string) =>
  api.get<Component[]>(`/projects/${projectId}/components`).then(r => r.data);

export const createComponent = (projectId: string, data: {
  sprint_id: string;
  name: string;
  description?: string;
  ideal_state_condition: string;
  agent_ids?: string[];
  depends_on?: string[];
  position_x?: number;
  position_y?: number;
}) => api.post<Component>(`/projects/${projectId}/components`, data).then(r => r.data);

export const updateComponent = (projectId: string, componentId: string, data: {
  name?: string;
  description?: string;
  ideal_state_condition?: string;
  agent_ids?: string[];
  depends_on?: string[];
  position_x?: number;
  position_y?: number;
}) => api.patch<Component>(`/projects/${projectId}/components/${componentId}`, data).then(r => r.data);

export const updateComponentStatus = (projectId: string, componentId: string, status: ComponentStatus) =>
  api.patch<Component>(`/projects/${projectId}/components/${componentId}/status`, { status }).then(r => r.data);

export const deleteComponent = (projectId: string, componentId: string) =>
  api.delete(`/projects/${projectId}/components/${componentId}`);

// ── Agents ────────────────────────────────────────────────────────────────

export const getAgents = () =>
  api.get<Agent[]>('/agents').then(r => r.data);

export const createAgent = (data: { name: string; type?: 'human' | 'ai'; color?: string }) =>
  api.post<Agent>('/agents', data).then(r => r.data);

export const deleteAgent = (id: string) =>
  api.delete(`/agents/${id}`);

// ── Tickets ───────────────────────────────────────────────────────────────

export const createTicket = (componentId: string, data: {
  title: string;
  description?: string;
  severity?: TicketSeverity;
}) => api.post<Ticket>(`/components/${componentId}/tickets`, data).then(r => r.data);

export const resolveTicket = (componentId: string, ticketId: string) =>
  api.patch<Ticket>(`/components/${componentId}/tickets/${ticketId}/resolve`).then(r => r.data);
