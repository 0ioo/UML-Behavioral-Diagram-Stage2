// Owner: I2.
import type { SemanticRules } from '../../validation/transactions';
import type { ActivityDocument } from './model';

export type ActivityRules = SemanticRules<ActivityDocument>;

import type { HierarchyId, MemberId, HierarchySnapshot } from '../../contracts/types';
import { hierarchyQuery } from '../../core';
import { defaultDiagnostics, structure } from '../../validation/structure';
import type { DiagnosticsApi, Result } from '../../validation/diagnostics';

type NativeCheck = (doc: ActivityDocument, ids: string[], entry: string) =>
  { ok: true } | { ok: false; message: string; code: string };

const policy = { unrelatedMembership: 'disjoint' } as const;

// Use the same native control-flow analysis for transaction drafts and the editor.
export function createActivityRules(check: NativeCheck, diagnostics: DiagnosticsApi = defaultDiagnostics): ActivityRules {
  return {
    structurePolicy: policy,
    validate(original, base, candidate) {
      if (candidate.diagram !== 'activity' || base.diagram !== 'activity' || base.documentKey !== candidate.documentKey)
        return { ok: false, error: diagnostics.error({ source: 'semantic', code: 'activity:WRONG_DOCUMENT',
          message: 'Expected the same activity document.', ids: [] }) };
      const built = hierarchyQuery.build(candidate);
      if (!built.ok) return built;
      const members = built.value.index.membersById;
      for (const node of candidate.nodes) {
        const result = built.value.memberIds(node.id, 'recursive');
        if (!result.ok) return result;
        const ids = result.value.map(id => members.get(id)!.nativeId);
        const entry = node.metadata.entryNode;
        const checked = typeof entry === 'string' ? check(original, ids, entry)
          : { ok: false as const, code: 'INVALID_ENTRY', message: 'Missing activity entry.' };
        if (!checked.ok) return { ok: false, error: diagnostics.error({
          source: 'semantic', code: 'activity:' + checked.code, message: checked.message, ids: [node.id],
        }) };
      }
      return { ok: true, value: undefined };
    },
  };
}

const hid = (id: string): HierarchyId => `activity:hierarchy:${id}`;
const mid = (id: string): MemberId => `activity:member:${id}`;

// Native memberNodes are inclusive. Check child scope before projecting to direct IDs.
export function validateNative(doc: ActivityDocument, check: NativeCheck): Result<void> {
  const records = doc.hierarchies ?? [];
  const fail = (code: string, message: string, ids: HierarchyId[] = []): Result<void> =>
    ({ ok: false, error: defaultDiagnostics.error({ code, message, source: 'structure', ids }) });
  if (!Array.isArray(records) || records.some(h => !h || typeof h.id !== 'string' || !h.id ||
      !Array.isArray(h.memberNodes) || h.memberNodes.some((id: unknown) => typeof id !== 'string') ||
      (h.parentId != null && typeof h.parentId !== 'string')))
    return fail('INVALID_RECORD', 'Invalid hierarchy records.');
  const direct = new Map<string, Set<string>>();
  for (const h of records) {
    const set = new Set<string>(h.memberNodes);
    if (set.size !== h.memberNodes.length) return fail('INVALID_MEMBERSHIP', 'Duplicate member node.', [hid(h.id)]);
    direct.set(h.id, set);
  }
  const all = new Map(records.map(h => [h.id, new Set(h.memberNodes)]));
  for (const h of records) {
    if (h.parentId == null || !all.has(h.parentId)) continue;
    for (const id of h.memberNodes) {
      if (!all.get(h.parentId)!.has(id))
        return fail('PARENT_BOUNDARY', 'Cannot cross the parent boundary.', [hid(h.id),hid(h.parentId)]);
      direct.get(h.parentId)!.delete(id);
    }
  }
  const snapshot: HierarchySnapshot = {
    diagram: 'activity', documentKey: 'native-validation', revision: 'current', metadata: {},
    capabilities: { create: [], reparent: false, editMembership: false, ungroup: false,
      deleteNativeMember: false, nativeCollapse: false, nativeNavigation: false },
    members: doc.nodes.map(n => ({ id: mid(n.id), nativeId: n.id, kind: String(n.type), metadata: n })),
    nodes: records.map(h => ({ id: hid(h.id), nativeId: h.id, kind: 'subactivity',
      parentId: h.parentId == null ? null : hid(h.parentId), metadata: h,
      directMemberIds: [...direct.get(h.id)!].map(mid) })),
  };
  const result = structure.validate(snapshot, policy);
  if (!result.ok) return result;
  return createActivityRules(check).validate(doc, snapshot, snapshot);
}
