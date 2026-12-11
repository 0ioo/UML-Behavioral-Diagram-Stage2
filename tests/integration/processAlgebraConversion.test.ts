import { describe, expect, it } from 'vitest';
import sample from '../../fixtures/rs-order-conversion.smd.json';
import { convertDiagram } from '../../src/conversion/convertDiagram';
import { readProcessAlgebra } from '../../src/conversion/source';
import { detectDiagramKind, type DiagramKind } from '../../src/shared/diagramContract';
import { parseImportedJson } from '../../src/sequence/persistence/storage.js';
import { computeInitialLayout } from '../../src/sequence/layout/layoutEngine.js';

const project = readProcessAlgebra('Order preparation', sample.meta)!;
const kinds: DiagramKind[] = ['state-machine', 'sequence', 'activity'];
const directions = kinds.flatMap((from) => kinds.filter((to) => to !== from).map((to) => [from, to] as const));
const sourceFor = (kind: DiagramKind) => kind === 'activity'
  ? { ...project, source: 'OrderPreparation = fork(i1 . C, i2 . C) >> join >> (i3 . C)' } : project;

describe('Process Algebra in the unified workspace', () => {
  it.each(directions)('converts %s to the native %s document', (from, to) => {
    const converted = convertDiagram(sourceFor(from), from, to);
    const document = JSON.parse(converted.file);
    expect(detectDiagramKind(document)).toBe(to);
    expect(readProcessAlgebra(converted.name, document.meta)?.source).toContain('OrderPreparation = ');
    if (to === 'activity') {
      expect(document.nodes.map((node: { type: string }) => node.type)).toEqual(['initial', 'fork', 'action', 'action', 'join', 'action', 'connector']);
      expect(document.nodes.filter((node: { interaction: string }) => node.interaction === 'i3')).toHaveLength(1);
    } else if (to === 'state-machine') {
      expect(document.layoutApplied).toBe(true);
      expect(document.regions.filter((region: { role: string }) => region.role === 'orthogonal-region')).toHaveLength(2);
      expect(document.nodes.filter((node: { interaction: string }) => node.interaction === 'i3')).toHaveLength(1);
    } else {
      const { model } = parseImportedJson(converted.file, computeInitialLayout);
      expect(model.messages.map(({ interaction }) => interaction)).toEqual(['i1', 'i2', 'i3']);
      expect(model.fragments.find(({ type }) => type === 'par')?.operands).toHaveLength(2);
    }
  });

  it('keeps a named process as a reference and places it before its continuation', () => {
    const source = 'Prepare = i1 . C\nOrderPreparation = ref Prepare >> (i3 . C)';
    const result = JSON.parse(convertDiagram({ ...project, source }, 'state-machine', 'sequence').file);
    expect(result.messages.map(({ interaction }: { interaction: string }) => interaction)).toEqual(['i3']);
    expect(result.references).toHaveLength(1);
    expect(result.references[0].label).toBe('Prepare');
    expect(result.references[0].y + result.references[0].height).toBeLessThan(result.messages[0].y);
  });

  it('never draws a continuation after termination', () => {
    const source = 'System = (i1 . 0) >> (i2 . C)';
    const result = JSON.parse(convertDiagram({ ...project, source }, 'state-machine', 'activity').file);
    expect(result.nodes.map(({ type }: { type: string }) => type)).toEqual(['initial', 'action', 'flowFinal']);
    expect(result.nodes.some(({ interaction }: { interaction: string }) => interaction === 'i2')).toBe(false);
  });

  it('keeps the explicit optional bypass and the guard of its action', () => {
    const source = 'System = ((guard[ok], -, name[i1], behavior[i1]) alt C) >> (i3 . C)';
    const ad = JSON.parse(convertDiagram({ ...project, source }, 'state-machine', 'activity').file);
    const decision = ad.nodes.find(({ type }: { type: string }) => type === 'decision');
    const merge = ad.nodes.find(({ type }: { type: string }) => type === 'merge');
    expect(ad.edges).toContainEqual(expect.objectContaining({ from: decision.id, to: merge.id }));
    expect(ad.edges).toContainEqual(expect.objectContaining({ from: decision.id, guard: 'ok' }));
    const sd = JSON.parse(convertDiagram({ ...project, source }, 'state-machine', 'sequence').file);
    expect(sd.fragments).toContainEqual(expect.objectContaining({ type: 'opt', operands: [expect.objectContaining({ guard: 'ok' })] }));
  });

  it('converts the built-in Activity T3 example and keeps both guards and action labels', () => {
    const nativeT3 = {
      ...project,
      source: '(i1 . C) alt [approved, rejected] (i2 . C)',
      context: { interactions: { i1: 'Approve Request', i2: 'Reject Request' } },
    };
    const smd = JSON.parse(convertDiagram(nativeT3, 'activity', 'state-machine').file);
    const choice = smd.nodes.find(({ pseudostateKind }: { pseudostateKind?: string }) => pseudostateKind === 'choice');
    expect(smd.edges.filter(({ source }: { source: string }) => source === choice.id))
      .toEqual([['approved', 'Approve Request'], ['rejected', 'Reject Request']].map(([guard, label]) =>
        expect.objectContaining({ guard, target: smd.nodes.find((node: { label?: string }) => node.label === label)?.id })));

    const sd = JSON.parse(convertDiagram({ ...nativeT3, context: project.context }, 'activity', 'sequence').file);
    expect(sd.fragments.find(({ type }: { type: string }) => type === 'alt').operands)
      .toEqual([expect.objectContaining({ guard: 'approved' }), expect.objectContaining({ guard: 'rejected' })]);
  });

  it('preserves commas within a guard expression and rejects an incomplete guard list', () => {
    const source = '(i1 . C) alt [allowed(i1, i2), rejected] (i2 . C)';
    const output = JSON.parse(convertDiagram({ ...project, source }, 'activity', 'state-machine').file);
    expect(output.edges).toContainEqual(expect.objectContaining({ guard: 'allowed ( i1 , i2 )' }));
    expect(() => convertDiagram({ ...project, source: '(i1 . C) alt [approved] (i2 . C)' }, 'activity', 'state-machine'))
      .toThrow(/requires exactly two guards/);
  });

  it('refuses incomplete behavior, absent sequence endpoints, stale metadata and object flows', () => {
    expect(() => convertDiagram({ ...project, source: 'System = ref Missing' }, 'state-machine', 'activity')).toThrow(/undefined|missing/i);
    expect(() => convertDiagram({ ...project, context: {} }, 'state-machine', 'sequence')).toThrow(/sender and receiver/);
    expect(() => readProcessAlgebra(project.name, { ...sample.meta, sourceStale: true })).toThrow(/changed since/);
    expect(() => convertDiagram({ ...project, context: { objectFlows: [{}] } }, 'activity', 'state-machine')).toThrow(/object flows/i);
  });

  it('rejects open or terminating parallel branches even when the target accepts par syntax', () => {
    for (const source of ['System = (i1 par i2) >> (i3 . C)', 'System = ((i1 . 0) par (i2 . C)) >> (i3 . C)']) {
      expect(() => convertDiagram({ ...project, source }, 'sequence', 'state-machine')).toThrow(/explicit completion/i);
    }
  });
});
