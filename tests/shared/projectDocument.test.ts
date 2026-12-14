import { describe, expect, it, vi } from 'vitest';
import { PROJECT_KINDS, prepareProject, readProject, serializeProject, type ProjectKind } from '../../src/shared/projectDocument';
import type { DiagramWorkspaceHandle } from '../../src/shared/diagramContract';

function setup() {
  const restore = vi.fn();
  const workspaces = Object.fromEntries(PROJECT_KINDS.map(kind => [kind, {
    importJsonText: vi.fn(), fitToView: vi.fn(),
    exportProjectSnapshot: () => ({ kind }),
    prepareProjectSnapshot: vi.fn(() => restore),
  }])) as unknown as Record<ProjectKind, DiagramWorkspaceHandle>;
  const project = JSON.parse(serializeProject(workspaces, 'interaction-overview'));
  return { restore, workspaces, project };
}
describe('project documents', () => {
  it('saves and restores all five diagrams and the active tab', () => {
    const { restore, workspaces, project } = setup();
    expect(Object.keys(project.diagrams)).toEqual([...PROJECT_KINDS]);
    const prepared = prepareProject(project, workspaces);
    expect(prepared.activeDiagram).toBe('interaction-overview');
    expect(restore).not.toHaveBeenCalled();
    prepared.restore();
    expect(restore).toHaveBeenCalledTimes(5);
  });
  it('opens old three-diagram projects without replacing absent diagrams', () => {
    const { restore, workspaces, project } = setup();
    delete project.diagrams['block-definition'];
    delete project.diagrams['interaction-overview'];
    project.activeDiagram = 'activity';
    prepareProject(project, workspaces).restore();
    expect(restore).toHaveBeenCalledTimes(3);
  });
  it('rejects malformed snapshots and unsupported versions', () => {
    const { project } = setup();
    expect(() => readProject({ ...project, version: 99 })).toThrow();
    project.diagrams['block-definition'] = null;
    expect(() => readProject(project)).toThrow();
  });
  it('does not restore any diagram if preparation fails', () => {
    const { restore, workspaces, project } = setup();
    workspaces['interaction-overview'].prepareProjectSnapshot = () => { throw new Error('invalid IOD'); };
    expect(() => prepareProject(project, workspaces)).toThrow('invalid IOD');
    expect(restore).not.toHaveBeenCalled();
  });
});
