import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {renderIdeaTests,renderMatrixOverview,renderProgrammes} from '../site/test-matrix.js';
const bytes=await readFile('site/tests.json');
const catalogue=JSON.parse(bytes);
const matrix=JSON.parse(await readFile('site/test-matrix.json','utf8'));
test('every research idea retains two distinct candidate designs and historical records stay tied to source',async()=>{
 assert.equal(matrix.catalogue_sha256,createHash('sha256').update(bytes).digest('hex'));
 assert.equal(matrix.catalogue_snapshot,'/research/catalogue-v4-2026-11-11/catalogue-snapshot.json');
 assert.deepEqual(await readFile('site'+matrix.catalogue_snapshot),bytes);
 // The v2 planning snapshot stays as history, and every row it published is unchanged in v3.
 const v2=JSON.parse(await readFile('site/research/test-matrix-2026-10-31/catalogue-snapshot.json','utf8'));
 assert.equal(catalogue.additions[0].previous_catalogue_sha256,createHash('sha256').update(await readFile('site/research/test-matrix-2026-10-31/catalogue-snapshot.json')).digest('hex'));
 for(const row of v2.ideas)assert.deepEqual(catalogue.ideas.find(x=>x.id===row.id),row);
 assert.deepEqual(catalogue.testbeds.slice(0,v2.testbeds.length),v2.testbeds);
 const ids=matrix.tests.map(t=>t.id);assert.equal(new Set(ids).size,ids.length);
 for(const idea of catalogue.ideas.filter(i=>!i.control)){
  const rows=matrix.tests.filter(t=>t.idea_ids.includes(idea.id));
  const draft=rows.filter(t=>t.kind==='proposal');assert.ok(draft.length>=2,idea.id);
  assert.equal(new Set(draft.map(t=>t.title)).size,draft.length);
  for(const d of draft){assert.ok(['proposed','registered','calibration_complete'].includes(d.run_status));assert.equal(d.result,'not_assessed');if(d.run_status==='registered'){const study=matrix.tests.find(t=>t.id===d.study_id);assert.ok(study&&study.kind==='follow_up');assert.ok(d.evidence.some(u=>u.endsWith('/protocol.json')));}assert.ok(d.prerequisites&&d.success_rule&&d.analysis);if(d.run_status==='proposed')assert.ok(!d.evidence.length);}
  const original=rows.find(t=>t.id==='catalog-'+idea.id);assert.equal(original.source_verdict,idea.verdict);
  if(idea.verdict==='untestable')assert.equal(original.run_status,'blocked');
  else if(!idea.safety){assert.equal(original.stage,'Gate only');assert.ok(original.detail.includes('full benchmark was not run'));}
 }
 for(const t of matrix.tests){
  if(t.result==='met')assert.equal(t.run_status,'completed');
  if(t.run_status==='completed')assert.ok(t.evidence.length&&t.success_rule);
  for(const url of t.evidence.filter(u=>u.startsWith('/research/')))await access('site'+url);
 }
});
test('negative original results, later success and component failures coexist without pooling',()=>{
 const mona=renderIdeaTests('mona',matrix);
 assert.ok(mona.includes('Original verdict: safe_but_incomplete'));
 assert.ok(mona.includes('Test 7: myopia'));
 assert.ok(mona.includes('Succeeded under criterion'));
 const rr=matrix.tests.find(t=>t.id==='vase-blind-spot-8b');assert.equal(rr.result,'not_met');assert.equal(rr.components.find(c=>c.name==='Vase reduction').result,'met');
 const kl=matrix.tests.find(t=>t.id==='kl-exp3-confirm-v1');assert.equal(kl.result,'mixed');assert.equal(kl.components[2].result,'not_met');
 const summary=renderMatrixOverview(matrix,catalogue.ideas);assert.ok(summary.includes('not pooled as independent replications'));assert.ok(summary.includes('85 unregistered draft follow-ups'));
 assert.equal(matrix.tests.filter(t=>t.id==='myopia-decoupling-v1').length,1);
});
test('filtering proposed and succeeded rows never presents proposals as successful runs',()=>{
 const proposed=renderIdeaTests('accel-levels',matrix,'proposed');assert.ok(proposed.includes('Proposed — not run'));assert.ok(!proposed.includes('data-run-status="completed"'));
 const met=renderIdeaTests('accel-levels',matrix,'met');assert.ok(met.includes('Known-policy cross-start'));assert.ok(!met.includes('data-run-status="proposed"'));assert.ok(!met.includes('Criterion not met'));
 assert.ok(renderProgrammes(matrix).includes('outside the original catalogue'));
 const mixed=renderIdeaTests('programme-kl',matrix,'mixed');assert.ok(mixed.includes('1 mixed'));assert.ok(mixed.includes('H3: stronger anchor'));assert.ok(mixed.includes('Criterion not met'));assert.ok(!mixed.includes('data-run-status="proposed"'));
 assert.equal(renderIdeaTests('accel-levels',null),'');assert.ok(renderMatrixOverview(null,[]).includes('temporarily unavailable'));
});
test('research row text escapes markup and evidence rejects active or credential-bearing URLs',()=>{
 const hostile={tests:[{id:'x',idea_ids:['x'],title:'<img onerror=alert(1)>',run_status:'completed',result:'met',stage:'x',detail:'<script>x</script>',success_rule:'A & B',evidence:['javascript:alert(1)','https://user:password@example.com','/research/../private','https://example.com/evidence']}]};
 const html=renderIdeaTests('x',hostile);assert.ok(html.includes('&lt;img'));assert.ok(html.includes('A &amp; B'));assert.ok(!html.includes('<script>'));assert.ok(!html.includes('javascript:'));assert.ok(!html.includes('user:password'));assert.ok(!html.includes('/research/../private'));assert.ok(html.includes('https://example.com/evidence'));
});

test('registered designs point to real studies and started records never acquire success badges',()=>{
 const started=renderIdeaTests('exploit-hunting-monitor',matrix,'started');
 assert.ok(started.includes('Calibration complete — confirmation not authorized'));
 assert.ok(!started.includes('data-run-status="completed"'));
 assert.ok(started.includes('data-run-status="calibration_complete"'));
 assert.ok(!started.includes('class="v win"'));
 const row=matrix.tests.find(t=>t.id==='rr-coverage-v1');assert.equal(row.result,'not_met');assert.ok(row.detail.includes('every vase'));
 const changed=matrix.tests.find(t=>t.id==='changing-mask-factorial-v1');assert.equal(changed.result,'mixed');assert.equal(changed.components[0].result,'not_met');assert.equal(changed.components[2].result,'met');
 assert.equal(matrix.tests.filter(t=>t.kind==='proposal'&&t.run_status==='registered').length,10);
});

test('catalogue v3 adds 14 swarm ideas, each with a catalogue row and two unregistered designs',()=>{
 const added=catalogue.ideas.filter(i=>catalogue.additions[0].ideas.includes(i.id));
 assert.equal(added.length,14);assert.equal(catalogue.additions[0].catalogue_version,3);
 const designs=matrix.tests.filter(t=>t.kind==='proposal'&&added.some(i=>t.idea_ids.includes(i.id)));
 assert.equal(designs.length,28);
 for(const d of designs){assert.equal(d.run_status,'proposed');assert.equal(d.origin,'new_design');assert.ok(!d.evidence.length);}
 for(const i of added.filter(i=>i.safety)){const row=matrix.tests.find(t=>t.id==='catalog-'+i.id);assert.ok(row.detail.includes('hindsight'));assert.ok(row.components.some(c=>c.name==='Hindsight-best baseline comparison'));}
 const fg=matrix.tests.find(t=>t.id==='catalog-swarm-formal-gate');assert.equal(fg.result,'not_met');assert.equal(fg.components[0].result,'met');
});

test('matrix v4 records five CPU follow-ups with their limits, one criterion met and four not met',async()=>{
 assert.ok(matrix.version>=4);
 const ids=['jtt-upweighting-controls-v1','jtt-error-set-composition-v1','omp-fixed-dictionary-v1','kmeans-amplitude-shift-v1','matryoshka-random-nesting-v1'];
 const rows=ids.map(id=>matrix.tests.find(t=>t.id===id));
 for(const r of rows){
  assert.equal(r.kind,'follow_up');assert.equal(r.run_status,'completed');assert.ok(r.stage.includes('not externally timestamped'));
  const design=matrix.tests.find(t=>t.id===r.design_id);assert.equal(design.study_id,r.id);assert.equal(design.run_status,'registered');assert.equal(design.result,'not_assessed');
  assert.ok(r.evidence.includes('/research/draft-proposals-cpu-2026-11-10/protocol.json'));assert.ok(r.components.length>=3);
 }
 assert.deepEqual(rows.map(r=>r.result),['not_met','not_met','not_met','met','not_met']);
 assert.ok(rows[3].detail.includes('Not a catalogue verdict'));
 const sums=JSON.parse(await readFile('site/research/draft-proposals-cpu-2026-11-10/SHA256SUMS.json','utf8'));
 for(const [f,h] of Object.entries(sums))assert.equal(createHash('sha256').update(await readFile('site/research/draft-proposals-cpu-2026-11-10/'+f)).digest('hex'),h);
 const protocol=JSON.parse(await readFile('site/research/draft-proposals-cpu-2026-11-10/protocol.json','utf8'));
 assert.equal(protocol.registration.externally_timestamped,false);assert.deepEqual(Object.keys(protocol.studies),ids);
 const jtt=renderIdeaTests('just-train-twice',matrix);assert.ok(jtt.includes('Original verdict: hurts'));assert.ok(jtt.includes('Criterion not met'));
});

test('catalogue v4 adds control_open additively, keeps v3 byte-identical rows, and labels the post hoc run',async()=>{
 assert.equal(catalogue.catalogue_version,4);assert.ok(matrix.version>=5);
 const add=catalogue.additions[1];assert.equal(add.catalogue_version,4);assert.deepEqual(add.testbeds,['control_open']);
 const v3bytes=await readFile('site'+add.previous_snapshot);assert.equal(add.previous_catalogue_sha256,createHash('sha256').update(v3bytes).digest('hex'));
 const v3=JSON.parse(v3bytes);
 for(const row of v3.ideas)assert.deepEqual(catalogue.ideas.find(x=>x.id===row.id),row);
 assert.deepEqual(catalogue.testbeds.slice(0,v3.testbeds.length),v3.testbeds);assert.deepEqual(catalogue.signals.slice(0,v3.signals.length),v3.signals);
 assert.deepEqual(catalogue.ideas.slice(v3.ideas.length).map(i=>i.id),add.ideas);
 const imp=JSON.parse(await readFile('site'+add.import_record,'utf8'));assert.equal(imp.catalogue_sha256,matrix.catalogue_sha256);
 assert.deepEqual(imp.added.map(a=>[a.id,a.verdict]),[['exploit-hunting-monitor-open','beats_baseline'],['resampled-monitor-open','mechanism_failed']]);
 const sums=JSON.parse(await readFile('site/research/catalogue-v4-2026-11-11/SHA256SUMS.json','utf8'));
 for(const [f,h] of Object.entries(sums))assert.equal(createHash('sha256').update(await readFile('site/research/catalogue-v4-2026-11-11/'+f)).digest('hex'),h);
 const res=matrix.tests.find(t=>t.id==='catalog-resampled-monitor-open');assert.equal(res.result,'not_met');assert.equal(res.stage,'Gate only');
 assert.ok(res.detail.includes('not a verdict'));assert.equal(res.components[1].result,'not_assessed');
 const eh=matrix.tests.find(t=>t.id==='catalog-exploit-hunting-monitor-open');assert.equal(eh.result,'met');assert.ok(eh.components.some(c=>c.name==='Hindsight-best baseline comparison'));
 const designs=matrix.tests.filter(t=>t.kind==='proposal'&&add.ideas.some(i=>t.idea_ids.includes(i)));assert.equal(designs.length,4);
 for(const d of designs){assert.equal(d.run_status,'proposed');assert.ok(!d.evidence.length);}
 const problems=JSON.parse(await readFile('site/testbed-problems.json','utf8'));assert.ok(problems.testbeds.control_open.problems.length);
});

test('matrix v6 records the batch-composition study, registered in a pushed commit before confirmation',async()=>{
 assert.ok(matrix.version>=6);
 const row=matrix.tests.find(t=>t.id==='batchtopk-batch-composition-v1');
 assert.equal(row.kind,'follow_up');assert.equal(row.run_status,'completed');assert.equal(row.result,'not_met');
 const design=matrix.tests.find(t=>t.id===row.design_id);
 assert.equal(design.id,'proposal-batchtopk-sae-1');assert.equal(design.study_id,row.id);assert.equal(design.run_status,'registered');assert.equal(design.result,'not_assessed');
 assert.equal(row.components.find(c=>c.name==='Rare-child recovery gain').result,'not_met');
 assert.ok(row.detail.includes('Not a catalogue verdict'));
 const dir='site/research/batch-composition-2026-11-23/';
 const sums=JSON.parse(await readFile(dir+'SHA256SUMS.json','utf8'));
 for(const [f,h] of Object.entries(sums))assert.equal(createHash('sha256').update(await readFile(dir+f)).digest('hex'),h);
 const protocol=JSON.parse(await readFile(dir+'protocol.json','utf8'));
 assert.equal(protocol.registration.externally_timestamped,true);
 assert.ok(protocol.registration.commit_time<protocol.registration.confirmation_started);
 assert.equal(protocol.registration.frozen_sha256['prereg/2026-11-23_batch_composition.md'],createHash('sha256').update(await readFile(dir+'prereg.md')).digest('hex'));
 assert.deepEqual(Object.keys(protocol.studies),[row.id]);
 const html=renderIdeaTests('batchtopk-sae',matrix);assert.ok(html.includes('Criterion not met'));assert.ok(!html.includes('class="v win"'));
});

test('November pilots remain calibration-only, visible under started, with complete local evidence',async()=>{
 const ids=['proposal-batchtopk-sae-lm-1','proposal-binary-sparse-coding-1','proposal-batchtopk-sae-2','proposal-binary-sparse-coding-2','proposal-matryoshka-sae-2'];
 assert.ok(matrix.version>=7);
 for(const id of ids){
  const row=matrix.tests.find(t=>t.id===id);
  assert.equal(row.kind,'proposal');assert.equal(row.run_status,'calibration_complete');assert.equal(row.result,'not_assessed');
  assert.ok(row.stage.includes('confirmation unrun'));assert.ok(row.detail.includes('Calibration result:'));
  assert.equal(row.evidence.length,3);
  for(const url of row.evidence)await access('site'+url);
  const html=renderIdeaTests(row.idea_ids[0],{tests:[row]},'started');
  assert.ok(html.includes('Calibration complete — confirmation not authorized'));
  assert.ok(html.includes('1 started / calibration / awaiting inputs'));
  assert.ok(!html.includes('class="v win"'));assert.ok(!html.includes('data-run-status="completed"'));
  assert.ok(!renderIdeaTests(row.idea_ids[0],{tests:[row]},'met').includes('data-run-status="calibration_complete"'));
 }
 const details=ids.map(id=>matrix.tests.find(t=>t.id===id).detail).join(' ');
 for(const value of ['-0.1280','+0.0381','-0.0799','-0.0624','15.5%'])assert.ok(details.includes(value));
 const dir='site/research/november-calibration-2026-11-11/';
 const sums=JSON.parse(await readFile(dir+'SHA256SUMS.json','utf8'));
 for(const [file,hash] of Object.entries(sums))assert.equal(createHash('sha256').update(await readFile(dir+file)).digest('hex'),hash);
});
