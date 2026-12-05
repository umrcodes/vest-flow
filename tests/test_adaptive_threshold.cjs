// Regression cases added for 0.10.0; qualified in the 0.11.0 audit.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const core=require('../extension/engine.js'),base=require('../extension/config.js');
require('../extension/markets.js');
const markets=globalThis.VestLensMarkets;
const metadata={symbols:[
  {symbol:'NDX-USD-PERP',displaySymbol:'NQ-PERP',assetId:103,minTickSize:'0.25',tickSizes:['0.25']},
  {symbol:'ES-USD-PERP',displaySymbol:'ES-PERP',assetId:104,minTickSize:'0.25',tickSizes:['0.25']},
  {symbol:'AUD-USD-PERP',displaySymbol:'AUD-USD-PERP',assetId:105,minTickSize:'0.00001',tickSizes:['0.00001']}
]};
const config=page=>markets.resolve(base,metadata,page);
const defaults={...base.settings,baseline_half_life_minutes:1,warmup_seconds:60,minimum_samples:10};

test('new markets default to Auto even if an old prepared config contains 12',()=>{
  for(const page of ['NQ-PERP','ES-PERP','AUD-USD-PERP']){
    const c=markets.resolve({...base,settings:{...base.settings,minimum_deviation_points:12}},metadata,page);
    assert.equal(c.settings.minimum_deviation_points,null);
  }
});

test('Auto learns different distances for ES and NQ with the same tick size',()=>{
  const nq=new core.Baseline(defaults,.25),es=new core.Baseline(defaults,.25);
  let n,e;
  for(let t=0;t<=600;t++){
    n=nq.observe(t,t%2?4:-4);e=es.observe(t,t%2?.5:-.5);
  }
  assert.equal(n.ready,true);assert.equal(e.ready,true);
  assert.ok(n.threshold>e.threshold*3);
  assert.equal(n.threshold,defaults.sigma_multiple*n.sigma);
  assert.equal(e.threshold,defaults.sigma_multiple*e.sigma);
});

test('Auto uses prior variability and blocks alerts during warm-up',()=>{
  for(const tick of [.25,.00001]){
    const model=new core.Baseline(defaults,tick);
    model.observe(0,0);
    const p=model.observe(1,1000);
    assert.equal(p.threshold,3*tick);
    assert.equal(p.baseline,0);assert.equal(p.deviation,1000);
    assert.equal(p.ready,false);assert.equal(p.alert,false);
  }
});

test('manual minimum is a floor, not a cap on a rising automatic threshold',()=>{
  const model=new core.Baseline({...defaults,minimum_deviation_points:2},.25);
  assert.equal(model.observe(0,0).threshold,2);
  let p;for(let t=1;t<=600;t++)p=model.observe(t,t%2?16:-16);
  assert.ok(p.threshold>2);assert.equal(p.threshold,3*p.sigma);
});

test('legacy default migrates to Auto; custom values and new explicit manual defaults survive',()=>{
  for(const tick of [.25,.00001]){
    const old=Number((48*tick).toPrecision(10)),legacy={...defaults,minimum_deviation_points:old};
    const migrated=core.restoreSettings(legacy,defaults,tick);
    assert.equal(migrated.settings.minimum_deviation_points,null);assert.ok(migrated.notice);
    const custom={...legacy,minimum_deviation_points:old/2};
    assert.equal(core.restoreSettings(custom,defaults,tick).settings.minimum_deviation_points,old/2);
    assert.equal(core.restoreSettings(core.storedSettings(legacy),defaults,tick).settings.minimum_deviation_points,old);
    assert.equal(core.restoreSettings(core.storedSettings(defaults),defaults,tick).settings.minimum_deviation_points,null);
  }
});

test('bad minima and unknown storage versions are rejected instead of becoming Auto',()=>{
  for(const value of [undefined,0,-1,'auto','12',Infinity,NaN])
    assert.throws(()=>core.settings({...defaults,minimum_deviation_points:value}));
  assert.throws(()=>core.restoreSettings({version:99,settings:defaults},defaults,.25));
  assert.throws(()=>core.restoreSettings({version:2,settings:defaults,extra:true},defaults,.25));
  assert.equal(core.restoreSettings(undefined,defaults,.25).settings.minimum_deviation_points,null);
});

function sessions(storage){
  class Store{async open(){return [];}async save(){}close(){}}
  const ctx=vm.createContext({VestLensCore:core,VestLensStore:Store,Date,performance,crypto:webcrypto,
    chrome:{storage:{local:{get:async()=>structuredClone(storage),set:async v=>Object.assign(storage,structuredClone(v))}}}});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension/session.js'),'utf8'),ctx);
  return page=>ctx.VestLensSession(config(page),async()=>metadata);
}

test('saving a manual ES floor stays separate from NQ and survives session restart',async()=>{
  const storage={vestLensEnabled:false,'vestLensEnabled:ES-USD-PERP':false,
    vestLensSettings:{...defaults,minimum_deviation_points:12},
    'vestLensSettings:ES-USD-PERP':{...defaults,minimum_deviation_points:12}};
  const create=sessions(storage),nq=create('NQ-PERP'),es=create('ES-PERP');
  try{
    assert.equal((await nq.message({type:'state'})).state.settings.minimum_deviation_points,null);
    const state=(await es.message({type:'state'})).state;
    assert.equal(state.settings.minimum_deviation_points,null);assert.ok(state.settings_notice);
    await es.message({type:'settings',settings:{...state.settings,minimum_deviation_points:12}});
    assert.equal(storage['vestLensSettings:ES-USD-PERP'].version,2);
    assert.equal((await nq.message({type:'state'})).state.settings.minimum_deviation_points,null);
    const restarted=create('ES-PERP');
    try{assert.equal((await restarted.message({type:'state'})).state.settings.minimum_deviation_points,12);}
    finally{await restarted.close();}
  }finally{await nq.close();await es.close();}
});

test('preset and custom multipliers remain numeric, per-market and persistent',async()=>{
  const storage={vestLensEnabled:false,'vestLensEnabled:ES-USD-PERP':false};
  const create=sessions(storage),nq=create('NQ-PERP'),es=create('ES-PERP');
  try{
    const original=(await nq.message({type:'state'})).state.settings;
    assert.equal(original.sigma_multiple,3);
    for(const multiplier of [2,4,3,3.5]){
      await nq.message({type:'settings',settings:{...original,sigma_multiple:multiplier,persistence_seconds:7,minimum_deviation_points:2}});
      assert.equal((await es.message({type:'state'})).state.settings.sigma_multiple,3);
      const restarted=create('NQ-PERP');
      try{
        const saved=(await restarted.message({type:'state'})).state.settings;
        assert.equal(saved.sigma_multiple,multiplier);
        assert.equal(saved.persistence_seconds,7);
        assert.equal(saved.minimum_deviation_points,2);
        const baseline=new core.Baseline(saved,.25);
        baseline.observe(0,0);
        assert.equal(baseline.observe(1,0).threshold,2);
        let sample;for(let t=2;t<1200;t++)sample=baseline.observe(t,t%2?10:-10);
        assert.equal(sample.threshold,multiplier*sample.sigma);
      }finally{await restarted.close();}
    }
  }finally{await nq.close();await es.close();}
});
