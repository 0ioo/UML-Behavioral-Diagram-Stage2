import { analyzeProgram } from './core/semantic/analyzer';
import { parseProgram } from './core/language/parser';
import type { ExpressionNode } from './core/language/ast';
import type { AugmentedInteractionMetadata } from './core/shared/types';

export type Behavior =
  | { kind: 'action'; name: string; metadata?: AugmentedInteractionMetadata }
  | { kind: 'reference'; target: string; metadata?: AugmentedInteractionMetadata }
  | { kind: 'sequence' | 'alternative' | 'parallel'; items: Behavior[] }
  | { kind: 'region'; name?: string; body: Behavior }
  | { kind: 'continue' | 'terminate' };

function unwrap(node: ExpressionNode): ExpressionNode {
  return node.kind === 'Parenthesized' ? unwrap(node.expression) : node;
}

function normalize(node: ExpressionNode): Behavior {
  switch (node.kind) {
    case 'Parenthesized':
      return normalize(node.expression);
    case 'Interaction':
      return { kind: 'action', name: node.name };
    case 'AugmentedInteraction':
      return node.metadata.behavior.reference
        ? { kind: 'reference', target: node.metadata.behavior.reference, metadata: node.metadata }
        : { kind: 'action', name: node.name, metadata: node.metadata };
    case 'Reference':
      return { kind: 'reference', target: node.target };
    case 'Continuation':
      return { kind: 'continue' };
    case 'Terminal':
      return { kind: 'terminate' };
    case 'Sequence':
      return { kind: 'sequence', items: node.elements.map(normalize) };
    case 'ContinuationChain': {
      const items: Behavior[] = [];
      for (let i = 0; i < node.elements.length; i++) {
        const current = unwrap(node.elements[i]);
        if (current.kind === 'Fork' && node.elements[i + 1] && unwrap(node.elements[i + 1]).kind === 'Join') {
          items.push({ kind: 'parallel', items: current.branches.map(normalize) });
          i++;
        } else {
          items.push(normalize(current));
        }
      }
      return { kind: 'sequence', items };
    }
    case 'Alternative':
    case 'Parallel':
      return { kind: node.kind === 'Alternative' ? 'alternative' : 'parallel', items: node.branches.map(normalize) };
    case 'Region':
      if (node.attributes.some((attribute) => attribute.kind !== 'name')) {
        throw new Error('Only named simple hierarchical regions can be displayed after conversion.');
      }
      return { kind: 'region', name: node.attributes.find((attribute) => attribute.kind === 'name')?.value, body: normalize(node.expression) };
    default:
      throw new Error(`The target renderer cannot represent ${node.kind} in this conversion.`);
  }
}

export function readBehavior(source: string) {
  const parsed = parseProgram(source);
  if (!parsed.ast || parsed.diagnostics.length) throw new Error('Cannot parse the converted equations.');
  const program = analyzeProgram(parsed.ast);
  if (program.recursion.cycles.length) throw new Error('Cross-diagram rendering of recursive processes is unsupported.');
  const entry = parsed.ast.equations.find((equation) => equation.name === program.entryEquation);
  if (!entry) throw new Error('The converted equations have no entry process.');
  const definitions = new Map(parsed.ast.equations.map((equation) => [equation.name, normalize(equation.expression)]));
  for (const behavior of definitions.values()) validateParallel(behavior, definitions);
  return { name: entry.name, body: definitions.get(entry.name)!, definitions };
}

function validateParallel(behavior: Behavior, definitions: ReadonlyMap<string, Behavior>): void {
  switch (behavior.kind) {
    case 'parallel':
      if (!behavior.items.every((branch) => closedBranch(branch, definitions, true))) {
        throw new Error('Parallel conversion requires branches with explicit completion and one shared continuation.');
      }
      break;
    case 'sequence':
    case 'alternative':
      behavior.items.forEach((item) => validateParallel(item, definitions));
      break;
    case 'region':
      validateParallel(behavior.body, definitions);
      break;
  }
}

function closedBranch(behavior: Behavior, definitions: ReadonlyMap<string, Behavior>, needsMarker: boolean): boolean {
  switch (behavior.kind) {
    case 'continue':
      return true;
    case 'action':
      return !needsMarker;
    case 'reference': {
      const definition = definitions.get(behavior.target);
      return definition !== undefined && closedBranch(definition, definitions, true);
    }
    case 'sequence':
      return behavior.items.every((item, index) =>
        closedBranch(item, definitions, needsMarker && index === behavior.items.length - 1));
    case 'alternative':
      return behavior.items.every((item) => closedBranch(item, definitions, needsMarker));
    case 'region':
      return closedBranch(behavior.body, definitions, needsMarker);
    default:
      return false;
  }
}

export function canContinue(behavior: Behavior, definitions: ReadonlyMap<string, Behavior>): boolean {
  switch (behavior.kind) {
    case 'terminate':
      return false;
    case 'reference': {
      const definition = definitions.get(behavior.target);
      return definition !== undefined && canContinue(definition, definitions);
    }
    case 'sequence':
    case 'parallel':
      return behavior.items.every((item) => canContinue(item, definitions));
    case 'alternative':
      return behavior.items.some((item) => canContinue(item, definitions));
    case 'region':
      return canContinue(behavior.body, definitions);
    default:
      return true;
  }
}

export function leadingGuard(behavior: Behavior): string | undefined {
  if (behavior.kind === 'action' || behavior.kind === 'reference') return behavior.metadata?.condition?.guard;
  if (behavior.kind === 'region') return leadingGuard(behavior.body);
  if (behavior.kind === 'sequence' && behavior.items.length) return leadingGuard(behavior.items[0]);
}
