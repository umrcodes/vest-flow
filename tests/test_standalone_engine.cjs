const {test}=require('node:test');
const assert=require('node:assert/strict');
const core=require('../extension/engine.js'),fixtures=require('./fixtures/markets.cjs');
const cfg=(symbol='NDX-USD-PERP')=>fixtures.config(symbol),config=cfg();
const raw=(kind,at,data,c=config)=>JSON.stringify({channel:c.symbol+'@'+kind,tsMs:at*1000,data});
const ticker=(at,index=100,status='TRADING',c=config)=>core.parse(raw('ticker',at,{symbol:c.symbol,indexPrice:String(index),markPrice:String(index+1),status},c),c);
const depth=(at,bid=99,ask=101,c=config)=>core.parse(raw('depth_0.25',at,{bids:[[String(bid),'2']],asks:[[String(ask),'3']]},c),c);
const market=(c=config)=>new core.Market(c);

test('large finite book prices produce a finite midpoint without sum overflow',()=>{
  const e=core.parse(raw('depth_0.25',100,{bids:[['9e307','1']],asks:[['1e308','1']]}),config);
  assert.equal(e.valid,true);assert.ok(Number.isFinite(e.mid));assert.equal(e.mid,9.5e307);
});
test('overflowing baseline changes do not mutate learned state or alert persistence',()=>{
  const b=new core.Baseline(config.settings,config.tick_size);b.observe(100,-1e308);
  const before=JSON.stringify(b);
  assert.throws(()=>b.observe(101,1e308),/Non-finite baseline/);assert.equal(JSON.stringify(b),before);
  assert.ok(Number.isFinite(b.observe(102,-1e308).threshold));
});
test('overflowing premium ratios do not enter history or the retained reading',()=>{
  const m=market();feed(m,100,101,103);
  const reading={...m.last_reading},count=m.archive.rows.size;
  m.consume(ticker(101,1e-308),101,101);m.consume(depth(101),101,101);
  assert.throws(()=>m.snapshot(101,101,true),/Non-finite premium/);
  assert.deepEqual(m.last_reading,reading);assert.equal(m.archive.rows.size,count);
});
function feed(m,at,bid=99,ask=101,index=100){m.consume(ticker(at,index,'TRADING',m.config),at,at);m.consume(depth(at,bid,ask,m.config),at,at);return m.snapshot(at,at,true);}

for(const symbol of ['NDX-USD-PERP','ES-USD-PERP'])test('public premium is generic: '+symbol,()=>{
  const m=market(cfg(symbol)),[s,row]=feed(m,100,101,103);
  assert.equal(s.status,'LIVE');assert.equal(s.premium.points,2);assert.equal(s.premium.bps,200);assert.equal(row.contract,`vest|${symbol}|unmapped`);
});
test('a revised sampled index invalidates the quote and restarts learning without replay',()=>{
  const m=market(),[first]=feed(m,100,101,103);
  m.consume(ticker(100,99),100.1,100.1);const [same,row]=m.snapshot(100.1,100.1,true);
  assert.equal(first.premium.points,2);assert.equal(row,null);assert.equal(same.premium,null);
  assert.equal(m.model.samples,0);assert.equal(same.last_reading,null);
  m.consume(depth(101,109,111),101,101);const [next]=m.snapshot(101,101,true);
  assert.equal(next.premium.points,11);assert.equal(next.premium.baseline,null);assert.equal(next.premium.ready,false);
});
test('future index and invalid ticker barriers are not skipped',()=>{
  const m=market();feed(m,100);
  m.consume(ticker(101,200),101,101);assert.equal(m.snapshot(101,101,true)[0].premium.index,100);
  m.consume({...ticker(101),valid:false},101,101);m.consume(depth(101),101,101);
  assert.equal(m.snapshot(101,101,true)[0].premium,null);
  assert.equal(feed(m,102)[0].status,'LIVE');
});
test('revised book at the same source timestamp remains invalid until a later snapshot',()=>{
  const m=market();feed(m,100);m.consume(depth(100,101,103),100,100);
  assert.equal(m.snapshot(100,100,true)[0].quote,null);
  m.consume(depth(100,101,103),100,100);assert.equal(m.snapshot(100,100,true)[0].premium,null);
  assert.equal(feed(m,101,101,103)[0].premium.points,2);
});
test('stale, future receive clocks, halted ticker and disconnect suppress premium',()=>{
  const m=market();feed(m,100);assert.equal(m.snapshot(106,106,true)[0].quote,null);
  assert.equal(m.snapshot(100,99,true)[0].quote,null);
  m.consume(depth(106),106,106);assert.equal(m.snapshot(106,106,true)[0].status,'PARTIAL');
  m.consume(ticker(106,100,'HALTED'),106,106);assert.equal(m.snapshot(106,106,true)[0].status,'PAUSED');
  m.disconnect();assert.equal(m.snapshot(106,106,false)[0].premium,null);
});
test('unsupported deltas, malformed prices, unordered/crossed books fail closed',()=>{
  const bad=[{bids:[['99','1']],asks:[['101','2']],sequence:1},{bids:[['NaN','1']],asks:[['101','2']]},
    {bids:[[99,'1']],asks:[['101','2']]},{bids:[['99','1'],['100','2']],asks:[['101','2']]},
    {bids:[['102','1']],asks:[['101','2']]},{bids:[],asks:[]}];
  for(const d of bad){const m=market();feed(m,100);const e=core.parse(raw('depth_0.25',101,d),config);assert.equal(e.valid,false);m.consume(e,101,101);assert.equal(m.snapshot(101,101,true)[0].quote,null);}
  assert.throws(()=>core.parse('[]',config));assert.throws(()=>core.parse(raw('unknown',101,{}),config));
});
test('book and ticker alone supply premium and price history; trade input is rejected',()=>{
  const m=market();feed(m,100,101,103);
  assert.deepEqual(core.channels(config),[config.symbol+'@depth_0.25',config.symbol+'@ticker']);
  assert.throws(()=>core.parse(raw('trades',100,{id:'unused',time:100000,price:'102',qty:'1'}),config),/Unrequested/);
  const result=m.snapshot(100,100,true)[0];
  for(const key of ['trades','prices','premiums','trade_ids'])assert.equal(key in m,false);
  for(const key of ['trades','price_range','premium_range'])assert.equal(key in result,false);
  assert.equal(result.premium.points,2);
  assert.equal(m.archive.candles(m.contract_key,100,900,15).bars[0].price.close,102);
});

test('roll context resets live baseline but isolates retained chart history',()=>{
  const m=market(),[,row]=feed(m,100);m.setReference('NQH27-CME');feed(m,101);
  assert.equal(m.model.samples,1);assert.equal(m.archive.candles(row.contract,101,900,15).observations,1);
  assert.equal(m.archive.candles(m.contract_key,101,900,15).observations,1);
  assert.equal(core.reference(config,Date.parse('2027-01-01T00:00:00Z')/1000),'index:103');
});
test('history retains OHLC, deviation and interrupted gaps at all intervals',()=>{
  const h=new core.History();let samples=0;
  for(const [at,gap,seg] of [[600,8,'a'],[605,15,'a'],[610,3,'a'],[615,12,'a'],[780,20,'b']])h.append({at,gap,baseline:10,contract:'ref',segment_id:seg,samples:++samples},900);
  const r=h.candles('ref',900,900,60);assert.deepEqual(r.bars[0].gap,{open:8,high:15,low:3,close:12});
  assert.deepEqual(r.bars[0].deviation,{open:-2,high:5,low:-7,close:2});assert.equal(r.bars[1].break_before,true);assert.equal(r.observations,5);
  for(const interval of [15,60,300])assert.equal(h.candles('ref',900,900,interval).observations,5);
  const restored=new core.History();restored.restore(structuredClone([...h.rows.values()]),900);
  restored.append({at:781,gap:25,baseline:10,contract:'ref',segment_id:'restart',samples:1},900);
  assert.equal(restored.candles('ref',900,900,15).bars.at(-1).interrupted,true);
  assert.equal(new core.Market(config).model.samples,0);restored.prune(605701);assert.equal(restored.rows.size,0);
});
test('settings and metadata reject invalid identities or non-finite values',()=>{
  for(const value of [null,{}, {...config.settings,sigma_multiple:true},{...config.settings,sigma_multiple:Infinity},{...config.settings,extra:1}])assert.throws(()=>core.settings(value));
  assert.throws(()=>core.metadata(config,{symbols:[{symbol:config.symbol,assetId:999,tickSizes:['0.25']}]}));
  core.metadata(config,fixtures.metadata);
});
test('damaged or future-dated persisted history is skipped without priming the model',()=>{
  const h=new core.History();
  h.restore([null,{at:90,contract:'ref',count:1,first_at:90,last_at:200,gap:{open:1,high:1,low:1,close:1},baseline:null,deviation:null}],100);
  assert.equal(h.rows.size,0);assert.equal(h.skipped,2);
});
test('baseline matches archived Python calculations including spikes, persistence and resets',()=>{
  const vectors=require('./fixtures/standalone_baseline_parity.json');
  for(const vector of vectors){const m=new core.Baseline(vector.settings,vector.tick);
    for(const row of vector.rows){const got=m.observe(row.at,row.gap);for(const [key,value] of Object.entries(row.expected)){
      if(typeof value==='number')assert.ok(Math.abs(got[key]-value)<1e-8,`${vector.name} ${row.at} ${key}`);else assert.equal(got[key],value);
    }}
  }
});

for(const symbol of ['NDX-USD-PERP','ES-USD-PERP'])test('rejected tickers cannot lower the source watermark: '+symbol,()=>{
  const c=cfg(symbol),m=market(c);
  m.consume(ticker(101,30000,'TRADING',c),102,102);
  for(const at of [99,100]){m.consume(ticker(at,30020,'TRADING',c),102.2,102.2);assert.equal(m.ticker,null);}
  m.consume(depth(102,29999,30001,c),102.2,102.2);assert.equal(m.snapshot(102.2,102.2,true)[0].premium,null);
  m.disconnect();m.consume(ticker(100.5,30020,'TRADING',c),102.3,102.3);assert.equal(m.ticker,null);
  m.consume(ticker(102,30000,'TRADING',c),102.3,102.3);
  assert.equal(m.snapshot(102.3,102.3,true)[0].premium,null); // reconnect still needs its own book
  m.consume(depth(102.3,29999,30001,c),102.3,102.3);
  assert.equal(m.snapshot(102.3,102.3,true)[0].premium.points,0);
});

test('HALTED and invalid ticker messages break persistence before the next snapshot',()=>{
  for(const invalid of [false,true]){
    const m=new core.Market(config,{...config.settings,warmup_seconds:60,minimum_samples:10,persistence_seconds:5});
    for(let at=100;at<165;at++)feed(m,at);
    for(let at=165;at<170;at++)feed(m,at,124,126);
    assert.equal(m.model.candidate_start,165);const segment=m.segment;
    m.consume({...ticker(169.9,100,invalid?'TRADING':'HALTED'),valid:!invalid},169.9,169.9);
    assert.equal(m.model.candidate_start,null);assert.notEqual(m.segment,segment);
    const s=feed(m,170,124,126)[0];assert.equal(s.premium.alert,false);assert.equal(m.model.candidate_start,170);
    let latest;for(let at=171;at<=175;at++)latest=feed(m,at,124,126)[0];assert.equal(latest.premium.alert,true);
  }
});

test('an aligned halted ticker cannot be used just because a newer ticker is trading',()=>{
  const m=market();feed(m,100);
  m.consume(ticker(101,100,'HALTED'),102,102);m.consume(ticker(102,100),102,102);
  m.consume(depth(101),102,102);assert.equal(m.snapshot(102,102,true)[0].premium,null);
});

test('restored history rejects fresh older/equal replays without damaging the candle',()=>{
  const m=market();m.setReference('NQZ26-CME');const old=new core.History();
  old.append({at:609,gap:10,baseline:9,contract:m.contract_key,segment_id:'old',samples:1},610);
  m.archive.restore([...old.rows.values()],610);
  for(const at of [606,609]){
    m.consume(ticker(at,30000),610,100);m.consume(depth(at,30004,30006),610,100);m.snapshot(610,100,true);
  }
  const bar=[...m.archive.rows.values()][0];assert.equal(bar.first_at,609);assert.equal(bar.last_at,609);assert.equal(bar.gap.close,10);assert.equal(bar.count,1);
  const again=new core.History();again.restore([...m.archive.rows.values()],611);assert.equal(again.skipped,0);
  m.consume(ticker(611,30000),611,101);m.consume(depth(611,30011,30013),611,101);m.snapshot(611,101,true);
  assert.equal([...m.archive.rows.values()][0].gap.close,12);assert.equal(m.model.samples,3);
});

test('late history restoration preserves newer live observations and avoids overlap double counting',()=>{
  const row=(at,gap)=>({at,gap,baseline:10,contract:'ref',segment_id:'run',samples:at});
  const old=new core.History();old.append(row(601,1),610);old.append(row(605,5),610);
  const live=new core.History();live.append(row(609,9),610);live.restore([...old.rows.values()],610);
  let bar=[...live.rows.values()][0];assert.equal(bar.first_at,601);assert.equal(bar.last_at,609);assert.equal(bar.count,3);assert.equal(bar.gap.close,9);
  live.restore([...old.rows.values()],610);bar=[...live.rows.values()][0];assert.equal(bar.count,3);assert.equal(live.restore_overlaps,2);
  live.append(row(604,4),610);assert.equal(bar.last_at,609);
  const earlier=new core.History();earlier.append(row(602,2),610);earlier.restore([...old.rows.values()],610);
  assert.equal([...earlier.rows.values()][0].last_at,605);earlier.append(row(604,4),610);assert.equal([...earlier.rows.values()][0].last_at,605);
});
