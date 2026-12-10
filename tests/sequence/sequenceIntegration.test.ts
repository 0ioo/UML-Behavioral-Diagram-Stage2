import { describe, expect, it } from 'vitest';
import { computeInitialLayout } from '../../src/sequence/layout/layoutEngine.js';
import { parseImportedJson, serializeLayout } from '../../src/sequence/persistence/storage.js';
import { prettyToRaw } from '../../src/sequence/pretty/adapter.js';
import prettyFragments from '../../src/sequence/pretty/fragments.json';
import prettyMessages from '../../src/sequence/pretty/messages.json';
import prettyWorkflow from '../../src/sequence/pretty/workflow.json';
import { BUILTIN_DEMOS } from '../../src/sequence/shared/demos.js';
import { detectDiagramKind } from '../../src/shared/diagramContract';

describe('Stage 2 Sequence integration (Groups J&K c36ba61)', () => {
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
});
