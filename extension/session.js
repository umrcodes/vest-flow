/* One isolated public-data session per selected instrument. */
"use strict";
globalThis.VestLensSession = function(config,getMetadata){
const core=VestLensCore,runId=crypto.randomUUID(),ports=new Map();
const suffix=config.legacy_nq?"":":"+config.symbol;
const settingsKey="vestLensSettings"+suffix,enabledKey="vestLensEnabled"+suffix,alertKey="lastVestIndexAlertAt"+suffix;
let market=null,store=null,bootPromise=null,enabled=true,socket=null,connecting=false,ack=false,generation=0;
let began=0,lastPing=0,pendingPing=0,requestId=1,retry=1000,retryAt=0,lastError="Connecting to Vest";
let bookProgress=0,tickerProgress=0;
let storageError="",notificationError="",settingsNotice="",saving=false,lastSave=0,lastWall=Date.now()/1000,lastMono=performance.now()/1000;
let storageReady=false,storageOpening=false,storageRetry=1000,storageRetryAt=0;
let alerts=[],notifyChain=Promise.resolve(),controlChain=Promise.resolve(),closed=false,saveTask=null;
const now=()=>Date.now()/1000,mono=()=>performance.now()/1000;
async function boot(){
  if(closed)throw Error("Market session closed");
  if(!bootPromise)bootPromise=(async()=>{
    const p=await chrome.storage.local.get([settingsKey,enabledKey,alertKey]);
    let s=config.settings;
    try{const restored=core.restoreSettings(p[settingsKey],config.settings,config.tick_size);s=restored.settings;settingsNotice=restored.notice;}
    catch{storageError="Invalid saved settings; defaults restored";}
    enabled=p[enabledKey]!==false;market=new core.Market(config,s);market.setReference(core.reference(config,now()));
    if(!Number.isFinite(p[alertKey])||p[alertKey]>now()+1)await chrome.storage.local.set({[alertKey]:now()});
    store=new VestLensStore(2000,config.legacy_nq?"vest-lens-history":`vest-lens-history-${config.asset_id}-${config.symbol}`,config.legacy_nq?2:1);
    // Optional chart restoration must never delay live data or control messages.
    void openHistory();
  })().catch(error=>{bootPromise=null;throw error;});
  return bootPromise;
}
function storageFailed(){
  storageReady=false;store?.close?.();storageError="Chart storage unavailable; using temporary history; retrying";
  storageRetryAt=mono()+storageRetry/1000;storageRetry=Math.min(30000,storageRetry*2);
}
async function openHistory(){
  if(closed||!store||storageReady||storageOpening||mono()<storageRetryAt)return;
  storageOpening=true;
  try{
    const saved=await store.open(now());
    if(closed){store.close();return;}
    // The NQ database predates direct-index identity. Keep its files intact and
    // deduplicate legacy/new keys in memory; old keys age out normally.
    const rows=new Map(),directKeys=new Set();
    for(const original of saved){
      const legacy=config.legacy_nq&&/^vest\|NDX-USD-PERP\|NQ[HMUZ]\d{2}-CME$/.test(original.contract);
      if(original.contract!==market.contract_key&&!legacy)continue;
      const row={...original,contract:market.contract_key},key=market.archive.key(row),previous=rows.get(key);
      if(!previous||row.last_at>=previous.last_at){rows.set(key,row);if(legacy)directKeys.delete(key);else directKeys.add(key);}
    }
    market.archive.restore([...rows.values()].sort((a,b)=>a.at-b.at),now());market.restoreLastReading(now(),directKeys);storageReady=true;storageRetry=1000;
    if(storageError.startsWith("Chart storage"))storageError="";
  }catch{storageFailed();}
  finally{storageOpening=false;}
}
function drop(reason){
  generation++;const old=socket;socket=null;connecting=false;ack=false;pendingPing=0;
  if(old){old.onmessage=old.onclose=old.onerror=null;try{old.close();}catch{}}
  market?.disconnect();lastError=reason;retryAt=Date.now()+retry;retry=Math.min(30000,retry*2);
}
function repairAlertClock(){
  // Queue behind any in-flight notification write so it cannot restore the
  // old, future watermark after this repair. Delivery rechecks its segment.
  notifyChain=notifyChain.catch(()=>{}).then(async()=>{
    const p=await chrome.storage.local.get(alertKey),wall=now();
    if(!Number.isFinite(p[alertKey])||p[alertKey]>wall+1)await chrome.storage.local.set({[alertKey]:wall});
  }).catch(()=>{notificationError="Alert clock recovery failed; check extension storage";});
}
function checkClock(){
  const wall=now(),clock=mono(),step=(wall-lastWall)-(clock-lastMono),sleep=clock-lastMono>10;
  lastWall=wall;lastMono=clock;
  if(Math.abs(step)>2||sleep){
    market.configure(market.settings);alerts=[];drop("Computer resumed or clock changed; reconnecting");
    if(step< -2)repairAlertClock();
    return false;
  }
  return true;
}
async function ensureSocket(){
  await boot();if(closed||!enabled||socket||connecting||Date.now()<retryAt)return;
  connecting=true;const token=++generation;
  try{
    core.metadata(config,await getMetadata());
    if(token!==generation||closed||!enabled)return;
    const ws=new WebSocket(config.endpoint);socket=ws;began=mono();bookProgress=tickerProgress=began;lastPing=0;pendingPing=0;requestId=1;
    ws.onopen=()=>{if(token!==generation)return;ws.send(JSON.stringify({method:"SUBSCRIBE",params:core.channels(config),id:1}));};
    ws.onmessage=event=>{
      if(token!==generation||!checkClock())return;
      try{
        const e=core.parse(event.data,config);
        if(e.kind==="control"){
          const c=e.control;if(c.error)throw Error("Vest rejected public subscription");
          if(c.id===1){const accepted=(c.subscription_outcomes||[]).filter(x=>["registered","already_registered"].includes(x.status)&&x.stream===x.requested).map(x=>x.requested);
            if(c.result!==null||new Set(accepted).size!==core.channels(config).length||core.channels(config).some(x=>!accepted.includes(x)))throw Error("Vest subscription incomplete");
            ack=true;lastError="";retry=1000;
          }
          if(String(c.data).toLowerCase()==="pong")pendingPing=0;
        }else{
          const beforeBook=market.last_book_at,beforeTicker=market.last_ticker_at,received=mono();
          market.consume(e,now(),received);
          if(market.book&&(beforeBook===null||market.last_book_at>beforeBook))bookProgress=received;
          if(market.ticker&&(beforeTicker===null||market.last_ticker_at>beforeTicker))tickerProgress=received;
        }
      }catch{drop("Vest protocol changed or public message invalid");}
    };
    ws.onerror=()=>{if(token===generation)drop("Vest connection error; reconnecting");};
    ws.onclose=()=>{if(token===generation)drop("Vest disconnected; reconnecting");};
  }catch(error){if(token===generation)drop(error.message||"Vest connection failed");}
  finally{if(token===generation)connecting=false;}
}
async function notify(event){
  notifyChain=notifyChain.catch(()=>{}).then(async()=>{
    const eligible=()=>{
      if(!checkClock())return false;
      market.checkContinuity(now(),mono());
      return !closed&&enabled&&ack&&!lastError&&event.contract===market.contract_key&&event.segment_id===market.segment&&
      core.reference(config,now())===market.reference&&market.last_metrics?.ready&&
      market.inputs(now(),mono(),true).match&&now()-event.observed_at>=0&&now()-event.observed_at<15;
    };
    if(!eligible())return;
    const p=await chrome.storage.local.get(["desktopAlerts",alertKey]);
    if(!eligible())return;
    // Also recover a future watermark inherited from an older worker. A normal
    // past watermark remains authoritative for duplicate suppression.
    const watermark=p[alertKey];
    if(Number.isFinite(watermark)&&watermark<=now()+1&&event.observed_at<=watermark)return;
    await chrome.storage.local.set({[alertKey]:event.observed_at});
    if(!eligible())return;
    const preferences=await chrome.storage.local.get("desktopAlerts");
    if(eligible()&&preferences.desktopAlerts!==false){
      try{await chrome.notifications.create(event.id,{type:"basic",iconUrl:"icon.png",title:`Vest Flow by UMR ${config.instrument}: ${event.deviation>0?"above":"below"} average premium`,
        message:`Premium ${event.gap.toFixed(config.price_decimals)} pts; deviation ${event.deviation.toFixed(config.price_decimals)} pts.`});notificationError="";}
      catch{notificationError="Desktop alert failed; check browser notification permissions";}
    }
  }).catch(()=>{notificationError="Alert delivery failed; check extension storage and notification permissions";});
  return notifyChain;
}
function snapshot(){
  try{return buildSnapshot();}
  catch{recover();return buildSnapshot();}
}
function recover(){
  // Retain the last verified display reading, but discard suspect analytics and
  // pending alerts. Reconnect with the existing backoff and start fresh warm-up.
  market?.configure(market.settings);if(market)market.used_index=null;alerts=[];
  drop("Calculation unavailable; reconnecting and restarting warm-up");
}
function buildSnapshot(){
  checkClock();
  const at=now();market.setReference(core.reference(config,at));
  const [m,row]=market.snapshot(at,mono(),enabled&&ack&&!lastError);
  const context=market.reference;m.comparison_source="vest_index";m.alerts_enabled=enabled&&!!context;
  m.alert_pause_reason=enabled?(context?"":"Vest index identity unavailable"):"Monitoring paused";
  if(!enabled)m.reason="Monitoring paused";else if(lastError)m.reason=lastError;
  if(row&&m.status==="LIVE"&&m.alerts_enabled&&m.premium?.alert){
    const event={...row,...Object.fromEntries(["deviation","threshold","side"].map(k=>[k,m.premium[k]])),id:crypto.randomUUID(),observed_at:at,source:"vest_index",run_id:runId};
    alerts.unshift(event);alerts=alerts.slice(0,30);void notify(event);
  }
  m.alerts=alerts.filter(e=>e.contract===m.contract_key);m.coverage.storage_error=storageError;m.coverage.notification_error=notificationError;
  return {schema_version:3,generated_at:at,run_id:runId,comparison_source:"vest_index",source_mode:"Browser extension → direct public Vest WebSocket API",standalone:true,monitor_enabled:enabled,
    status:m.status,reason:m.reason,vest_page_symbol:config.page_symbol,instrument:config.instrument,api_symbol:config.symbol,tick_size:config.tick_size,price_decimals:config.price_decimals,settings:{...market.settings},settings_notice:settingsNotice,sierra_enabled:false,trading_enabled:false,vest:m};
}
async function save(force=false){
  if(!market||!store)return;
  if(!storageReady){void openHistory();return;}
  if(saving)return saveTask;
  if(!force&&mono()-lastSave<5)return;saving=true;lastSave=mono();
  try{saveTask=store.save(market.archive,now());await saveTask;if(storageError.startsWith("Chart storage"))storageError="";}
  catch{storageFailed();}
  finally{saving=false;saveTask=null;}
}
function tick(){
  if(closed||!market)return;
  checkClock();const clock=mono();
  if(enabled){
    if(!socket&&!connecting)void ensureSocket().catch(()=>{});
    if(socket){
      if(!ack&&clock-began>10||pendingPing&&clock-pendingPing>10)drop("Vest subscription/heartbeat timeout; reconnecting");
      // A socket can keep answering PING while a subscribed channel stalls.
      // This watchdog only reconnects; it never relaxes the analytics gates.
      else if(ack&&(clock-tickerProgress>30||market.ticker?.status==="TRADING"&&clock-bookProgress>30))drop("Vest price updates stalled; reconnecting");
      else if(clock-began>900)drop("Refreshing public instrument metadata");
      else if(socket.readyState===WebSocket.OPEN&&!pendingPing&&clock-lastPing>=15){try{socket.send(JSON.stringify({method:"PING",params:[],id:++requestId}));lastPing=pendingPing=clock;}catch{drop("Vest heartbeat failed; reconnecting");}}
    }
  }
  // Sampling and alerts remain at 100ms. Screen delivery is independently 2 Hz.
  const state=snapshot();
  for(const [port,binding] of ports){
    if(clock<(binding.nextUpdateAt??0))continue;
    binding.nextUpdateAt=clock+.5;
    try{port.postMessage({ok:true,state,page_symbol:binding.page,subscription:binding.token});}
    catch{ports.delete(port);try{port.disconnect();}catch{}}
  }
  void save();
}
async function testNotification(){
  const p=await chrome.storage.local.get("desktopAlerts");if(p.desktopAlerts===false)throw Error("Desktop notifications are off. Turn them on and try again.");
  if(await chrome.notifications.getPermissionLevel()!=="granted")throw Error("Notification permission is denied. Check browser and Windows settings.");
  await chrome.notifications.create("",{type:"basic",iconUrl:"icon.png",title:"Vest Flow by UMR — TEST",message:"Desktop notification test only. This is not a market signal.",requireInteraction:true});
}
function message(m){
  // Preserve request order across tabs even while a storage write is pending.
  // Reads and optional history remain independent of this small control queue.
  if(["settings","monitor"].includes(m.type)){
    const task=controlChain.catch(()=>{}).then(()=>applyMessage(m));
    controlChain=task;return task;
  }
  return applyMessage(m);
}
async function applyMessage(m){
  await boot();
  if(m.type==="state"){void ensureSocket().catch(()=>{});return {ok:true,state:snapshot()};}
  if(m.type==="history"){
    if(m.source!==undefined&&m.source!=="vest")throw Error("Only the Vest reference chart is active");
    return {ok:true,history:{...market.archive.candles(market.contract_key,now(),m.span,m.interval),run_id:runId}};
  }
  if(m.type==="settings"){
    const s=core.settings(m.settings);
    if(Object.keys(s).every(key=>s[key]===market.settings[key]))return {ok:true,changed:false,settings:{...market.settings}};
    await chrome.storage.local.set({[settingsKey]:core.storedSettings(s)});if(closed)throw Error("Market closed while saving settings");settingsNotice="";
    // Another tab may have applied the same values while storage was awaited.
    if(Object.keys(s).every(key=>s[key]===market.settings[key]))return {ok:true,changed:false,settings:{...market.settings}};
    market.configure(s);alerts=[];return {ok:true,changed:true,settings:{...market.settings}};
  }
  if(m.type==="monitor"){
    if(typeof m.enabled!=="boolean")throw Error("Invalid monitor choice");
    if(m.enabled===enabled)return {ok:true,state:snapshot()};
    await chrome.storage.local.set({[enabledKey]:m.enabled});if(closed)throw Error("Market closed while saving monitor choice");enabled=m.enabled;
    if(!enabled)drop("Monitoring paused");else{retryAt=0;market.configure(market.settings);alerts=[];void ensureSocket().catch(()=>{});}
    return {ok:true,state:snapshot()};
  }
  if(m.type==="test-alert"){await testNotification();return {ok:true};}
  throw Error("Unknown monitor request");
}

return {config,ports,boot,message,tick,recover,async close(){
  closed=true;drop("Market no longer selected");ports.clear();
  try{await bootPromise;await controlChain.catch(()=>{});await saveTask;await save(true);}catch{}finally{store?.close();}
}};
};
