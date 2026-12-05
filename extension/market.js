/* Public Vest analytics. No accounts, orders or futures dependency. */
"use strict";
globalThis.VestLensMarket = function({root, sendMessage}) {
  const $=id=>root.getElementById(id), pane=$("vest-view");
  let priceDecimals=2,tickSize=.25;
  const fmt=(v,d=priceDecimals)=>Number.isFinite(v)?v.toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d}):"—";
  const signed=v=>Number.isFinite(v)?(v>0?"+":"")+fmt(v):"—";
  const clock=new Intl.DateTimeFormat("en-GB",{timeZone:"America/New_York",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
  const text=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value;};
  const attr=(el,name,value)=>{if(el.getAttribute(name)!==value)el.setAttribute(name,value);};
  const band=(prefix,premium=false)=>`<div class="metric-band${premium?" premium-band":""}"><div id="${prefix}-meter" class="pill-meter" role="img" aria-label="Waiting for fresh ${premium?"premium":"deviation"}">${premium?`<span id="${prefix}-fill" class="premium-fill hidden"></span>`:""}<span id="${prefix}-marker" class="pill-marker hidden"></span></div><div class="band-labels"><span id="${prefix}-limit-low">—</span><span id="${prefix}-limit-high">—</span></div></div>`;
  pane.innerHTML=`<style>
    .normal-key{color:var(--lens-accent)}.normal-key:before{content:'━';margin-right:4px}.vest-secondary,.vest-note{font-size:12px;color:var(--lens-secondary-text);overflow-wrap:anywhere}.vest-secondary{margin-top:2px}.vest-note{margin:5px 0}.vest-note:empty{display:none}#vest-reason{color:var(--lens-accent);margin:3px 0}#vest-gap-readout{font-size:11px;margin:3px 0;line-height:1.4}#vest-gap-readout:empty{display:none}.vest-stats{display:grid;grid-template-columns:1fr 1fr;gap:7px 12px;font-size:12px;padding:8px 0}.vest-stats b{display:block;font-size:14px;color:var(--lens-ink);font-variant-numeric:tabular-nums}.vest-stats span{color:var(--lens-secondary-text)}
    .vest-chart-wrap{position:relative;margin-top:7px}.vest-chart-wrap svg{margin-top:0}.chart-context-bar{position:absolute;z-index:1;top:1px;left:9px;display:flex;align-items:center;gap:5px;max-width:calc(100% - 62px);white-space:nowrap}.chart-context-bar button{font-size:12px;line-height:18px;padding:2px 5px;min-height:24px;border-color:transparent;background:transparent}.chart-context-bar button:hover{border-color:var(--lens-control-border)}.chart-context-bar .normal-key{font-size:11px;line-height:24px}#vest-gap-chart:focus-visible{outline:2px solid var(--lens-accent);outline-offset:2px}#chart-preference-feedback{color:var(--lens-accent)}
    .chart-time-menu{position:absolute;z-index:2;top:29px;left:8px;right:8px;padding:9px 10px;background:var(--lens-surface);border:1px solid var(--lens-control-border);border-radius:7px;box-shadow:0 8px 20px rgba(0,0,0,.22)}.chart-time-menu fieldset{min-width:0;margin:0 0 6px;padding:0;border:0}.chart-time-menu legend{padding:0;margin-bottom:4px;font-size:11px;color:var(--lens-secondary-text)}.chart-time-choices{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}#quick-chart-range{grid-template-columns:repeat(5,minmax(0,1fr))}.chart-time-choices button{padding:3px 2px;min-height:28px;font-size:12px}.chart-time-choices button[aria-pressed=true]{color:var(--lens-accent-strong);border-color:var(--lens-accent-strong);background:var(--lens-sunk)}.chart-time-close{position:absolute;top:4px;right:6px;padding:0;min-width:24px;min-height:24px;font-size:16px;border:0;background:transparent}.chart-time-hint{margin:0;font-size:10px;line-height:1.4;color:var(--lens-secondary-text)}#chart-context[aria-expanded=true]{color:var(--lens-accent-strong);border-color:var(--lens-control-border)}
    .vest-top{display:block}.vest-alert-state{display:block;margin-top:2px;font-size:11px}
    .chart-context-bar{position:relative;top:auto;left:auto;max-width:none;flex-wrap:wrap;gap:0 4px;padding:3px 4px}
  </style>
  <div class="feed-row"><span id="vest-status" class="feed-symbol">Vest</span><button id="vest-feed-dot" class="feed-dot" type="button" data-state="updating" aria-label="Connecting · Open connection details" aria-haspopup="dialog" aria-controls="lens-popover"></button><span id="vest-reading-age" class="reading-age">—</span></div>
  <div class="metric-pair"><div title="Current premium minus its recent weighted average"><button id="values-help" class="text-action" type="button" aria-haspopup="dialog" aria-controls="lens-popover">Deviation ?</button><b id="vest-deviation">—</b><span id="vest-deviation-label" class="metric-caption">points</span><div class="metric-context" title="Alerts require fresh data and the chosen hold time. During delays, this is the last recorded distance.">Alert distance<span id="vest-threshold" class="metric-reference">—</span></div>${band("normal")}</div><div title="How far Vest is trading above or below its published index"><button id="price-details" class="text-action" type="button" aria-haspopup="dialog" aria-controls="lens-popover">Premium ?</button><b id="vest-premium">—</b><span id="vest-premium-label" class="metric-caption">points</span><div class="metric-context" title="Recent weighted average of the premium, with large jumps softened.">Average premium<span id="vest-normal" class="metric-reference">—</span></div>${band("normal-premium",true)}</div></div>
  <div class="vest-chart-wrap"><div class="chart-context-bar"><button id="chart-context" type="button" aria-label="Change chart history and bar size" aria-expanded="false" aria-controls="chart-time-menu" title="Change history or bar size here">1h · 1m</button><button id="chart-measure" type="button" aria-haspopup="dialog" aria-controls="lens-popover" title="Choose measure and display" aria-label="Open chart choices">Premium ▾</button><span id="chart-baseline-key" class="normal-key">Average premium</span></div><svg id="vest-gap-chart" viewBox="0 0 520 244" tabindex="0" role="img" aria-label="Recorded Vest premium chart" style="cursor:crosshair"></svg>
    <div id="chart-time-menu" class="chart-time-menu hidden" role="group" aria-label="Chart time controls"><button id="chart-time-close" class="chart-time-close" type="button" aria-label="Close chart time controls">×</button><fieldset><legend>History</legend><div id="quick-chart-range" class="chart-time-choices"></div></fieldset><fieldset><legend>Bar size</legend><div id="quick-chart-interval" class="chart-time-choices"></div></fieldset><p id="chart-time-hint" class="chart-time-hint"></p><p id="chart-recording-note" class="chart-time-hint" style="margin-top:7px;border-top:1px solid var(--lens-border);padding-top:6px"></p></div>
  </div>
  <div id="vest-gap-readout" class="vest-note"></div><div id="vest-price-overlay-note" class="vest-note"></div><div id="vest-gap-a11y" class="sr-only" role="status" aria-live="polite" aria-atomic="true"></div>
  <div id="chart-preference-feedback" class="vest-note" role="status" aria-live="polite"></div>`;
  $("pill-deviation-band").innerHTML=band("pill");
  $("pill-premium-band").innerHTML=band("pill-premium",true);
  $("vest-diagnostics").innerHTML=`<div class="vest-stats"><span>Premium · basis points<b id="vest-premium-bps">—</b></span><span>Data source<b id="vest-source">Direct API</b></span></div><p id="vest-coverage" class="vest-note"></p>`;
  const chart=globalThis.VestLensChart({root:{getElementById:id=>$("vest-"+id)||$(id)},
    sendMessage:message=>sendMessage({...message,source:"vest"}),title:"Vest midpoint − Vest index",observations:"recorded price-gap observations",measureName:"Premium"});
  let latest=null,marketSymbol="Vest",identity=null,lastReading=null,held=false,lastInvalidation=null;
  function activity(state){
    const m=state.vest,p=m.premium,c=m.coverage;
    text("vest-premium-bps",(Number.isFinite(p?.bps)?(p.bps>0?"+":"")+fmt(p.bps,2):"—")+" bps");text("vest-source","Direct API");
    const age=value=>!Number.isFinite(value)?"unavailable":value<0?fmt(-value,2)+"s ahead of PC clock":fmt(value,1)+"s old";
    text("vest-coverage","Book "+age(m.book_age_seconds)+" · ticker "+age(m.ticker_age_seconds)+(p?" · index skew "+fmt(p.skew_seconds)+"s":"")+". Observed since "+(c?.continuous_since?clock.format(new Date(c.continuous_since*1000))+" NY":"—")+"; "+(c?.connection_gaps??0)+" connection gaps. "+(c?.storage_error||"")+" "+(c?.notification_error||""));
  }
  $("monitor-options").addEventListener("toggle",()=>{if($("monitor-options").open&&latest)activity(latest);});
  function readiness(feed,label,phase,reason,displayStatus){
    const status=displayStatus||(feed==="LIVE"?"Live":feed==="PARTIAL"?"Connecting":"Paused");
    const dotState=status==="Live"?"live":["Paused","Market paused"].includes(status)?"paused":"updating";
    text("vest-status",marketSymbol);text("pill-symbol",marketSymbol);
    for(const prefix of ["vest","pill","collapsed"]){
      const dot=$(prefix+"-feed-dot"),description=status+". "+label+(reason?". "+reason:"")+" · Open connection details";
      const detail=prefix==="collapsed"?marketSymbol+" · "+description:description;
      attr(dot,"data-state",dotState);attr(dot,"title",detail);attr(dot,"aria-label",detail);
    }
    // Routine feed changes stay out of the live region: accessible details are
    // available from either dot without repeatedly announcing brief delays.
    text("feed-status-detail",status);text("vest-alert-status",label);text("vest-reason",reason);
    attr($("pill"),"aria-label","Vest Flow by UMR compact view. "+status+". "+label+(reason?". "+reason:""));
  }
  function compactValues(p){
    for(const prefix of ["vest","pill"]){
      for(const [name,value] of [["deviation",p?.deviation],["premium",p?.points],["normal",p?.baseline]]){
        const id=prefix+"-"+name;text(id,name==="deviation"&&p&&!Number.isFinite(value)?"Learning":signed(value));
        if(name!=="normal"){$(id).classList.toggle("positive",Number.isFinite(value)&&value>0);$(id).classList.toggle("negative",Number.isFinite(value)&&value<0);}
      }
      text(prefix+"-threshold",Number.isFinite(p?.threshold)&&p.threshold>0?"±"+fmt(p.threshold):"—");
      text(prefix+"-deviation-label",Number.isFinite(p?.deviation)?direction(p.deviation)+" · pts":"points");
      text(prefix+"-premium-label",Number.isFinite(p?.points)?direction(p.points,"index")+" · pts":"points");
    }
    const valid=Number.isFinite(p?.deviation)&&Number.isFinite(p?.threshold)&&p.threshold>0;
    for(const prefix of ["normal","pill"]){
      const marker=$(prefix+"-marker"),meter=$(prefix+"-meter");marker.classList.toggle("hidden",!valid);
      if(valid){const left=Math.max(2,Math.min(98,50+40*p.deviation/p.threshold)).toFixed(2)+"%";if(marker.style.left!==left)marker.style.left=left;}
      attr(meter,"aria-label",valid?"Deviation "+signed(p.deviation)+" points. The centre means the premium is at its average. Alert boundaries: minus and plus "+fmt(p.threshold)+" points. Values beyond the ends are clamped.":"Waiting for fresh deviation");
      attr(meter,"title",valid?"Premium equals its average in the centre · alert boundaries ±"+fmt(p.threshold)+" pts":"Waiting for fresh deviation");
      text(prefix+"-limit-low",valid?signed(-p.threshold):"—");text(prefix+"-limit-high",valid?signed(p.threshold):"—");
    }
    const premiumValid=Number.isFinite(p?.points);
    // Independent, symmetric display range around the index. It does not set
    // alert thresholds; those continue to apply only to deviation from average premium.
    let extent=null;
    if(premiumValid){
      const raw=Math.max(Math.abs(p.points),tickSize),padded=Number.isFinite(raw*1.1)?raw*1.1:raw;
      const unit=10**Math.floor(Math.log10(padded)),step=[1,2,5,10].find(n=>n*unit>=padded);
      extent=Number.isFinite(step*unit)?step*unit:padded;
    }
    for(const prefix of ["normal-premium","pill-premium"]){
      const meter=$(prefix+"-meter"),marker=$(prefix+"-marker"),fill=$(prefix+"-fill");
      marker.classList.toggle("hidden",!premiumValid);fill.classList.toggle("hidden",!premiumValid);
      if(premiumValid){
        const left=Math.max(2,Math.min(98,50+48*(p.points/extent)));
        marker.style.left=left.toFixed(2)+"%";fill.style.left=Math.min(50,left).toFixed(2)+"%";fill.style.width=Math.abs(left-50).toFixed(2)+"%";
        fill.style.background=p.points<0?"var(--lens-purple)":"var(--lens-cyan)";
      }
      text(prefix+"-limit-low",premiumValid?signed(-extent):"—");text(prefix+"-limit-high",premiumValid?signed(extent):"—");
      const description=premiumValid?"Premium "+signed(p.points)+" points versus index. The centre means Vest price matches the index. Auto-scaled display bounds: minus and plus "+fmt(extent)+" points; these are not alert boundaries.":"Waiting for fresh premium";
      attr(meter,"aria-label",description);attr(meter,"title",description);
    }
  }
  function direction(value,reference="average"){
    return (Math.abs(value)<.5*10**(-priceDecimals)?"At ":value>0?"Above ":"Below ")+reference;
  }

  const validReading=p=>p&&[p.at,p.mid,p.index,p.points].every(Number.isFinite)&&p.mid>0&&p.index>0;
  function showReading(p,isHeld){
    held=!!p&&isHeld;compactValues(p);
    const clockMismatch=p&&p.at>Date.now()/1000+1;
    const age=p?Math.max(0,Math.floor(Date.now()/1000-p.at)):0;
    const elapsed=age<60?age+"s":age<3600?Math.floor(age/60)+"m "+age%60+"s":age<86400?Math.floor(age/3600)+"h "+Math.floor(age%3600/60)+"m":Math.floor(age/86400)+"d "+Math.floor(age%86400/3600)+"h";
    const label=p?clockMismatch?"Recorded · "+new Date(p.at*1000).toLocaleString():(held?(p.restored?"Saved reading":"Last valid"):"Updated")+" · "+elapsed+" ago":"Waiting for first reading";
    const details=p?"Recorded "+new Date(p.at*1000).toLocaleString()+". "+(held?"Previous comparison only; alerts wait for fresh matched prices.":"Matched price and index from Vest."):"No valid comparison has arrived for this market yet.";
    for(const prefix of ["vest","pill"]){
      text(prefix+"-reading-age",p?clockMismatch?"Saved":elapsed+" ago":"—");
      attr($(prefix+"-reading-age"),"title",label+". "+details);attr($(prefix+"-reading-age"),"aria-label",label+". "+details);
      const pair=$(prefix+"-premium").closest(".metric-pair");attr(pair,"data-held",String(held));attr(pair,"aria-description",details);
    }
    text("feed-reading-detail",label+". "+details);
    text("vest-prices",p?(held?(p.restored?"Saved reading: ":"Last valid reading: "):"")+"Vest price "+fmt(p.mid)+" · Index "+fmt(p.index)+" · Premium "+signed(p.points)+" pts. "+(held?details:""):"Waiting for the first matched price and index.");
  }

  function unavailable(message){
    latest=null;showReading(lastReading,true);chart.pause();readiness("PAUSED","Alerts paused","paused",message,"Reconnecting");
    text("vest-source","API unavailable");
    for(const id of ["vest-premium-bps","vest-coverage"])text(id,"—");
  }
  return {unavailable,dispose(){
    latest=null;chart.dispose();
    // Timers stop on context invalidation. Leave an absolute time, never a
    // frozen relative age that could continue to look recent.
    if(lastReading)for(const prefix of ["vest","pill"]){
      text(prefix+"-reading-age","Saved");const detail="Last valid · "+new Date(lastReading.at*1000).toLocaleString();
      attr($(prefix+"-reading-age"),"title",detail);attr($(prefix+"-reading-age"),"aria-label",detail);text("feed-reading-detail",detail);
    }
  },clear(message,symbol="Vest"){identity=null;lastReading=null;marketSymbol=symbol;text("pill-symbol",symbol);unavailable(message);chart.clear();},render(state){
    const m=state.vest,age=Date.now()/1000-m?.generated_at;
    if(!m||typeof m.contract_key!=="string"){unavailable("Monitor data unavailable");return;}
    const nextIdentity=JSON.stringify([state.api_symbol,m?.contract_key]);
    if(identity!==nextIdentity){lastReading=null;lastInvalidation=null;identity=nextIdentity;chart.clear();}
    if(!m||!Number.isFinite(age)||age>3||age< -1){unavailable(m?"Monitor heartbeat stale":"Monitor data unavailable");return;}
    latest=state;marketSymbol=state.vest_page_symbol||"Vest";
    priceDecimals=Number.isInteger(state.price_decimals)?Math.max(2,Math.min(8,state.price_decimals)):2;
    tickSize=Number.isFinite(state.tick_size)&&state.tick_size>0?state.tick_size:.25;
    // Ordinary delays retain the local cache. A confirmed source correction is
    // different: the worker supplies a safe fallback, which may be older.
    if(Number.isFinite(m.reading_invalidated_through)&&m.reading_invalidated_through!==lastInvalidation){
      lastInvalidation=m.reading_invalidated_through;
      lastReading=null;
      chart.clear();
    }
    const p=m.premium,fresh=m.status==="LIVE"&&validReading(p)&&p.at<=Date.now()/1000+1&&(!lastReading||p.at>=lastReading.at);
    const candidate=fresh?p:m.last_reading;
    if(validReading(candidate)&&candidate.at<=Date.now()/1000+1&&(!lastReading||candidate.at>=lastReading.at))lastReading={...candidate};
    showReading(lastReading,!fresh);
    let phase="ready",label="Alerts ready",reason=m.reason==="OK"?"":(m.reason||"");
    if(!fresh){phase="paused";label="Alerts paused";}
    else if(!m.alerts_enabled){phase="paused";label="Alerts paused";reason=m.alert_pause_reason||"Waiting for verified reference context";}
    else if(!p.ready){
      phase="warming";const seconds=Math.ceil(p.warmup_remaining_seconds||0),remaining=seconds?Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0"):"more samples";
      label="Learning average premium · "+remaining;
    }
    if(m.coverage?.notification_error){phase="delivery unavailable";label="Alert delivery unavailable";reason=m.coverage.notification_error;}
    reason=({"Waiting for aligned Vest index":"Waiting for the next index update.","Book live; ticker/index stale":"Waiting for the next index update.","Vest book stale or unavailable":"Waiting for the next price update."})[reason]||reason;
    const status=fresh?"Live":state.monitor_enabled===false?"Paused":m.reference?.market_status&&m.reference.market_status!=="TRADING"?"Market paused":held?"Updating":"Connecting";
    readiness(m.status,label,phase,reason,status);
    text("pill-symbol",state.vest_page_symbol||"Vest");
    if(!$("settings-panel").classList.contains("hidden")&&$("monitor-options").open)activity(state);
    chart.update({contract:{symbol:m.contract_key},run_id:state.run_id,price_decimals:priceDecimals,tick_size:tickSize});
  }};
};
