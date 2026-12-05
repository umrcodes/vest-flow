// Focused regressions for 0.10.2. Execution remains deferred by user request.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const core=require('../extension/engine.js'),base=require('../extension/config.js');
require('../extension/markets.js');
const metadata={symbols:[
  {symbol:'NDX-USD-PERP',displaySymbol:'NQ-PERP',assetId:103,minTickSize:'0.25',tickSizes:['0.25']},
  {symbol:'ES-USD-PERP',displaySymbol:'ES-PERP',assetId:104,minTickSize:'0.25',tickSizes:['0.25']}
]};
const config=page=>globalThis.VestLensMarkets.resolve(base,metadata,page);
function create(page='NQ-PERP'){
  const c=config(page),market=new core.Market(c);market.setReference(c.reference_id);return market;
}
function event(m,kind,at,overrides={}){
  const data=kind==='ticker'?{symbol:m.config.symbol,indexPrice:'100',markPrice:'100',status:'TRADING',...overrides}
    :kind==='trades'?{id:'trade-1',time:Math.round(at*1000),price:'102',qty:'1',...overrides}
    :{bids:[['101','1']],asks:[['103','1']],...overrides};
  return core.parse(JSON.stringify({channel:m.config.symbol+'@'+kind,tsMs:Math.round(at*1000),data}),m.config);
}
function feed(m,at,wall=1000,mono=50){
  m.consume(event(m,'ticker',at),wall,mono);m.consume(event(m,'depth_0.25',at),wall,mono);
  return m.snapshot(wall,mono,true)[0];
}

for(const page of ['NQ-PERP','ES-PERP'])test('300ms clock lead keeps '+page+' live and recorded across restore',()=>{
  const m=create(page),s=feed(m,1000.3);
  assert.equal(s.status,'LIVE');assert.equal(s.premium.points,2);assert.equal(s.premium.at,1000.3);
  assert.equal(s.premium.ready,false);assert.equal(s.premium.alert,false);
  assert.ok(s.book_age_seconds<0);
  for(const interval of [5,15]){
    const history=m.archive.candles(m.contract_key,1000,900,interval);
    assert.equal(history.observations,1);assert.equal(history.last_at,1000.3);
  }
  const restarted=create(page);restarted.archive.restore([...m.archive.rows.values()],1000);
  assert.equal(restarted.archive.skipped,0);
  assert.equal(restarted.archive.candles(m.contract_key,1000,900,5).observations,1);
  assert.equal(feed(restarted,1000.4).status,'LIVE');
  assert.equal(restarted.archive.candles(m.contract_key,1000,900,5).observations,2);
});

test('one-second clock tolerance is bounded and larger errors are explained',()=>{
  assert.equal(feed(create(),1001).status,'LIVE');
  const m=create(),s=feed(m,1001.001);
  assert.equal(s.status,'PAUSED');assert.equal(s.premium,null);assert.match(s.reason,/Sync the system clock/);
  assert.equal(m.archive.rows.size,0);
  assert.equal(feed(m,1000.3).status,'LIVE');
  const tickerOnly=create();tickerOnly.consume(event(tickerOnly,'depth_0.25',1000.2),1000,50);
  tickerOnly.consume(event(tickerOnly,'ticker',1002),1000,50);
  assert.match(tickerOnly.snapshot(1000,50,true)[0].reason,/index timestamp.*Sync the system clock/);
});

test('future index relative to the book is never matched, even within clock tolerance',()=>{
  const m=create();
  m.consume(event(m,'ticker',1000.1),1000,50);
  m.consume(event(m,'ticker',1000.4,{indexPrice:'200'}),1000,50);
  m.consume(event(m,'depth_0.25',1000.3),1000,50);
  assert.equal(m.snapshot(1000,50,true)[0].premium.index,100);
  const unmatched=create();
  unmatched.consume(event(unmatched,'ticker',1000.4),1000,50);
  unmatched.consume(event(unmatched,'depth_0.25',1000.3),1000,50);
  assert.equal(unmatched.snapshot(1000,50,true)[0].premium,null);
});

test('wall-age, receive-age, monotonic-clock and halted-market barriers remain',()=>{
  const stale=create();assert.equal(feed(stale,994.999).premium,null);
  const m=create();feed(m,1000.3);
  assert.equal(m.snapshot(1000,55.001,true)[0].premium,null);
  assert.equal(m.snapshot(1000,49.9,true)[0].premium,null);
  assert.equal(m.snapshot(1005.301,50,true)[0].premium,null);
  m.consume(event(m,'ticker',1000.4,{status:'HALTED'}),1000,50);
  assert.equal(m.snapshot(1000,50,true)[0].status,'PAUSED');
});

test('out-of-order and revised depth still interrupt the accepted observation',()=>{
  const m=create();feed(m,1000.3);
  m.consume(event(m,'depth_0.25',1000.2),1000,50);
  assert.equal(m.snapshot(1000,50,true)[0].premium,null);
  m.consume(event(m,'depth_0.25',1000.3,{bids:[['103','1']],asks:[['105','1']]}),1000,50);
  assert.equal(m.snapshot(1000,50,true)[0].premium,null);
});

test('future history beyond the tolerance is rejected; bucket-boundary history is retained',()=>{
  const m=create();feed(m,1005.2,1004.9);
  assert.equal(m.archive.candles(m.contract_key,1004.9,900,5).observations,1);
  const history=new core.History();history.restore([...m.archive.rows.values()],1004.9);
  assert.equal(history.skipped,0);
  const tooEarly=new core.History();tooEarly.restore([...m.archive.rows.values()],1004);
  assert.equal(tooEarly.rows.size,0);assert.equal(tooEarly.skipped,2);
  history.append({at:1006.1,gap:2,mid:102,contract:m.contract_key,segment_id:'x',samples:2},1004.9);
  assert.equal(history.candles(m.contract_key,1004.9,900,5).observations,1);
});

test('unsubscribed trade messages are rejected before parsing their timestamps',()=>{
  const m=create();assert.throws(()=>event(m,'trades',1000.3),/Unrequested channel/);
});
