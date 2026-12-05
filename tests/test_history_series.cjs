const {test}=require('node:test'),assert=require('node:assert/strict');
const {History}=require('../extension/engine.js');
const row=(at,gap=2,mid=30000)=>({at,gap,mid,baseline:1,contract:'ref',segment_id:'one',samples:at});
test('fine bars and coarse bars retain independent observed OHLC and prices',()=>{
 const h=new History();for(const [at,gap,mid] of [[600,2,100],[604,4,102],[606,-1,99],[614,3,101]])h.append(row(at,gap,mid),615);
 const fine=h.candles('ref',615,900,5),coarse=h.candles('ref',615,900,15);
 assert.equal(fine.bars.length,3);assert.equal(coarse.bars.length,1);assert.equal(fine.observations,4);assert.equal(coarse.observations,4);
 assert.deepEqual(coarse.bars[0].price,{open:100,high:102,low:99,close:101});assert.equal(coarse.price_observations,4);
 assert.deepEqual(coarse.bars[0].deviation,{open:1,high:3,low:-2,close:2});
});
test('three-day archive stays bounded; five-second detail expires after one hour',()=>{
 const now=2000100,h=new History();for(let at=now-604800;at<=now;at+=300)h.append(row(at),at);
 const recent=h.candles('ref',now,259200,300);assert.ok(recent.bars.length<=865&&recent.bars.length>=864);
 assert.throws(()=>h.candles('ref',now,604800,300));
 const fine=[...h.rows.values()].filter(r=>r.resolution_seconds===5);assert.ok(fine.every(r=>r.at+5>=now-3600));assert.ok(fine.length<=13);
 assert.throws(()=>h.candles('ref',now,604800,5));assert.throws(()=>h.candles('ref',now,86400,15));
});
test('legacy history never invents instrument prices; damaged optional prices do not erase gaps',()=>{
 const h=new History();h.append(row(600),610);const rows=structuredClone([...h.rows.values()]);
 for(const r of rows){delete r.price;delete r.price_count;delete r.price_first_at;delete r.price_last_at;}
 const restored=new History();restored.restore(rows,610);const legacy=restored.candles('ref',610,900,15);assert.equal(legacy.observations,1);assert.equal(legacy.price_observations,0);
 for(const r of rows){r.price={open:1,high:0,low:2,close:1};r.price_count=1;}
 const damaged=new History();damaged.restore(rows,610);assert.equal(damaged.candles('ref',610,900,15).observations,1);assert.equal(damaged.skipped_price,2);
});
test('missing intervals and new sessions are explicitly interrupted',()=>{
 const h=new History();h.append(row(600),700);h.append({...row(602),segment_id:'two'},700);h.append(row(690),700);
 const result=h.candles('ref',700,900,15);assert.equal(result.bars.length,2);assert.equal(result.bars[0].interrupted,true);assert.equal(result.bars[1].break_before,true);
});
test('restored tiny instrument prices survive without losing precision',()=>{
 const h=new History();h.append(row(600,.00001,.65001),610);h.append(row(601,.00002,.65002),610);
 const restored=new History();restored.restore([...h.rows.values()],610);const bar=restored.candles('ref',610,900,15).bars[0];assert.equal(bar.price.close,.65002);assert.equal(bar.price_count,2);
});

test('full-density retention and restart drop four-day-old candles but keep current OHLC',()=>{
 const now=2000100,h=new History();
 for(let at=now-4*86400;at<=now;at+=5)h.append(row(at),at);
 h.prune(now,true);
 const coarse=[...h.rows.values()].filter(r=>r.resolution_seconds===15),fine=[...h.rows.values()].filter(r=>r.resolution_seconds===5);
 assert.ok(coarse.length>=17280&&coarse.length<=17282);assert.ok(fine.length>=720&&fine.length<=722);
 const old=new History();old.append(row(now-4*86400),now-4*86400);
 const expired=new History();expired.append(row(now-4*86400),now);
 assert.equal(expired.rows.size,0);assert.equal(expired.watermarks.size,0);
 const restored=new History();restored.restore([...old.rows.values(),...h.rows.values()],now);
 assert.equal(restored.rows.size,h.rows.size);assert.equal(restored.skipped,2);
 assert.ok([...restored.rows.values()].every(r=>r.at+r.resolution_seconds>=now-(r.resolution_seconds===5?3600:259200)));
 assert.equal(restored.candles('ref',now,259200,300).bars.at(-1).price.close,30000);
 // The requested existing chart capacity stays: 24h at 1m is still valid.
 assert.ok(restored.candles('ref',now,86400,60).bars.length>=1440);
});
