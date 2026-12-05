"use strict";
chrome.storage.local.get('lensTheme').then(p=>{document.documentElement.dataset.theme=p.lensTheme==='light'?'light':'dark';}).catch(()=>{});
let enabled=true,pageSymbol=null,apiSymbol=null,monitorBusy=false,selectedTabId=null;
function render(result){
  if(!result?.ok||!result.state){document.getElementById('status').textContent=result?.error||'Extension unavailable';document.getElementById('monitor').disabled=true;return;}
  const state=result.state;enabled=state.monitor_enabled!==false;pageSymbol=state.vest_page_symbol;apiSymbol=state.api_symbol;
  document.getElementById('status').textContent=`${pageSymbol} · ${state.vest.status}${state.vest.reason==='OK'?'':': '+state.vest.reason}`;
  document.getElementById('monitor').textContent=enabled?'Pause this market':'Resume this market';document.getElementById('monitor').disabled=monitorBusy;
  document.getElementById('show').textContent='Open '+pageSymbol;document.getElementById('show').disabled=!pageSymbol;
}
async function initialize(){
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});let page;
  try{const url=new URL(tab?.url),match=/^\/trade\/([^/]+)\/?$/.exec(url.pathname);if(url.origin==='https://next.vestmarkets.com'&&match){page=decodeURIComponent(match[1]);selectedTabId=tab.id;}}catch{}
  render(await chrome.runtime.sendMessage({type:'state',page_symbol:page,select:Boolean(page)}));
}
initialize().catch(()=>render({error:'Extension unavailable. Refresh Vest after reloading the extension.'}));
document.getElementById('monitor').onclick=async()=>{monitorBusy=true;document.getElementById('monitor').disabled=true;try{const result=await chrome.runtime.sendMessage({type:'monitor',page_symbol:pageSymbol,enabled:!enabled});monitorBusy=false;render(result);}catch(error){monitorBusy=false;render({error:error.message});}};
document.getElementById("show").addEventListener("click", async () => {
  if(!pageSymbol)return;const button=document.getElementById('show');button.disabled=true;
  try{
    const url='https://next.vestmarkets.com/trade/'+encodeURIComponent(pageSymbol);
    const tabs=(await chrome.tabs.query({url:'https://next.vestmarkets.com/trade/*'})).filter(tab=>[pageSymbol,apiSymbol].includes(decodeURIComponent(new URL(tab.url).pathname.split('/').filter(Boolean).at(-1)))).sort((a,b)=>(b.id===selectedTabId)-(a.id===selectedTabId));
    if(tabs.length){for(const tab of tabs)await chrome.scripting.executeScript({target:{tabId:tab.id},files:['chart.js','market.js','content.js']});await chrome.tabs.update(tabs[0].id,{active:true});}
    else await chrome.tabs.create({url});
    document.getElementById('status').textContent=pageSymbol+' opened. Use ▱ for the compact pill or ? beside either value for help.';
  }catch(error){document.getElementById('status').textContent='Could not open '+pageSymbol+': '+error.message;}
  finally{button.disabled=false;}
});
