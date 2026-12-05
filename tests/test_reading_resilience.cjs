const {test}=require('node:test');
const assert=require('node:assert/strict');
const core=require('../extension/engine.js'),fixtures=require('./fixtures/markets.cjs');
function make(symbol='NQ-PERP'){
  const m=new core.Market(fixtures.config(symbol));m.setReference(m.config.reference_id);return m;
}
function feed(m,at,mid=102,index=100){
  m.consume({kind:'ticker',at,index,mark:index,status:'TRADING',valid:true},at,at);
  m.consume({kind:'depth',at,bid:mid-.25,ask:mid+.25,mid,valid:true},at,at);
  return m.snapshot(at,at,true)[0];
}
for(const symbol of ['BTC-PERP','NQ-PERP','ES-PERP','AUD-USD-PERP'])test(symbol+': delayed comparisons keep display only, without relaxing timing or advancing history',()=>{
  const m=make(symbol);feed(m,100);const live=feed(m,101,103),held=live.last_reading,samples=m.model.samples;
  assert.equal(held.deviation,1);assert.equal(held.ready,undefined);assert.equal(held.alert,undefined);
  // A fresh book with an index over 2s older must not enter analytics.
  m.consume({kind:'depth',at:104,bid:107,ask:109,mid:108,valid:true},104,104);
  const waiting=m.snapshot(104,104,true)[0];assert.equal(waiting.premium,null);assert.equal(waiting.status,'PARTIAL');
  assert.deepEqual(waiting.last_reading,held);assert.equal(m.model.samples,samples);
  assert.equal(m.archive.candles(m.contract_key,104,900,15).observations,2);
  m.disconnect();m.configure(m.settings);
  const offline=m.snapshot(10000,10000,false)[0];assert.equal(offline.premium,null);assert.deepEqual(offline.last_reading,held);
  assert.equal(m.model.samples,0);assert.equal(m.model.candidate_start,null);
  assert.equal(feed(m,10001,105).last_reading.points,5);
});
test('a changed reference cannot inherit the previous comparison',()=>{
  const m=make();feed(m,100);m.setReference('different-index');
  assert.equal(m.snapshot(110,110,false)[0].last_reading,null);
});
test('saved exact-observation history supplies display after restart, never a live baseline',()=>{
  const old=make();feed(old,100);feed(old,101,103);
  const m=make();m.archive.restore([...old.archive.rows.values()],200);m.restoreLastReading(200);
  const s=m.snapshot(200,200,false)[0];assert.equal(s.premium,null);assert.equal(s.status,'PAUSED');
  assert.equal(s.last_reading.points,3);assert.equal(s.last_reading.deviation,1);assert.equal(s.last_reading.at,101);
  assert.equal(s.last_reading.restored,true);assert.equal(s.last_reading.threshold,null);
  assert.equal(m.model.samples,0);assert.equal(m.model.mean,null);assert.equal(m.archive.dirty.size,0);
  assert.equal(m.archive.candles(m.contract_key,200,900,15).observations,2);
  // An accepted quote can still predate a just-restored archive close.
  feed(m,100.5,104);assert.equal(m.last_reading.at,101);assert.equal(m.last_reading.points,3);
});
test('legacy, missing, mismatched-time, future and other-market prices cannot seed display',()=>{
  const old=make();feed(old,100);feed(old,101,103);
  const row=[...old.archive.rows.values()][0];
  for(const changed of [{price:null},{price_last_at:100},{contract:'other-market'},{last_at:1001},{gap:null}]){
    const m=make();m.archive.restore([{...row,...changed}],200);m.restoreLastReading(200);
    assert.equal(m.snapshot(200,200,false)[0].last_reading,null);
  }
  const m=make();m.archive.restore([row],200);m.restoreLastReading(200,new Set());
  assert.equal(m.snapshot(200,200,false)[0].last_reading,null);
});
test('late history restore never replaces newer live display',()=>{
  const old=make();feed(old,100);const m=make();feed(m,200,110);
  m.archive.restore([...old.archive.rows.values()],200);m.restoreLastReading(200);
  assert.equal(m.snapshot(200,200,true)[0].last_reading.points,10);
});
