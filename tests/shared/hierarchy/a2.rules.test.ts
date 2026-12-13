import { test } from 'vitest';
import { diagnostics } from '../../../src/shared/hierarchy/validation/diagnostics';
import { validateSequenceDocument, validateSequenceEdit, sequenceRules } from '../../../src/shared/hierarchy/adapters/sequence/rules';
import { sequenceSnapshot, sequenceFragmentId } from '../../../src/shared/hierarchy/adapters/sequence/model';
import { computeInitialLayout } from '../../../src/sequence/layout/layoutEngine.js';
import { BUILTIN_DEMOS, HIERARCHY_DEMO } from '../../../src/sequence/shared/demos.js';
import { deleteMessage, deleteLifeline, deleteUserFragment } from '../../../src/sequence/editor/editorState.js';
import type { SequenceLayoutModel } from '../../../src/sequence/types';
function check(ok:unknown,message='assertion failed'):asserts ok {if(!ok)throw Error(message);}
const model=()=>computeInitialLayout(HIERARCHY_DEMO) as SequenceLayoutModel;
test('A2 validates all native presets and preserves behavioral source',()=>{
  for(const demo of BUILTIN_DEMOS) {const m=computeInitialLayout(demo.raw);const r=validateSequenceEdit(m,m);check(r.ok, r.ok?'':r.error.message);}
  const m=model();const before=JSON.stringify(m);const candidate=structuredClone(m);candidate.fragments[0].operands![0].guard='changed';check(validateSequenceEdit(m,candidate).ok);check(JSON.stringify(m)===before);
});
test('A2 rejects operators, dangling endpoints, duplicate occurrences, cyclic nesting and wrong operand',()=>{
  const cases: ((m:SequenceLayoutModel)=>void)[]=[
    m=>{m.fragments[0].type='not-a-uml-operator';},
    m=>{m.messages[0].sender='missing';},
    m=>{m.fragments[0].operands![1].messageIds!.push('m1');},
    m=>{m.fragments[0].parentId='order-par';},
    m=>{m.fragments[1].parentOperandIndex=1;},
    m=>{m.fragments[0].operands=[];},
    m=>{m.messages.reverse();},
  ];
  for(const edit of cases){const original=model(),before=JSON.stringify(original),candidate=structuredClone(original);edit(candidate);check(!validateSequenceEdit(original,candidate).ok);check(JSON.stringify(original)===before);}
});
test('A2 deletion removes operand occurrences and participant references atomically',()=>{
  const m=model();const next=deleteMessage(m,'m2');check(validateSequenceEdit(m,next).ok);
  const removed=deleteLifeline(m,'Bank');check(validateSequenceEdit(m,removed).ok);
  check(!removed.fragments.flatMap(f=>f.operands??[]).flatMap(o=>o.messageIds??[]).some(id=>id==='m2'||id==='m3'));
});
test('A2 generic unsupported transaction is diagnosed, never applied',()=>{
  const m=model(), base=sequenceSnapshot(m);check(base.ok);
  const candidate={...base.value,nodes:base.value.nodes.map(n=>n.id===sequenceFragmentId('order-par')?{...n,parentId:null}:n)};
  check(!sequenceRules.validate(m,base.value,candidate).ok);check(validateSequenceDocument(m).ok);
  const error=diagnostics.error({code:'X',source:'semantic',message:'invalid',ids:[]});check(error.severity==='error');
});

test('A2 shared ungroup promotes native child without deleting occurrences',()=>{
  const m=model();m.fragments[0].origin='user';const next=deleteUserFragment(m,'order-alt');
  check(next.fragments.length===m.fragments.length-1);check(next.fragments[0].parentId===null);
  check(JSON.stringify(next.messages)===JSON.stringify(m.messages));check(validateSequenceEdit(m,next).ok);
});
