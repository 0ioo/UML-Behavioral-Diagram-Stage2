import { describe, expect, it } from 'vitest';
import { moveLifeline, moveMessage } from '../../src/sequence/editor/editorState.js';
import { computeInitialLayout } from '../../src/sequence/layout/layoutEngine.js';
import { parseImportedJson, serializeLayout } from '../../src/sequence/persistence/storage.js';
import { prettyToRaw } from '../../src/sequence/pretty/adapter.js';
import prettyFragments from '../../src/sequence/pretty/fragments.json';
import prettyMessages from '../../src/sequence/pretty/messages.json';
import prettyWorkflow from '../../src/sequence/pretty/workflow.json';
import { BUILTIN_DEMOS } from '../../src/sequence/shared/demos.js';
import sixEleven from '../../src/sequence/shared/six-eleven.json';
import { detectDiagramKind } from '../../src/shared/diagramContract';

describe('Stage 2 Sequence integration (Groups J&K ce23186)', () => {
  it('bundles all 7 built-in demos (including 3 Pretty Sequence presets) without runtime fetch', () => {
    expect(BUILTIN_DEMOS).toHaveLength(7);
    for (const demo of BUILTIN_DEMOS) {
      const laidOut = computeInitialLayout(demo.raw);
      expect(laidOut.lifelines.length).toBeGreaterThan(0);
      expect(laidOut.messages.length).toBeGreaterThan(0);
    }
  });

  it('imports all 3 Pretty Sequence inputs via prettyToRaw and parseImportedJson', () => {
    for (const prettyInput of [prettyWorkflow, prettyMessages, prettyFragments]) {
      expect(detectDiagramKind(prettyInput)).toBe('sequence');
      const raw = prettyToRaw(prettyInput as { diagramId?: string; algebra: string; model: Record<string, unknown> });
      expect(raw.lifelines.length).toBeGreaterThan(0);

      const imported = parseImportedJson(JSON.stringify(prettyInput), computeInitialLayout);
      expect(imported.source).toBe('imported-pretty');
      expect(imported.model.messages.length).toBe(raw.messages.length);

      const serialized = serializeLayout(imported.model);
      const parsed = JSON.parse(serialized) as { format?: string; version?: number };
      expect(parsed.format).toBe('sequence-diagram');
      expect(parsed.version).toBe(1);
      expect(detectDiagramKind(parsed)).toBe('sequence');
    }
  });

  it('preserves endpoints, nested frame enclosure, and JSON round-trip on Six-Lifeline Editing Demo', () => {
    const initial = computeInitialLayout(sixEleven);
    expect(initial.lifelines.map((l) => l.id)).toEqual(['A', 'B', 'F', 'E', 'C', 'D']);

    const bLifeline = initial.lifelines.find((l) => l.id === 'B')!;
    const afterReorder = moveLifeline(initial, 'A', bLifeline.x + 80);
    expect(afterReorder.lifelines.findIndex((l) => l.id === 'A')).toBeGreaterThan(
      afterReorder.lifelines.findIndex((l) => l.id === 'B'),
    );

    const occ8 = afterReorder.messages.find((m) => m.id === 'occ8')!;
    const afterDragMsg = moveMessage(afterReorder, 'occ8', occ8.y + 120);

    const xByLifeline = new Map(afterDragMsg.lifelines.map((l) => [l.id, l.x]));
    const msgById = new Map(afterDragMsg.messages.map((m) => [m.id, m]));

    // Every message stays attached to its moved lifeline coordinates
    expect(afterDragMsg.messages).toHaveLength(11);
    for (const msg of afterDragMsg.messages) {
      expect(xByLifeline.has(msg.sender)).toBe(true);
      expect(xByLifeline.has(msg.receiver)).toBe(true);
    }

    // Every generated fragment encloses all of its member messages
    for (const frag of afterDragMsg.fragments) {
      if (frag.origin !== 'generated') continue;
      for (const msgId of frag.messageIds ?? []) {
        const msg = msgById.get(msgId)!;
        const x1 = xByLifeline.get(msg.sender)!;
        const x2 = xByLifeline.get(msg.receiver)!;
        expect(frag.x).toBeLessThanOrEqual(Math.min(x1, x2));
        expect(frag.x + frag.width).toBeGreaterThanOrEqual(Math.max(x1, x2));
        expect(frag.y).toBeLessThanOrEqual(msg.y);
        expect(frag.y + frag.height).toBeGreaterThanOrEqual(msg.y);
      }
    }

    // Outer `f-par` strictly encloses both corners of its nested `f-consider` child
    const par = afterDragMsg.fragments.find((f) => f.id === 'f-par')!;
    const consider = afterDragMsg.fragments.find((f) => f.id === 'f-consider')!;
    expect(par.x).toBeLessThan(consider.x);
    expect(par.y).toBeLessThan(consider.y);
    expect(par.x + par.width).toBeGreaterThan(consider.x + consider.width);
    expect(par.y + par.height).toBeGreaterThan(consider.y + consider.height);

    // JSON export & re-import round-trip preserves edited geometry identically
    const exported = serializeLayout(afterDragMsg);
    const reloaded = parseImportedJson(exported, computeInitialLayout);
    expect(reloaded.source).toBe('imported-layout');
    expect(reloaded.model.lifelines).toEqual(afterDragMsg.lifelines);
    expect(reloaded.model.messages).toEqual(afterDragMsg.messages);
    expect(reloaded.model.fragments).toEqual(afterDragMsg.fragments);
  });
});
