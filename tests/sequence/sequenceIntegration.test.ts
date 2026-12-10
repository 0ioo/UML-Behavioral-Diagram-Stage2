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

  it('prevents label, nested-tab, and header overlaps across all 7 built-in demos', () => {
    for (const demo of BUILTIN_DEMOS) {
      const layout = computeInitialLayout(demo.raw);
      const msgById = new Map(layout.messages.map((m) => [m.id, m]));
      const hasActor = layout.lifelines.some((ll) => ll.role === 'actor');
      const minHeaderBottom = hasActor ? 98 : 82;

      for (const frag of layout.fragments) {
        // 1. Fragment top must clear lifeline headers
        expect(frag.y, `${demo.id} ${frag.id} clears lifeline header`).toBeGreaterThanOrEqual(minHeaderBottom);

        // 2. Fragment top must clear the first member message label (pentagon tab = 25px, label above arrow ~21px)
        const ys = (frag.messageIds ?? []).map((id) => msgById.get(id)?.y).filter((y): y is number => Number.isFinite(y));
        if (ys.length > 0) {
          const minMsgY = Math.min(...ys);
          const hasTopGuard = Boolean(frag.guard) || Boolean(frag.operands?.[0]?.guard);
          expect(minMsgY - frag.y, `${demo.id} ${frag.id} clears first message label`).toBeGreaterThanOrEqual(
            hasTopGuard ? 64 : 48,
          );
        }

        // 3. Operand divider + guard must clear the next operand's first message label
        if (frag.dividers && frag.operands && frag.operands.length > 1) {
          frag.dividers.forEach((divY, idx) => {
            const nextOp = frag.operands![idx + 1];
            const nextYs = (nextOp?.messageIds ?? [])
              .map((id) => msgById.get(id)?.y)
              .filter((y): y is number => Number.isFinite(y));
            if (nextYs.length > 0) {
              const minNextY = Math.min(...nextYs);
              const requiredGap = nextOp?.guard ? 46 : 24;
              expect(minNextY - divY, `${demo.id} ${frag.id} divider #${idx}`).toBeGreaterThanOrEqual(requiredGap);
            }
          });
        }
      }

      // 4. Nested outer/inner fragment top separation must exceed pentagon tab height (25px)
      for (const outer of layout.fragments) {
        if (outer.origin !== 'generated') continue;
        const outerSet = new Set(outer.messageIds ?? []);
        for (const inner of layout.fragments) {
          if (inner === outer || inner.origin !== 'generated') continue;
          const innerSet = new Set(inner.messageIds ?? []);
          const isChild =
            inner.parentId !== undefined
              ? inner.parentId === outer.id
              : innerSet.size > 0 && outerSet.size > innerSet.size && [...innerSet].every((id) => outerSet.has(id));
          if (!isChild) continue;
          expect(inner.y - outer.y, `${demo.id} ${outer.id} -> ${inner.id} nested top gap`).toBeGreaterThanOrEqual(30);
        }
      }
    }

    // 5. Default demo (sample-raw.json): upper consider block and lower ignore block must not collide
    const defaultLayout = computeInitialLayout(BUILTIN_DEMOS[0].raw);
    const consider = defaultLayout.fragments.find((f) => f.id === 'frag_consider_1')!;
    const ignore = defaultLayout.fragments.find((f) => f.id === 'frag_ignore_1')!;
    expect(ignore.y).toBeGreaterThanOrEqual(consider.y + consider.height + 12);
  });
});
