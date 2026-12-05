const {test}=require('node:test');
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {webcrypto}=require('node:crypto');
const folder=path.join(__dirname,'../extension');
const metadata=require('./fixtures/markets.cjs').metadata;
const sender={id:'ours',url:'https://next.vestmarkets.com/trade/NQ-PERP'};
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function harness(initial={},options={}){
  const listeners={},storage={...initial},calls=[],notices=[],sockets=[],intervals=[],saved=[],storeStats={opens:0,saves:0,closes:0};
  let wall=Date.parse('2026-10-16T13:00:00Z'),clock=100;
  class ClockDate extends Date{static now(){return wall;}}
  class Socket{
    static OPEN=1;
    constructor(url){this.url=url;this.readyState=0;this.sent=[];sockets.push(this);}
    send(s){const m=JSON.parse(s);this.sent.push(m);if(m.method==='PING'&&!options.missingPong)queueMicrotask(()=>this.receive({id:m.id,data:'pong'}));}
    close(){this.readyState=3;}
    open(){this.readyState=1;this.onopen?.();}
    receive(m){this.onmessage?.({data:JSON.stringify(m)});}
  }
  class Store{
    async open(){storeStats.opens++;if(options.openDeferred)await options.openDeferred;if(options.storageFailure)throw Error('quota');return structuredClone(saved);}
    async save(history){storeStats.saves++;if(options.saveFailure)throw Error('write failed');saved.splice(0,saved.length,...structuredClone([...history.rows.values()]));history.dirty.clear();}
    close(){storeStats.closes++;}
  }
  const sandbox={Date:ClockDate,performance:{now:()=>clock*1000},crypto:webcrypto,URL,AbortSignal,structuredClone,WebSocket:Socket,
    setInterval:f=>{intervals.push(f);return intervals.length;},
    fetch:async url=>{calls.push(url);if(options.fetchFailure)throw Error('offline');return {ok:true,json:async()=>options.metadata||metadata};},
    chrome:{runtime:{id:'ours',getURL:p=>'chrome-extension://ours/'+p,onMessage:{addListener:f=>listeners.message=f},onConnect:{addListener:f=>listeners.connect=f},onInstalled:{addListener:f=>listeners.install=f},onStartup:{addListener:f=>listeners.start=f}},
      alarms:{create:async()=>{},onAlarm:{addListener:f=>listeners.alarm=f}},
      storage:{local:{get:async()=>({...storage}),set:async v=>Object.assign(storage,v)}},
      notifications:{getPermissionLevel:async()=>options.denied?'denied':'granted',create:async(id,body)=>{if(options.notificationFailure)throw Error('blocked');notices.push({id,body});return id||'test';}},
      tabs:{query:async()=>options.tabs||[{id:1,url:sender.url}],onUpdated:{addListener:f=>listeners.tabUpdated=f},onRemoved:{addListener:f=>listeners.tabRemoved=f}},scripting:{executeScript:async args=>options.executeScript?.(args)}}};
  const context=vm.createContext(sandbox);
  sandbox.importScripts=(...names)=>{for(const name of names)if(name==='store.js')sandbox.VestLensStore=Store;else vm.runInContext(fs.readFileSync(path.join(folder,name),'utf8'),context);};
  vm.runInContext(fs.readFileSync(path.join(folder,'background.js'),'utf8'),context);
  async function send(m,s=sender){return new Promise(resolve=>{const accepted=listeners.message(m,s,resolve);if(!accepted)resolve({rejected:true});});}
  async function ready(){await turn();await advance(0);await turn();}
  async function advance(seconds=0){wall+=seconds*1000;clock+=seconds;for(const f of intervals)f();await turn();}
  function ack(good=true){const socket=sockets.at(-1);socket.open();socket.receive({id:1,result:null,subscription_outcomes:['depth_0.25','ticker'].map(k=>({requested:'NDX-USD-PERP@'+k,stream:'NDX-USD-PERP@'+k,status:good?'registered':'denied'}))});return socket;}
  function prices(mid=100,index=100,status='TRADING'){
    const s=sockets.at(-1),tsMs=wall-(options.sourceLagSeconds||0)*1000;
    s.receive({channel:'NDX-USD-PERP@ticker',tsMs,data:{symbol:'NDX-USD-PERP',indexPrice:String(index),markPrice:String(index),status}});
    s.receive({channel:'NDX-USD-PERP@depth_0.25',tsMs,data:{bids:[[String(mid-.25),'1']],asks:[[String(mid+.25),'1']]}});
  }
  return {listeners,storage,calls,notices,sockets,sandbox,context,saved,storeStats,send,advance,ack,prices,ready,wall:()=>wall,
    elapse:seconds=>{wall+=seconds*1000;clock+=seconds;},shiftWall:seconds=>{wall+=seconds*1000;}};
}
test('SPA entry attaches once; existing panels and invalid routes are left alone',async()=>{
  const scripts=[];let present=false,route=true;
  const h=harness({}, {executeScript:async args=>{scripts.push(args);if(args.files)present=true;return [{result:{route,present}}];}});
  await h.ready();
  h.listeners.tabUpdated(1,{url:sender.url});h.listeners.tabUpdated(1,{status:'complete'},{url:sender.url});await h.ready();
  assert.equal(scripts.filter(x=>x.files).length,1);
  h.listeners.tabUpdated(1,{url:'https://next.vestmarkets.com/trade/ES-PERP'});await h.ready();
  assert.equal(scripts.filter(x=>x.files).length,1);
  const count=scripts.length;
  h.listeners.tabUpdated(1,{url:'https://evil.test/trade/NQ-PERP'});h.listeners.tabUpdated(1,{url:'https://next.vestmarkets.com/markets'});await h.ready();
  assert.equal(scripts.length,count);
  // A route can change between onUpdated and the isolated-world probe.
  present=false;route=false;h.listeners.tabUpdated(1,{url:sender.url});await h.ready();
  assert.equal(scripts.filter(x=>x.files).length,1);
  route=true;h.listeners.tabUpdated(1,{url:sender.url});await h.ready();assert.equal(scripts.filter(x=>x.files).length,2);
});
test('failed injection releases the tab so a later navigation can retry',async()=>{
  let fail=true,injected=0;const h=harness({}, {executeScript:async args=>{
    if(fail)throw Error('Tab closed');if(args.files)injected++;return [{result:{route:true,present:false}}];
  }});await h.ready();h.listeners.tabUpdated(1,{url:sender.url});await h.ready();
  fail=false;h.listeners.tabUpdated(1,{url:sender.url});await h.ready();assert.equal(injected,1);
});
test('SPA sender uses current tab route while retaining strict origin and frame checks',async()=>{
  const h=harness();await h.ready();
  for(const path of ['/markets','/trade']){
    const spa={id:'ours',url:'https://next.vestmarkets.com'+path,frameId:0,tab:{id:1,url:sender.url}};
    assert.equal((await h.send({type:'state',page_symbol:'NQ-PERP'},spa)).ok,true);
    const sent=[],port={name:'vest-lens-live',sender:spa,postMessage:m=>sent.push(m),onMessage:{addListener:f=>port.message=f},onDisconnect:{addListener(){}},disconnect(){}};
    h.listeners.connect(port);port.message({type:'subscribe',page_symbol:'NQ-PERP',subscription:1});await h.ready();assert.ok(sent.some(m=>m.ok));
    for(const rejected of [{...spa,id:'other'},{...spa,url:'https://evil.test/markets'},{...spa,url:'https://next.vestmarkets.com.evil/markets'},{...spa,frameId:1},{...spa,tab:{id:1,url:'https://next.vestmarkets.com/markets'}}]){
      assert.equal((await h.send({type:'state'},rejected)).rejected,true);
    }
  }
});
for(const via of ['state','timer'])test('numeric failure via '+via+' retains last valid reading, resets alerts and recovers',async()=>{
  const h=harness();await h.ready();const socket=h.ack();h.prices(102);const previous=(await h.send({type:'state'})).state.vest;
  h.elapse(1);h.prices(100,1e-308);
  if(via==='timer')await h.advance(0);
  const failed=(await h.send({type:'state'})).state;
  assert.equal(failed.status,'PAUSED');assert.match(failed.reason,/Calculation unavailable/);
  assert.equal(failed.vest.premium,null);assert.equal(failed.vest.last_reading.at,previous.last_reading.at);
  assert.equal(failed.vest.last_reading.points,2);assert.equal(failed.vest.alerts.length,0);assert.equal(h.notices.length,0);assert.equal(socket.readyState,3);
  await h.advance(1.1);h.ack();h.prices(104);
  const recovered=(await h.send({type:'state'})).state.vest;
  assert.equal(recovered.status,'LIVE');assert.equal(recovered.premium.points,4);assert.equal(recovered.premium.samples,1);assert.equal(recovered.premium.ready,false);
});
test('unexpected tick failure in one market cannot skip the next market',async()=>{
  const h=harness();await h.ready();h.ack();h.prices();await h.send({type:'state',page_symbol:'ES-PERP'});
  vm.runInContext(`globalThis.visited=[];
    for(const [key,entry] of sessions){const original=entry.session.tick;entry.session.tick=()=>{
      visited.push(key);if(key==='NDX-USD-PERP')throw Error('Injected unexpected failure');original();
    };}`,h.context);
  await h.advance(.1);
  assert.deepEqual(Array.from(h.sandbox.visited),['NDX-USD-PERP','ES-USD-PERP']);
  const nq=(await h.send({type:'state'})).state;assert.equal(nq.status,'PAUSED');assert.match(nq.reason,/Calculation unavailable/);
});
test('one direct connection serves repeated state/history requests without localhost',async()=>{
  const h=harness();await h.ready();h.ack();h.prices();
  const a=await h.send({type:'state'}),b=await h.send({type:'state'});
  assert.equal(a.state.standalone,true);assert.equal(a.state.vest.status,'LIVE');assert.equal(a.state.vest.premium.points,0);
  assert.equal(b.state.run_id,a.state.run_id);assert.equal(h.sockets.length,1);assert.ok(h.calls.every(u=>u.startsWith('https://api-gateway.hz.vestmarkets.com/')));
  assert.equal((await h.send({type:'history',source:'vest',span:900,interval:15})).history.observations,1);
  assert.equal((await h.send({type:'history',source:'futures'})).ok,false);
  assert.equal((await h.send({type:'history',span:86400,interval:15})).ok,false);
});
test('page scripts, other extensions and unexpected URL schemes cannot request data',async()=>{
  const h=harness();await h.ready();
  for(const s of [{id:'other',url:sender.url},{id:'ours',url:'https://evil.test'},{id:'ours',url:'file:///tmp/x'},{id:'ours',url:'https://next.vestmarkets.com.evil/trade/NQ-PERP'}])assert.equal((await h.send({type:'state'},s)).rejected,true);
});
test('subscription rejection and metadata/network errors fail closed',async()=>{
  const h=harness();await h.ready();h.ack(false);assert.equal((await h.send({type:'state'})).state.vest.status,'PAUSED');
  const bad=harness({}, {fetchFailure:true});await bad.ready();assert.equal(bad.sockets.length,0);assert.equal((await bad.send({type:'state'})).ok,false);
});
test('stale sources suppress current values; socket errors reconnect with backoff',async()=>{
  const h=harness();await h.ready();let s=h.ack();h.prices();await h.advance(6);
  assert.equal((await h.send({type:'state'})).state.vest.quote,null);
  s.onerror();await h.advance(.5);assert.equal(h.sockets.length,1);await h.advance(1);assert.equal(h.sockets.length,2);
  h.ack();h.prices(102);assert.equal((await h.send({type:'state'})).state.vest.premium.points,2);
});
test('pause survives worker bootstrap; resume opens a single fresh connection',async()=>{
  const h=harness({vestLensEnabled:false});await h.ready();assert.equal(h.sockets.length,0);
  assert.equal((await h.send({type:'state'})).state.reason,'Monitoring paused');
  await h.send({type:'monitor',enabled:true});await h.ready();assert.equal(h.sockets.length,1);h.ack();h.prices();
  await h.send({type:'monitor',enabled:false});assert.equal(h.sockets[0].readyState,3);assert.equal(h.storage.vestLensEnabled,false);
  await h.advance(40);assert.equal(h.sockets.length,1);
});
test('settings validate, persist and restart warmup without opening another socket',async()=>{
  const h=harness();await h.ready();h.ack();h.prices();const a=await h.send({type:'state'});
  assert.equal((await h.send({type:'settings',settings:{...a.state.settings,sigma_multiple:true}})).ok,false);
  const s={...a.state.settings,baseline_half_life_minutes:5};assert.equal((await h.send({type:'settings',settings:s})).ok,true);
  assert.equal(h.storage.vestLensSettings.settings.baseline_half_life_minutes,5);assert.equal((await h.send({type:'state'})).state.vest.premium.ready,false);
  assert.equal(h.sockets.length,1);
  const restored=harness(h.storage);await restored.ready();assert.equal((await restored.send({type:'state'})).state.settings.baseline_half_life_minutes,5);
});
test('desktop test works while paused and never changes the market watermark',async()=>{
  const h=harness({vestLensEnabled:false,lastVestIndexAlertAt:123});await h.ready();const r=await h.send({type:'test-alert'});
  assert.equal(r.ok,true);assert.equal(h.notices.length,1);assert.match(h.notices[0].body.title,/TEST/);assert.equal(h.storage.lastVestIndexAlertAt,123);
});
test('desktop test reports preference, permission and creation failures',async()=>{
  for(const [initial,options,pattern] of [[{desktopAlerts:false},{},/off/],[{},{denied:true},/denied/],[{},{notificationFailure:true},/blocked/]]){
    const h=harness(initial,options);await h.ready();const r=await h.send({type:'test-alert'});assert.equal(r.ok,false);assert.match(r.error,pattern);assert.equal(h.notices.length,0);
  }
});
test('one real eligible event is delivered centrally and not replayed by multiple tab polls',async()=>{
  const h=harness();await h.ready();h.ack();h.prices();const initial=await h.send({type:'state'});
  await h.send({type:'settings',settings:{...initial.state.settings,warmup_seconds:60,minimum_samples:10,persistence_seconds:1}});
  for(let i=0;i<64;i++){await h.advance(1);h.prices();await h.send({type:'state'});}
  for(let i=0;i<4;i++){await h.advance(1);h.prices(125);await h.send({type:'state'});}
  await h.ready();assert.equal(h.notices.length,1);assert.match(h.notices[0].body.message,/^Premium [\d.-]+ pts; deviation [\d.-]+ pts\.$/);assert.match(h.notices[0].body.title,/above average premium$/);
  for(let i=0;i<5;i++)await h.send({type:'state'});await h.ready();assert.equal(h.notices.length,1);
  assert.equal((await h.send({type:'state'})).state.vest.alerts.length,1);
});
test('unready baseline and halted markets never generate desktop signals',async()=>{
  const h=harness();await h.ready();h.ack();h.prices(125);await h.advance(1);h.prices(150,100,'HALTED');
  const r=await h.send({type:'state'});assert.equal(r.state.vest.status,'PAUSED');assert.equal(r.state.vest.premium,null);assert.equal(h.notices.length,0);
});
test('history storage failure is disclosed while live prices remain usable',async()=>{
  const h=harness({}, {storageFailure:true});await h.ready();h.ack();h.prices();const r=await h.send({type:'state'});
  assert.equal(r.state.vest.status,'LIVE');assert.match(r.state.vest.coverage.storage_error,/temporary history/);
});
test('live ports require an authorized extension context and share pushed state',async()=>{
  const h=harness();await h.ready();h.ack();h.prices();let rejected=false;
  h.listeners.connect({name:'vest-lens-live',sender:{id:'other',url:sender.url},disconnect(){rejected=true;}});assert.ok(rejected);
  const sent=[],port={name:'vest-lens-live',sender,postMessage:m=>sent.push(m),onMessage:{addListener:f=>port.message=f},onDisconnect:{addListener:f=>port.remove=f},disconnect(){}};
  h.listeners.connect(port);port.message({type:'subscribe',page_symbol:'NQ-PERP',subscription:1});await h.ready();await h.advance(.5);assert.ok(sent.length>=2);assert.equal(sent.at(-1).state.standalone,true);assert.equal(h.sockets.length,1);
  port.remove();const count=sent.length;await h.advance(.1);assert.equal(sent.length,count);
});
test('resume from sleep resets pending baseline and does not bridge the missing interval',async()=>{
  const h=harness();await h.ready();h.ack();h.prices();await h.send({type:'state'});await h.advance(30);
  const r=await h.send({type:'state'});assert.equal(r.state.vest.status,'PAUSED');assert.equal(r.state.vest.premium,null);assert.equal(h.notices.length,0);
});
test('missing application heartbeat causes reconnect rather than a permanently live socket',async()=>{
  const h=harness({}, {missingPong:true});await h.ready();const ws=h.ack();h.prices();
  for(let i=0;i<28;i++)await h.advance(1);
  assert.equal(ws.readyState,3);assert.ok(h.sockets.length>=2);
  assert.equal((await h.send({type:'state'})).state.vest.status,'PAUSED');
});

function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};}
function attachPort(h,page='NQ-PERP'){
  const sent=[],port={name:'vest-lens-live',sender:{...sender,url:'https://next.vestmarkets.com/trade/'+page},postMessage:m=>sent.push({at:h.wall(),...m}),
    onMessage:{addListener:f=>port.message=f},onDisconnect:{addListener:f=>port.remove=f},disconnect(){port.disconnected=true;port.remove?.();}};
  h.listeners.connect(port);port.message({type:'subscribe',page_symbol:page,subscription:1});return {sent,port};
}
async function reconcileTabs(h){h.listeners.alarm({name:'vest-lens-watchdog'});await h.ready();}

test('display pushes are at most twice a second while recording stays at 100ms',async()=>{
  const h=harness();await h.ready();h.ack();h.prices();const {sent}=attachPort(h);await h.ready();
  const before=(await h.send({type:'history',span:900,interval:5})).history.observations;
  for(let i=0;i<50;i++){h.elapse(.1);h.prices(100+i/10);await h.advance(0);}
  assert.ok(sent.length>=9&&sent.length<=11);
  for(let i=1;i<sent.length;i++)assert.ok(sent[i].at-sent[i-1].at>=500);
  const after=(await h.send({type:'history',span:900,interval:5})).history.observations;
  assert.equal(after-before,50);assert.equal(h.sockets.length,1);
});

test('boot without any Vest tab does not start the remembered market',async()=>{
  const h=harness({vestLensLastMarket:'ES-PERP'},{tabs:[]});await h.ready();await reconcileTabs(h);
  assert.equal(h.sockets.length,0);assert.equal(h.storeStats.opens,0);
});

const popupSender = {id: 'ours', url: 'chrome-extension://ours/popup.html'};

test('the first popup and saved 0.16.0 selection use the current display name', async () => {
  const renamed = structuredClone(metadata);
  renamed.symbols[0].displaySymbol = 'NAS100-PERP';
  for (const saved of [{}, {vestLensLastMarket: 'NQ-PERP'}, {vestLensLastMarket: 'ES-PERP'}]) {
    const h = harness(saved, {tabs: [], metadata: renamed});
    const result = await h.send({type: 'state'}, popupSender);
    const expected = saved.vestLensLastMarket === 'ES-PERP' ? renamed.symbols[1] : renamed.symbols[0];
    assert.equal(result.ok, true);
    assert.equal(result.state.vest_page_symbol, expected.displaySymbol);
    assert.equal(result.state.api_symbol, expected.symbol);
    await h.ready();
    if (saved.vestLensLastMarket) assert.equal(h.storage.vestLensLastMarket, expected.symbol);
  }
});

test('legacy fallback requires the original asset identity and an unambiguous match', async () => {
  const nasdaq = {...metadata.symbols[0], displaySymbol: 'NAS100-PERP'};
  for (const symbols of [[{...nasdaq, assetId: 999}], [nasdaq, nasdaq], []]) {
    const h = harness({}, {tabs: [], metadata: {symbols}});
    const result = await h.send({type: 'state', page_symbol: 'NQ-PERP'}, popupSender);
    assert.equal(result.ok, false);
    assert.equal(h.sockets.length, 0);
  }
});

test('last tab closure retires the socket, storage and stale port after the grace period',async()=>{
  const options={tabs:[{id:1,url:sender.url}]},h=harness({},options);await h.ready();const socket=h.ack();h.prices();
  const {port}=attachPort(h);await h.ready();options.tabs=[];await reconcileTabs(h);
  for(let i=0;i<59;i++){await h.advance(1);h.prices();}
  await reconcileTabs(h);assert.equal(socket.readyState,1);
  await h.advance(1);h.prices();await reconcileTabs(h);
  assert.equal(socket.readyState,3);assert.equal(port.disconnected,true);assert.ok(h.storeStats.closes>0);
  assert.equal(vm.runInContext('sessions.size',h.context),0);
  const count=h.sockets.length;await h.advance(90);await reconcileTabs(h);assert.equal(h.sockets.length,count);
});

test('another alias tab and a quick reopen retain the same market run',async()=>{
  const options={tabs:[{id:1,url:sender.url},{id:2,url:'https://next.vestmarkets.com/trade/NDX-USD-PERP'}]},h=harness({vestLensEnabled:false},options);
  await h.ready();const run=(await h.send({type:'state'})).state.run_id;
  options.tabs.shift();await reconcileTabs(h);await h.advance(90);await reconcileTabs(h);
  assert.equal((await h.send({type:'state'})).state.run_id,run);
  options.tabs=[];await reconcileTabs(h);await h.advance(40);options.tabs=[{id:3,url:sender.url}];await reconcileTabs(h);
  await h.advance(90);await reconcileTabs(h);assert.equal((await h.send({type:'state'})).state.run_id,run);
});

test('closing NQ retires only NQ while an ES tab remains, even with metadata unavailable',async()=>{
  const options={tabs:[{id:1,url:sender.url},{id:2,url:'https://next.vestmarkets.com/trade/ES-PERP'}]},h=harness({vestLensEnabled:false,'vestLensEnabled:ES-USD-PERP':false},options);
  await h.ready();const es=(await h.send({type:'state',page_symbol:'ES-PERP'})).state.run_id;
  options.tabs.shift();await reconcileTabs(h);options.fetchFailure=true;await h.advance(61);await reconcileTabs(h);
  assert.deepEqual(Array.from(vm.runInContext('[...sessions.keys()]',h.context)),['ES-USD-PERP']);
  assert.equal(vm.runInContext("sessions.get('ES-USD-PERP').idleSince",h.context),null);
  options.fetchFailure=false;await h.advance(2);assert.equal((await h.send({type:'state',page_symbol:'ES-PERP'})).state.run_id,es);
});

test('hidden tab without a UI port still records and delivers a desktop alert',async()=>{
  const h=harness();await warm(h);const {port,sent}=attachPort(h);await h.ready();port.disconnect();const count=sent.length;
  const before=(await h.send({type:'history',span:900,interval:5})).history.observations;
  for(let i=0;i<4;i++){h.elapse(1);h.prices(125);await h.advance(0);}
  await h.ready();assert.equal(h.notices.length,1);assert.equal(sent.length,count);
  assert.ok((await h.send({type:'history',span:900,interval:5})).history.observations>before);
});

async function warm(h){
  await h.ready();h.ack();h.prices();const initial=await h.send({type:'state'});
  await h.send({type:'settings',settings:{...initial.state.settings,warmup_seconds:60,minimum_samples:10,persistence_seconds:1}});
  for(let i=0;i<64;i++){await h.advance(1);h.prices();await h.send({type:'state'});}
}
async function trigger(h){for(let i=0;i<3;i++){await h.advance(1);h.prices(125);await h.send({type:'state'});}await h.ready();}

for(const path of ['state','tick'])test('fresh packets before '+path+' cannot bridge a nine-second alert hold gap',async()=>{
  const h=harness();await warm(h);
  const s=(await h.send({type:'state'})).state.settings;
  await h.send({type:'settings',settings:{...s,persistence_seconds:5}});
  for(let i=0;i<64;i++){await h.advance(1);h.prices();await h.send({type:'state'});}
  await h.advance(1);h.prices(125);const prior=(await h.send({type:'state'})).state.vest;
  assert.equal(prior.premium.ready,true);
  h.elapse(9);h.prices(125);if(path==='tick')await h.advance(0);
  const current=(await h.send({type:'state'})).state.vest;
  assert.equal(current.premium.ready,true);assert.equal(current.alerts.length,0);assert.equal(h.notices.length,0);
  assert.notEqual(current.segment_id,prior.segment_id);
  for(let i=0;i<6;i++){await h.advance(1);h.prices(125);await h.send({type:'state'});}
  await h.ready();assert.equal(h.notices.length,1);
});

for(const boundary of ['preferences','watermark','final preferences'])for(const transition of ['correction','unsampled gap','clock correction']){
  test(`pending alert cancels across ${transition} during ${boundary}`,async()=>{
    const options={sourceLagSeconds:transition==='clock correction'?3:0};
    const h=harness({lastVestIndexAlertAt:1},options);await warm(h);const gate=deferred();let waiting=false;
    const local=h.sandbox.chrome.storage.local,original=local[boundary==='watermark'?'set':'get'];
    if(boundary!=='watermark')local.get=async keys=>{if(boundary==='preferences'?Array.isArray(keys)&&keys.includes('desktopAlerts'):keys==='desktopAlerts'){waiting=true;await gate.promise;}return original(keys);};
    else local.set=async value=>{if('lastVestIndexAlertAt' in value){waiting=true;await gate.promise;}return original(value);};
    await trigger(h);assert.ok(waiting);
    if(transition==='correction'){
      h.sockets.at(-1).receive({channel:'NDX-USD-PERP@ticker',tsMs:h.wall(),data:{symbol:'NDX-USD-PERP',indexPrice:'125',markPrice:'125',status:'TRADING'}});
      assert.equal((await h.send({type:'state'})).state.vest.premium,null);
    }else if(transition==='unsampled gap'){h.elapse(9);h.prices(125);}
    else {h.shiftWall(-3);options.sourceLagSeconds=0;} // correct a fast PC; exchange time never rewinds
    gate.resolve();await h.ready();await h.ready();assert.equal(h.notices.length,0);
    if(transition==='clock correction'){
      assert.ok(h.storage.lastVestIndexAlertAt<=h.wall()/1000+1);
      await h.advance(1.1);h.ack();h.prices();await h.send({type:'state'});
      for(let i=0;i<64;i++){await h.advance(1);h.prices();await h.send({type:'state'});}
      await trigger(h);assert.equal(h.notices.length,1);
    }
  });
}

test('startup repairs only a future watermark and preserves a valid past watermark',async()=>{
  const at=Date.parse('2026-10-16T13:00:00Z')/1000;
  const future=harness({lastVestIndexAlertAt:at+3600});await warm(future);
  assert.equal(future.storage.lastVestIndexAlertAt,at);await trigger(future);assert.equal(future.notices.length,1);
  const past=harness({lastVestIndexAlertAt:at-100});await past.ready();assert.equal(past.storage.lastVestIndexAlertAt,at-100);
});

test('a future watermark written by a previous worker cannot permanently suppress delivery',async()=>{
  const h=harness();await warm(h);h.storage.lastVestIndexAlertAt=h.wall()/1000+3600;
  await trigger(h);assert.equal(h.notices.length,1);assert.ok(h.storage.lastVestIndexAlertAt<=h.wall()/1000);
  await h.ready();assert.equal(h.notices.length,1);
});

test('clock repair storage failure is visible and a later alert can recover',async()=>{
  const options={sourceLagSeconds:3},h=harness({},options);await warm(h);h.storage.lastVestIndexAlertAt=h.wall()/1000+3600;
  const local=h.sandbox.chrome.storage.local,original=local.set;
  local.set=async value=>{if('lastVestIndexAlertAt' in value)throw Error('disk');return original(value);};
  h.shiftWall(-3);options.sourceLagSeconds=0;await h.send({type:'state'});await h.ready();
  assert.match((await h.send({type:'state'})).state.vest.coverage.notification_error,/clock recovery failed/);
  local.set=original;await h.advance(1.1);h.ack();h.prices();await h.send({type:'state'});
  for(let i=0;i<64;i++){await h.advance(1);h.prices();await h.send({type:'state'});}
  await trigger(h);assert.equal(h.notices.length,1);
  assert.equal((await h.send({type:'state'})).state.vest.coverage.notification_error,'');
});

test('correcting an hour-fast clock before valid market data permits desktop alerts after warm-up',async()=>{
  const h=harness();await h.ready();const fast=h.storage.lastVestIndexAlertAt;
  h.shiftWall(-3600);await h.send({type:'state'});await h.ready();
  assert.ok(h.storage.lastVestIndexAlertAt<fast-3500);
  await h.advance(1.1);h.ack();h.prices();const initial=(await h.send({type:'state'})).state;
  // Exercise the public default ten-minute warm-up, not a shortened substitute.
  assert.equal(initial.settings.warmup_seconds,600);
  for(let i=0;i<605;i++){await h.advance(1);h.prices();await h.send({type:'state'});}
  for(let i=0;i<8;i++){await h.advance(1);h.prices(125);await h.send({type:'state'});}
  await h.ready();assert.equal(h.notices.length,1);
});

for(const boundary of ['preferences','watermark','final preferences'])for(const transition of ['settings','pause','disconnect','halt','stale']){
  test(`queued alert cancels across ${transition} during ${boundary} await`,async()=>{
    const h=harness({lastVestIndexAlertAt:1});await warm(h);const gate=deferred();let waiting=false;
    const local=h.sandbox.chrome.storage.local,original=local[boundary==='watermark'?'set':'get'];
    if(boundary!=='watermark')local.get=async keys=>{if(boundary==='preferences'?Array.isArray(keys)&&keys.includes('desktopAlerts'):keys==='desktopAlerts'){waiting=true;await gate.promise;}return original(keys);};
    else local.set=async value=>{if('lastVestIndexAlertAt' in value){waiting=true;await gate.promise;}return original(value);};
    await trigger(h);assert.ok(waiting);assert.equal((await h.send({type:'state'})).state.vest.alerts.length,1);
    if(transition==='settings'){
      const state=(await h.send({type:'state'})).state;
      await h.send({type:'settings',settings:{...state.settings,baseline_half_life_minutes:5}});
      assert.equal((await h.send({type:'state'})).state.vest.premium.ready,false);
    }else if(transition==='pause')assert.equal((await h.send({type:'monitor',enabled:false})).state.monitor_enabled,false);
    else if(transition==='disconnect')h.sockets.at(-1).onerror();
    else if(transition==='halt')h.prices(125,100,'HALTED');
    else await h.advance(6);
    gate.resolve();await h.ready();await h.ready();assert.equal(h.notices.length,0);
  });
}

test('a notification preference changed during watermark persistence is respected',async()=>{
  const h=harness({lastVestIndexAlertAt:1});await warm(h);const gate=deferred(),local=h.sandbox.chrome.storage.local,original=local.set;
  local.set=async value=>{if('lastVestIndexAlertAt' in value)await gate.promise;return original(value);};
  await trigger(h);h.storage.desktopAlerts=false;gate.resolve();await h.ready();await h.ready();assert.equal(h.notices.length,0);
});

test('pending optional history never blocks live data, state replies or pause',async()=>{
  const gate=deferred(),h=harness({}, {openDeferred:gate.promise});await h.ready();h.ack();h.prices();
  assert.equal((await h.send({type:'state'})).state.vest.status,'LIVE');
  assert.equal((await h.send({type:'monitor',enabled:false})).state.monitor_enabled,false);
  assert.equal(h.storeStats.opens,1);gate.resolve();await h.ready();
});

test('transient history opening and saving failures recover with backoff',async()=>{
  const options={storageFailure:true},h=harness({},options);await h.ready();h.ack();h.prices();
  assert.match((await h.send({type:'state'})).state.vest.coverage.storage_error,/retrying/);
  options.storageFailure=false;await h.advance(.5);assert.equal(h.storeStats.opens,1);
  await h.advance(.6);assert.equal(h.storeStats.opens,2);assert.equal((await h.send({type:'state'})).state.vest.coverage.storage_error,'');
  options.saveFailure=true;await h.advance(5);assert.ok(h.storeStats.closes>0);
  options.saveFailure=false;await h.advance(1.1);h.prices();await h.send({type:'state'});await h.advance(5);
  assert.equal(h.storeStats.opens,3);assert.ok(h.saved.length>0);assert.equal((await h.send({type:'state'})).state.vest.coverage.storage_error,'');
});

test('last requested monitor choice wins while the earlier storage write is pending',async()=>{
  const h=harness();await h.ready();h.ack();h.prices();
  const gate=deferred(),local=h.sandbox.chrome.storage.local,write=local.set;
  local.set=async value=>{if(value.vestLensEnabled===false)await gate.promise;return write(value);};
  const pause=h.send({type:'monitor',enabled:false});await h.ready();
  const resume=h.send({type:'monitor',enabled:true});await h.ready();
  gate.resolve();await Promise.all([pause,resume]);await h.ready();
  assert.equal((await h.send({type:'state'})).state.monitor_enabled,true);
  assert.equal(h.storage.vestLensEnabled,true);
});

test('market aliases share a session; ES settings and pause are isolated from NQ',async()=>{
  const h=harness();await h.ready();h.ack();h.prices();
  const nq=(await h.send({type:'state'})).state;
  assert.equal((await h.send({type:'state',page_symbol:'NDX-USD-PERP'})).state.run_id,nq.run_id);
  const es=(await h.send({type:'state',page_symbol:'ES-PERP'})).state;await h.ready();
  assert.notEqual(es.run_id,nq.run_id);assert.equal(es.api_symbol,'ES-USD-PERP');
  const rules={...es.settings,minimum_deviation_points:2};
  await h.send({type:'settings',page_symbol:'ES-PERP',settings:rules});
  await h.send({type:'monitor',page_symbol:'ES-PERP',enabled:false});
  assert.equal((await h.send({type:'state'})).state.monitor_enabled,true);
  assert.equal((await h.send({type:'state'})).state.settings.minimum_deviation_points,null);
  assert.equal(h.storage['vestLensSettings:ES-USD-PERP'].settings.minimum_deviation_points,2);
  assert.equal(h.storage['vestLensEnabled:ES-USD-PERP'],false);
});

test('late old-market subscription cannot replace the latest tab subscription',async()=>{
  const h=harness();await h.ready();const sent=[];
  const port={name:'vest-lens-live',sender,postMessage:m=>sent.push(m),onMessage:{addListener:f=>port.message=f},onDisconnect:{addListener(){}},disconnect(){}};
  h.listeners.connect(port);
  port.message({type:'subscribe',page_symbol:'NQ-PERP',subscription:1});
  port.message({type:'subscribe',page_symbol:'ES-PERP',subscription:2});
  await h.ready();await h.advance(.1);
  assert.ok(sent.length);assert.ok(sent.every(m=>m.page_symbol==='ES-PERP'&&m.subscription===2));
});

test('changed exchange tick metadata replaces a stale market session',async()=>{
  const options={metadata:structuredClone(metadata)},h=harness({},options);await h.ready();h.ack();h.prices();
  const initial=(await h.send({type:'state'})).state;
  options.metadata=structuredClone(metadata);options.metadata.symbols[0].minTickSize='0.1';options.metadata.symbols[0].tickSizes=['0.1'];
  await h.advance(61);const updated=(await h.send({type:'state'})).state;
  assert.equal(updated.tick_size,.1);assert.notEqual(updated.run_id,initial.run_id);
  assert.equal(updated.vest.premium,null);assert.equal(updated.vest.alerts.length,0);
});

test('cached display survives pause, reconnect and restart without current analytics or alerts',async()=>{
  const h=harness();await h.ready();h.ack();h.prices(102);await h.send({type:'state'});
  await h.advance(1);h.prices(103);const live=(await h.send({type:'state'})).state.vest;
  await h.advance(6);await h.ready();
  const stale=(await h.send({type:'state'})).state.vest;
  assert.equal(stale.premium,null);assert.equal(stale.last_reading.at,live.last_reading.at);
  await h.send({type:'monitor',enabled:false});
  const paused=(await h.send({type:'state'})).state.vest;assert.equal(paused.last_reading.points,3);assert.equal(paused.alerts.length,0);
  const restarted=harness({vestLensEnabled:false});
  // Seed already-written archive before asynchronous startup finishes.
  restarted.saved.push(...structuredClone(h.saved));await restarted.ready();await restarted.advance(10);
  const restored=(await restarted.send({type:'state'})).state.vest;
  assert.equal(restored.premium,null);assert.equal(restored.last_reading.restored,true);assert.equal(restored.last_reading.points,3);
  assert.equal(restored.last_reading.threshold,null);assert.equal(restarted.notices.length,0);
});

for(const missing of ['book','ticker','both'])test('a ping-responsive socket retries a stalled '+missing+' channel, retaining the reading',async()=>{
  const h=harness();await h.ready();const socket=h.ack();h.prices(103);await h.send({type:'state'});
  for(let i=0;i<31;i++){
    await h.advance(1);
    const tsMs=h.wall();
    if(missing==='book')socket.receive({channel:'NDX-USD-PERP@ticker',tsMs,data:{symbol:'NDX-USD-PERP',indexPrice:'100',markPrice:'100',status:'TRADING'}});
    if(missing==='ticker')socket.receive({channel:'NDX-USD-PERP@depth_0.25',tsMs,data:{bids:[['102.75','1']],asks:[['103.25','1']]}});
  }
  assert.equal(socket.readyState,3);const s=(await h.send({type:'state'})).state.vest;
  assert.match(s.reason,/updates stalled/);assert.equal(s.premium,null);assert.equal(s.last_reading.points,3);assert.equal(h.notices.length,0);
  await h.advance(1.1);assert.equal(h.sockets.length,2);h.ack();h.prices(104);
  assert.equal((await h.send({type:'state'})).state.vest.premium.points,4);
});
