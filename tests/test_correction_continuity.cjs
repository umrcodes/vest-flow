const {test}=require('node:test'),assert=require('node:assert/strict');
const core=require('../extension/engine.js'),fixtures=require('./fixtures/markets.cjs');
const ticker=(at,index=100)=>({kind:'ticker',at,index,mark:index,status:'TRADING',valid:true});
const book=(at,mid=110)=>({kind:'depth',at,mid,bid:mid-.25,ask:mid+.25,valid:true});
function make(symbol='NQ-PERP'){
  const m=new core.Market(fixtures.config(symbol));m.setReference(m.config.reference_id);return m;
}
function feed(m,at,mid=110,index=100){m.consume(ticker(at,index),at,at);m.consume(book(at,mid),at,at);return m.snapshot(at,at,true)[0];}

for(const symbol of ['NQ-PERP','ES-PERP','BTC-PERP'])test(symbol+': correction excludes every affected bucket and survives restore',()=>{
  const m=make(symbol);const safe=feed(m,89,102).last_reading;
  feed(m,104);
  m.consume(book(105.5),105.5,105.5);m.snapshot(105.5,105.5,true);
  const before=structuredClone([...m.archive.rows.values()]);
  m.consume(ticker(104,110),105.6,105.6);
  const s=m.snapshot(105.6,105.6,true)[0];
  assert.equal(s.premium,null);assert.deepEqual(s.last_reading,safe);assert.equal(m.model.samples,0);
  assert.equal(s.reading_invalidated_through,105.5);
  for(const interval of [5,15,60,300]){
    const h=m.archive.candles(m.contract_key,106,900,interval);
    assert.equal(h.observations,1);assert.equal(h.excluded_observations,2);
    assert.ok(h.bars.every(b=>b.gap.high===2));
  }
  // Both resolutions crossed a bucket boundary; all four damaged rows persist.
  assert.equal([...m.archive.rows.values()].filter(r=>r.invalidated_through===105.5).length,4);
  const restored=make(symbol);restored.archive.restore([...m.archive.rows.values()],106);restored.restoreLastReading(106);
  assert.equal(restored.last_reading.at,89);assert.equal(restored.last_reading.points,2);assert.equal(restored.model.samples,0);
  restored.archive.restore(before,106); // delayed pre-correction disk read
  assert.equal(restored.archive.candles(restored.contract_key,106,900,15).observations,1);
  feed(m,106,112,110);assert.equal(m.model.samples,1);assert.equal(m.last_reading.points,2);
  assert.equal(m.archive.candles(m.contract_key,106,900,15).observations,1); // still a disputed OHLC bucket
  feed(m,120,113,110);assert.equal(m.archive.candles(m.contract_key,120,900,15).observations,2);
});

test('identical duplicates and ordinary later tickers do not restart learning or alter frozen pairs',()=>{
  const m=make();feed(m,100);const before=m.model.samples,segment=m.segment;
  m.consume(ticker(100),100.1,100.1);m.consume({...ticker(100),mark:999},100.2,100.2);
  assert.equal(m.snapshot(100.2,100.2,true)[1],null);assert.equal(m.model.samples,before);assert.equal(m.segment,segment);
  m.consume(ticker(100.5,105),100.5,100.5);
  assert.equal(m.snapshot(100.5,100.5,true)[0].premium.points,10);
  m.consume(book(101,110),101,101);const next=m.snapshot(101,101,true)[0];
  assert.equal(next.premium.points,5);assert.equal(next.premium.baseline,10);assert.equal(m.segment,segment);
});

test('a correction to an unconsumed index does not invalidate good observations',()=>{
  const m=make();feed(m,100);m.consume(ticker(101,101),101,101);m.consume(ticker(101,102),101.1,101.1);
  assert.equal(m.snapshot(101.1,101.1,true)[0].premium.points,10);assert.equal(m.model.samples,1);
  assert.equal(m.archive.invalidatedThrough.size,0);
});

test('a later causal ticker is a new observation, not a revision of an already frozen pair',()=>{
  const m=make();m.consume(ticker(100),101,101);m.consume(book(101),101,101);m.snapshot(101,101,true);
  m.consume(ticker(100.5,102),101.1,101.1);
  const [s,row]=m.snapshot(101.1,101.1,true);assert.equal(row,null);assert.equal(s.premium.index,100);
  assert.equal(m.archive.invalidatedThrough.size,0);assert.equal(m.model.samples,1);
  m.consume(book(102),102,102);assert.equal(m.snapshot(102,102,true)[0].premium.index,102);
});

test('delayed corrected history cannot leave an already replayed reading or trained model valid',()=>{
  const old=make();feed(old,89,102);feed(old,100);
  old.consume(ticker(100,110),100.1,100.1);
  const restarted=make();feed(restarted,100);feed(restarted,100.2,111,110);
  restarted.archive.restore([...old.archive.rows.values()],100.3);restarted.restoreLastReading(100.3);
  assert.equal(restarted.model.samples,0);
  // The newer exact reading is valid display-only; its old baseline is not.
  assert.equal(restarted.last_reading.at,100.2);
  assert.equal(restarted.last_reading.baseline,null);assert.equal(restarted.last_reading.deviation,null);
  assert.equal(restarted.archive.candles(restarted.contract_key,100.3,900,15).observations,1);
  const repeat=make();feed(repeat,100);repeat.archive.restore([...old.archive.rows.values()],100.3);repeat.restoreLastReading(100.3);
  assert.equal(repeat.last_reading.at,89);assert.equal(repeat.last_reading.points,2);
});

for(const delay of [4.9,5,5.1,9,10])test('continuity uses the previous pair expiry at '+delay+' seconds',()=>{
  const m=make();feed(m,100);m.model.candidate_start=100;m.model.candidate_side=1;
  const before=m.model.samples,segment=m.segment,reading=m.last_reading;
  m.consume(ticker(100+delay),100+delay,100+delay);m.consume(book(100+delay),100+delay,100+delay);
  if(delay>5){assert.equal(m.model.candidate_start,null);assert.notEqual(m.segment,segment);}
  else assert.equal(m.model.candidate_start,100);
  assert.equal(m.model.samples,before);assert.deepEqual(m.last_reading,reading);
});

test('an already aged index expires before five seconds after the last snapshot',()=>{
  const m=make();m.consume(ticker(99),103,103);m.consume(book(100),103,103);m.snapshot(103,103,true);
  m.model.candidate_start=100;m.model.candidate_side=1;
  m.consume(ticker(104.1),104.1,104.1);m.consume(book(104.1),104.1,104.1);
  assert.equal(m.model.candidate_start,null); // only 1.1s elapsed, but the prior index expired
});

test('a revision after a restart invalidates overlapping saved observations ahead of the replay',()=>{
  const old=make();feed(old,89,102);feed(old,101,110);
  const m=make();m.archive.restore([...old.archive.rows.values()],101);m.restoreLastReading(101);
  feed(m,100);m.consume(ticker(100,110),101,101);
  assert.equal(m.archive.invalidatedThrough.get(m.contract_key),101);
  assert.equal(m.archive.candles(m.contract_key,101,900,15).observations,1);
});

test('corrupt future correction metadata cannot block live data indefinitely',()=>{
  const old=make();feed(old,100);
  const rows=[...old.archive.rows.values()].map(r=>({...r,invalidated_through:9999}));
  const m=make();m.archive.restore(rows,101);assert.equal(m.archive.invalidatedThrough.size,0);
  assert.equal(feed(m,102).status,'LIVE');
});

test('duplicate receives cannot extend the source freshness deadline',()=>{
  const m=make();feed(m,100);m.model.candidate_start=100;m.model.candidate_side=1;
  m.consume(ticker(100),104,104);m.consume(book(100),104,104);m.snapshot(104,104,true);
  m.checkContinuity(105.1,105.1);assert.equal(m.model.candidate_start,null);
  assert.equal(m.last_reading.at,100);assert.equal(m.model.samples,1);
});
