// Owner: I1. Minimal structural type for objects produced by the classic JS engine.
import type { NormalizationInput } from '../../core/normalization';
import type { Result } from '../../validation/diagnostics';

export interface ActivityHierarchyRecord {
  readonly id: string;
  readonly parentId?: string | null;
  readonly entryNode: string;
  readonly memberNodes: readonly string[];
  readonly childIds?: readonly string[];
  readonly boundaryControlFlows?: readonly unknown[];
  readonly boundaryObjectFlows?: readonly unknown[];
  readonly interface?: Readonly<Record<string, unknown>>;
  readonly [nativeField: string]: unknown;
}

export interface ActivityDocument {
  readonly nodes: readonly Readonly<{ id: string; [nativeField: string]: unknown }>[];
  readonly edges: readonly Readonly<{ id: string; from: string; to: string; [nativeField: string]: unknown }>[];
  readonly hierarchies?: readonly ActivityHierarchyRecord[];
  readonly [nativeField: string]: unknown;
}

export interface ActivityModelAdapter {
  read(document: ActivityDocument, documentKey: string, revision: string): Result<NormalizationInput>;
}

// TODO(I1): Preserve recursive membership, boundary flows, interface and all native fields.
