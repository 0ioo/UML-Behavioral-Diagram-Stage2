import type { DiagramWorkspaceHandle } from './diagramContract';

export const PROJECT_FORMAT = 'uml-behavioral-project';
export const PROJECT_KINDS = ['state-machine', 'sequence', 'activity'] as const;
export type ProjectKind = (typeof PROJECT_KINDS)[number];
type DiagramSnapshot = Record<string, unknown>;
type ProjectWorkspaces = Record<ProjectKind, DiagramWorkspaceHandle>;

interface ProjectDocument {
  format: typeof PROJECT_FORMAT;
  version: 1;
  activeDiagram: ProjectKind;
  diagrams: Record<ProjectKind, DiagramSnapshot>;
}

function isRecord(value: unknown): value is DiagramSnapshot {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isProjectKind(value: unknown): value is ProjectKind {
  return PROJECT_KINDS.some((kind) => kind === value);
}

export function isProjectFile(value: unknown): boolean {
  return isRecord(value) && value.format === PROJECT_FORMAT;
}

export function readProject(value: unknown): ProjectDocument {
  if (!isRecord(value) || value.format !== PROJECT_FORMAT || value.version !== 1) {
    throw new Error('Unsupported project format or version.');
  }
  if (!isProjectKind(value.activeDiagram) || !isRecord(value.diagrams)) {
    throw new Error('Invalid project workspace data.');
  }
  const { 'state-machine': stateMachine, sequence, activity } = value.diagrams;
  if (!isRecord(stateMachine) || !isRecord(sequence) || !isRecord(activity)) {
    throw new Error('The project must contain State Machine, Sequence, and Activity diagrams.');
  }
  return {
    format: PROJECT_FORMAT,
    version: 1,
    activeDiagram: value.activeDiagram,
    diagrams: { 'state-machine': stateMachine, sequence, activity },
  };
}

export function serializeProject(workspaces: ProjectWorkspaces, activeDiagram: ProjectKind): string {
  const diagrams = Object.fromEntries(PROJECT_KINDS.map((kind) => {
    const workspace = workspaces[kind];
    if (!workspace.exportProjectSnapshot) throw new Error(`${kind}: workspace cannot save project data.`);
    return [kind, workspace.exportProjectSnapshot()];
  }));
  return JSON.stringify(readProject({ format: PROJECT_FORMAT, version: 1, activeDiagram, diagrams }), null, 2);
}

export function prepareProject(value: unknown, workspaces: ProjectWorkspaces) {
  const project = readProject(value);
  const apply = PROJECT_KINDS.map((kind) => {
    try {
      const workspace = workspaces[kind];
      if (!workspace.prepareProjectSnapshot) throw new Error('Workspace cannot reopen project data.');
      return workspace.prepareProjectSnapshot(project.diagrams[kind]);
    } catch (error) {
      throw new Error(`${kind}: ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  // State Machine applies its reference registry first, before any diagram is replaced.
  return {
    activeDiagram: project.activeDiagram,
    restore: () => apply.forEach((restore) => restore()),
  };
}
