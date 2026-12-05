/* Route each Vest page to its own public API session. No Python dependency. */
"use strict";
importScripts("config.js","engine.js","store.js","markets.js","session.js");
const sessions=new Map(),bindings=new Map();
const CLOSED_TAB_GRACE_MS=60000;
let metadata=null,metadataAt=0,metadataPromise=null,lastMarket=VestLensConfig.default_market_symbol;
let metadataRetryAt=0,metadataRetryMs=1000,metadataError="Vest market list unavailable; retrying";
let initPromise=null,syncPromise=null,lastSelectionWrite=Promise.resolve();
function authorized(sender){
  if(sender.id!==chrome.runtime.id)return false;
  if(String(sender.url||"").startsWith(chrome.runtime.getURL("")))return true;
  // Chromium can retain the original document URL in sender.url after SPA
  // navigation. Verify its origin and use the browser-supplied current tab URL.
  try{return (sender.frameId===undefined||sender.frameId===0)&&new URL(sender.url).origin==="https://next.vestmarkets.com"&&
    Boolean(VestLensMarkets.pageFromUrl(sender.tab?.url||sender.url));}catch{return false;}
}
async function getMetadata(){
  if(metadata&&Date.now()-metadataAt<60000)return metadata;
  if(Date.now()<metadataRetryAt)throw Error(metadataError);
  if(!metadataPromise)metadataPromise=(async()=>{
    const response=await fetch(VestLensConfig.metadata_url,{credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error("Vest market list unavailable; retrying");
    const value=await response.json();if(!Array.isArray(value?.symbols))throw Error("Vest market metadata is invalid");
    metadata=value;metadataAt=Date.now();metadataRetryMs=1000;metadataRetryAt=0;return value;
  })().catch(error=>{metadataError=error.message;metadataRetryAt=Date.now()+metadataRetryMs;metadataRetryMs=Math.min(30000,metadataRetryMs*2);throw error;}).finally(()=>{metadataPromise=null;});
  return metadataPromise;
}
async function init(){
  if(!initPromise)initPromise=(async()=>{
    const saved=await chrome.storage.local.get("vestLensLastMarket");
    if(typeof saved.vestLensLastMarket==="string")lastMarket=saved.vestLensLastMarket;
    await chrome.alarms.create("vest-lens-watchdog",{periodInMinutes:.5});
  })().catch(error=>{initPromise=null;throw error;});
  return initPromise;
}
function remember(symbol){
  if(lastMarket===symbol)return;lastMarket=symbol;
  // Serialize writes so two tabs cannot leave an older choice on disk.
  lastSelectionWrite=lastSelectionWrite.catch(()=>{}).then(()=>chrome.storage.local.set({vestLensLastMarket:symbol}));
  void lastSelectionWrite.catch(()=>{});
}
async function getSession(page){
  await init();const config=VestLensMarkets.resolve(VestLensConfig,await getMetadata(),page||lastMarket),key=config.symbol;
  const existing=sessions.get(key);
  if(existing&&!existing.closing&&["asset_id","tick_size","depth_group","page_symbol","reference_id"].some(field=>existing.session.config[field]!==config[field])){
    // A market's tick/group can change without an extension release. Retire the
    // old parser and baseline; its tabs reconnect through fresh metadata.
    retire(key,existing);
  }
  if(existing?.closing){await existing.closing;return getSession(page);}
  let entry=existing;
  if(!entry){
    const session=VestLensSession(config,getMetadata);entry={session,ready:null,closing:null,idleSince:Date.now()};sessions.set(key,entry);
    entry.ready=session.boot().catch(error=>{if(sessions.get(key)===entry)sessions.delete(key);throw error;});
  }
  await entry.ready;return entry.session;
}
async function handle(message,sender){
  const page=message.page_symbol||VestLensMarkets.pageFromUrl(sender.url);
  const session=await getSession(page);
  if (message.type === "state" && (message.select === true || !page)) remember(session.config.symbol);
  const result=await session.message(message);
  return {...result,page_symbol:page||session.config.page_symbol,subscription:message.subscription};
}
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(!authorized(sender))return false;
  handle(message||{},sender).then(respond).catch(error=>respond({ok:false,error:error.message,page_symbol:message?.page_symbol,subscription:message?.subscription}));return true;
});
function detach(port){
  const binding=bindings.get(port);if(binding?.session)binding.session.ports.delete(port);
  bindings.delete(port);
}
function retire(key,entry){
  if(entry.closing)return;
  // A crashed/closed tab's lingering port must not retain a market indefinitely.
  for(const [port,binding] of bindings)if(binding.session===entry.session){detach(port);try{port.disconnect();}catch{}}
  entry.closing=entry.session.close().finally(()=>{if(sessions.get(key)===entry)sessions.delete(key);});
}
async function subscribe(port,message){
  if(message?.type!=="subscribe"||typeof message.page_symbol!=="string"||!Number.isSafeInteger(message.subscription))return;
  detach(port);const binding={page:message.page_symbol,token:message.subscription,session:null};bindings.set(port,binding);
  try{
    const session=await getSession(binding.page);if(bindings.get(port)!==binding)return;
    binding.session=session;session.ports.set(port,binding);remember(session.config.symbol);
    const result=await session.message({type:"state"});if(bindings.get(port)===binding){binding.nextUpdateAt=performance.now()/1000+.5;port.postMessage({...result,page_symbol:binding.page,subscription:binding.token});}
  }catch(error){if(bindings.get(port)===binding)try{port.postMessage({ok:false,error:error.message,page_symbol:binding.page,subscription:binding.token});port.disconnect();}catch{}finally{detach(port);}}
}
chrome.runtime.onConnect.addListener(port=>{
  if(port.name!=="vest-lens-live"||!authorized(port.sender)){port.disconnect();return;}
  port.onMessage.addListener(message=>void subscribe(port,message));
  port.onDisconnect.addListener(()=>detach(port));
});
async function syncTabs(){
  if(syncPromise)return syncPromise;
  syncPromise=(async()=>{
    await init();const pages=new Set();
    for(const tab of await chrome.tabs.query({url:"https://next.vestmarkets.com/trade/*"})){
      const page=VestLensMarkets.pageFromUrl(tab.url);if(page)pages.add(page);
    }
    // An open known market remains owned even if metadata refresh is offline.
    const retained=new Set([...sessions].filter(([,entry])=>pages.has(entry.session.config.page_symbol)||pages.has(entry.session.config.symbol)).map(([key])=>key));
    await Promise.allSettled([...pages].map(async page=>{const session=await getSession(page);retained.add(session.config.symbol);}));
    for(const [key,entry] of sessions){
      if(entry.closing)continue;
      if(retained.has(key)){entry.idleSince=null;continue;}
      entry.idleSince??=Date.now();
      if(Date.now()-entry.idleSince>=CLOSED_TAB_GRACE_MS)retire(key,entry);
    }
  })().finally(()=>{syncPromise=null;});
  return syncPromise;
}
const attaching=new Map();
function attachPanel(tabId,replace=false){
  if(attaching.has(tabId))return attaching.get(tabId);
  const task=(async()=>{
    const results=await chrome.scripting.executeScript({target:{tabId},func:()=>({
      route:/^\/trade\/[A-Z0-9][A-Z0-9-]{0,79}\/?$/.test(decodeURIComponent(location.pathname)),
      present:!!document.getElementById("vest-futures-lens-root")
    })});
    if(results?.[0]?.result?.route&&(replace||!results[0].result.present))
      await chrome.scripting.executeScript({target:{tabId},files:["chart.js","market.js","content.js"]});
  })().catch(()=>{}).finally(()=>attaching.delete(tabId));
  attaching.set(tabId,task);return task;
}
async function injectOpenTabs(){
  for(const tab of await chrome.tabs.query({url:"https://next.vestmarkets.com/trade/*"}))await attachPanel(tab.id,true);
}
chrome.runtime.onInstalled.addListener(()=>{void syncTabs().catch(()=>{});void injectOpenTabs().catch(()=>{});});
chrome.runtime.onStartup.addListener(()=>void syncTabs().catch(()=>{}));
chrome.alarms.onAlarm.addListener(a=>{if(a.name==="vest-lens-watchdog")void syncTabs().catch(()=>{});});
chrome.tabs.onUpdated.addListener((id,change,tab)=>{
  if(change.url)void syncTabs().catch(()=>{});
  if((change.url||change.status==="complete")&&VestLensMarkets.pageFromUrl(change.url||tab?.url))void attachPanel(id);
});
chrome.tabs.onRemoved.addListener(()=>void syncTabs().catch(()=>{}));
setInterval(()=>{for(const entry of sessions.values())if(!entry.closing){
  try{entry.session.tick();}catch{entry.session.recover();}
}},100);
void syncTabs().catch(()=>{});
