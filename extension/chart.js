/* Isolated-world chart controller. Draws recorded public observations supplied by the extension worker. */
"use strict";
globalThis.VestLensChart = function ({root, sendMessage, title="Vest price − index", observations="recorded price-gap observations", measureName="Premium"}) {
  const $ = id => root.getElementById(id), svg = $("gap-chart");
  let priceDecimals=2,tickSize=.25;
  const fmt = v => Number.isFinite(v) ? (v > 0 ? "+" : "") + v.toFixed(priceDecimals) : "—";
  const priceFmt=(v,d=priceDecimals)=>Number.isFinite(v)?v.toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d}):"—";
  const time = new Intl.DateTimeFormat("en-GB", {timeZone:"America/New_York",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
  const day = new Intl.DateTimeFormat("en-GB", {timeZone:"America/New_York",month:"short",day:"2-digit"});
  const detail = new Intl.DateTimeFormat("en-GB", {timeZone:"America/New_York",month:"short",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
  const node = (tag, attrs, text) => {
    const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k,v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text !== undefined) n.textContent = text;
    return n;
  };
  let data = null, current = null, plot = null, selected = null, busy = false, next = 0, revision = 0, disposed = false;
  const metric = () => $("chart-metric").value;
  const text=(el,value)=>{if(el&&el.textContent!==value)el.textContent=value;};
  function inspect(announce=false) {
    if(disposed)return;
    svg.querySelector(".crosshair")?.remove();
    if (!plot || selected === null) {
      text($("gap-readout"),"");
      if(announce)text($("gap-a11y"),"Chart selection cleared.");
      return;
    }
    const {rows,x,y,priceY,left,right,top,bottom} = plot;
    const row = rows.find(r => r.at === selected);
    if (!row) {selected = null; inspect(); return;}
    const v = row[metric()], px=x(row.at+data.interval/2), py=y(v.close);
    const group=node("g", {class:"crosshair","pointer-events":"none"});
    group.append(node("line",{x1:px,x2:px,y1:top,y2:bottom,stroke:"var(--lens-ink)","stroke-dasharray":"3 3"}),
      node("line",{x1:left,x2:right,y1:py,y2:py,stroke:"var(--lens-ink)","stroke-dasharray":"3 3"}),
      node("circle",{cx:px,cy:py,r:3,fill:"var(--lens-ink)"}));
    if(priceY&&Number.isFinite(row.price?.close))group.append(node("circle",{cx:px,cy:priceY(row.price.close),r:3,fill:"var(--lens-cyan)"}));
    svg.append(group);
    const priceReadout=Number.isFinite(row.price?.close)?` · Vest midpoint ${priceFmt(row.price.close)}${row.price_count<row.count?` (${row.price_count}/${row.count} price observations, last ${detail.format(new Date(row.price_last_at*1000))} NY)`:""}`:" · Instrument price not recorded";
    const readout=`${detail.format(new Date(row.at*1000))} NY · O ${fmt(v.open)}  H ${fmt(v.high)}  L ${fmt(v.low)}  C ${fmt(v.close)} pts${priceReadout} · ${row.count} observations${row.at+data.interval>data.end?" · forming":""}${row.interrupted?" · interrupted":""}${row.at<data.start?" · partial range boundary":""}`;
    text($("gap-readout"),readout);
    if(announce)text($("gap-a11y"),readout);
  }
  function draw() {
    if(disposed||document.hidden)return;
    const key=metric(),baseline=key==="gap",measure=baseline?measureName:"Deviation";
    const priceRows=data?.bars.filter(r=>Number.isFinite(r.price?.close))||[];
    // Keep help current even when the chart is hidden in compact mode.
    text($("chart-legend"),`${$("chart-style").value==="line"?`Green: closing ${measure}`:`Green: rising ${measure} · coral: falling ${measure}`} · gold: ${baseline?"average premium at each bar's last observation":"no deviation (premium equals its average)"}. Faint cyan: Vest midpoint at each bar's last recorded price, left axis; ${measure} uses the right points axis. The axes scale independently. Sampled observations; gaps stay empty. Dim candles contain interruptions.${baseline&&data&&!data.bars.some(row=>Number.isFinite(row.baseline))?" No recorded average premium in this range.":""}`);
    text($("price-overlay-note"),!data?"":!priceRows.length?"Price line starts with newly recorded history; older prices are unavailable.":data.price_observations<data.observations?"Price line: recorded data only.":"");
    svg.replaceChildren(); plot=null;
    // Hidden SVG text has no measurable width; ResizeObserver redraws on reveal.
    if(!svg.clientWidth)return;
    const width=Math.max(240,Math.min(760,svg.clientWidth));
    svg.setAttribute("viewBox",`0 0 ${width} 244`);
    if (!data) {svg.append(node("text",{x:18,y:100},"Loading recorded history…")); inspect(); return;}
    const rows=data.bars.filter(r=>r[key]);
    if (!rows.length) {svg.append(node("text",{x:18,y:100},"No recorded observations in this range.")); inspect(); return;}
    const last=rows.at(-1);
    const tags=[{kind:"current",value:last[key].close,color:"var(--lens-ink)",name:"Latest recorded "+(baseline?measureName:"Deviation")},
      {kind:"normal",value:baseline?last.baseline:0,color:"var(--lens-accent)",name:baseline?"Average premium at latest bar":"No deviation (premium equals its average)"}].filter(t=>Number.isFinite(t.value));
    const values=rows.flatMap(r=>[r[key].low,r[key].high,...(baseline && Number.isFinite(r.baseline)?[r.baseline]:[])]);
    if (key==="deviation") values.push(0);
    const min=Math.min(...values), max=Math.max(...values), rough=Math.max(tickSize,(max-min)/5), power=10**Math.floor(Math.log10(rough));
    const step=[1,2,5,10].find(n=>n*power>=rough)*power;
    const lo=Math.floor((min-step*.15)/step)*step, hi=Math.ceil((max+step*.15)/step)*step;
    let left=12,priceY=null;
    const top=priceRows.length?44:26,bottom=210,axisInset=10,labelGap=8;
    const y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top);
    const ticks=[], axis=node("g",{class:"y-axis"});
    for(let v=lo;v<=hi+step*.01;v+=step){
      const value=Math.abs(v)<step*.01?0:v;
      ticks.push(value);
      axis.append(node("text",{x:width-axisInset,y:y(value)+4,"text-anchor":"end",style:"font:12px system-ui"},(value>0?"+":"")+value.toFixed(Math.min(8,Math.max(0,-Math.floor(Math.log10(step)))))));
    }
    for(const tag of tags)axis.append(node("text",{class:"axis-measure",x:width-axisInset,y:0,"text-anchor":"end",visibility:"hidden",style:"font:600 12px system-ui"},fmt(tag.value)));
    // Measure the actual styled labels together; resize the gutter on every draw.
    svg.append(axis);
    const right=width-axisInset-Math.ceil(axis.getBBox().width)-labelGap;
    axis.querySelectorAll('.axis-measure').forEach(n=>n.remove());
    if(priceRows.length){
      const prices=priceRows.map(r=>r.price.close),pmin=Math.min(...prices),pmax=Math.max(...prices);
      const roughPrice=Math.max(tickSize,(pmax-pmin)/4),powerPrice=10**Math.floor(Math.log10(roughPrice));
      const priceStep=[1,2,5,10].find(n=>n*powerPrice>=roughPrice)*powerPrice;
      const priceLo=Math.floor((pmin-priceStep*.15)/priceStep)*priceStep,priceHi=Math.ceil((pmax+priceStep*.15)/priceStep)*priceStep;
      priceY=v=>bottom-(v-priceLo)/(priceHi-priceLo)*(bottom-top);
      const priceAxis=node("g",{class:"instrument-price-axis"});
      const digits=Math.min(8,Math.max(0,-Math.floor(Math.log10(priceStep))));
      for(let value=priceLo;value<=priceHi+priceStep*.01;value+=priceStep)
        priceAxis.append(node("text",{x:8,y:priceY(value)+4,style:"font:11px system-ui;fill:var(--lens-cyan)"},priceFmt(value,digits)));
      svg.append(priceAxis);left=8+Math.ceil(priceAxis.getBBox().width)+labelGap;
      priceAxis.append(node("text",{x:8,y:35,style:"font:10px system-ui;fill:var(--lens-cyan)"},"Price"),
        node("line",{x1:left-3,x2:left-3,y1:top,y2:bottom,stroke:"var(--lens-cyan)",opacity:.4}));
      axis.append(node("text",{x:width-axisInset,y:35,"text-anchor":"end",style:"font:10px system-ui"},"Points"));
    }
    // Include the full first/last candle; empty time stays empty.
    const t0=Math.floor(data.start/data.interval)*data.interval, end=Math.ceil(data.end/data.interval)*data.interval;
    const x=t=>left+(t-t0)/(end-t0)*(right-left);
    plot={rows,x,y,priceY,left,right,top,bottom,t0,end,width};
    if(!$("chart-context"))svg.append(node("text",{x:left,y:16},`${key==="gap"?title:"Deviation"} · points`));
    for(const value of ticks){
      const zeroBaseline=key==="deviation" && value===0;
      svg.append(node("line",{class:zeroBaseline?"baseline-zero":"grid-line",x1:left,x2:right,y1:y(value),y2:y(value),stroke:zeroBaseline?"var(--lens-accent)":value===0?"var(--lens-secondary-text)":"var(--lens-grid)","stroke-width":zeroBaseline?1.8:1,"stroke-dasharray":zeroBaseline?"5 3":value===0?"3 3":"none"}));
    }
    const timeAxis=node("g",{class:"x-axis"});
    svg.append(timeAxis);
    const multiDay=end-t0>86400+data.interval, axisTime=multiDay?day:time;
    const sample=node("text",{},multiDay?"30 Sep":"00:00");
    timeAxis.append(sample);
    const timeLabelWidth=Math.ceil(sample.getBBox().width), timeLabelGap=14;
    sample.remove();
    // Use regular clock intervals and enough labels to fill the actual plot.
    const timeStep=[60,120,180,300,600,900,1200,1800,3600,7200,10800,14400,21600,43200,86400,172800,259200,604800]
      .find(seconds=>(!multiDay||seconds>=86400)&&seconds/(end-t0)*(right-left)>=timeLabelWidth+timeLabelGap) || 604800;
    let labelRight=-Infinity;
    for(let at=Math.ceil(t0/timeStep)*timeStep;at<=end;at+=timeStep){
      const px=x(at), label=node("text",{class:"time-label","data-at":at,y:bottom+22,"text-anchor":"middle"},axisTime.format(new Date(at*1000)));
      timeAxis.append(label);
      const half=label.getBBox().width/2, labelX=Math.max(left+half,Math.min(px,right-half));
      if(labelX-half<labelRight+10){label.remove();continue;}
      label.setAttribute("x",labelX);labelRight=labelX+half;
      timeAxis.prepend(node("line",{class:"time-grid",x1:px,x2:px,y1:top,y2:bottom,stroke:"var(--lens-grid)",opacity:.45}),
        node("line",{x1:px,x2:px,y1:bottom,y2:bottom+5,stroke:"var(--lens-line)"}));
    }
    function line(field, color, dashed=false, scale=y, className=null, opacity=1) {
      let path="", prev=null;
      for(const row of data.bars){
        const value=field==="baseline"?row.baseline:row[field]?.close;
        if(!Number.isFinite(value)){prev=null;continue;}
        const move=!prev||row.break_before||row.interrupted||prev.interrupted||row.at-prev.at>data.interval||
          (field==="price"&&(row.price_count<row.count||prev.price_count<prev.count));
        path+=`${move?"M":"L"}${x(row.at+data.interval/2)},${scale(value)} `;prev=row;
      }
      svg.append(node("path",{class:className||(field==="baseline"?"baseline-line":"price-line"),d:path,fill:"none",stroke:color,"stroke-width":1.8,opacity,"pointer-events":"none","stroke-dasharray":dashed?"5 3":"none"}));
    }
    // Draw behind the premium/deviation, using the same clock and its own scale.
    if(priceY){
      line("price","var(--lens-cyan)",false,priceY,"instrument-price-line",.48);
      for(const row of priceRows)svg.append(node("circle",{class:"instrument-price-point",cx:x(row.at+data.interval/2),cy:priceY(row.price.close),r:1.2,fill:"var(--lens-cyan)",opacity:.5,"pointer-events":"none"}));
    }
    if($("chart-style").value==="line") {
      line(key,"var(--lens-green)");
      for(const row of rows) svg.append(node("circle",{cx:x(row.at+data.interval/2),cy:y(row[key].close),r:1.4,fill:"var(--lens-green)"}));
    }
    else {
      const minimumWidth=data.interval===5||data.end-data.start>86400?.1:.7;
      const width=Math.max(minimumWidth,Math.min(12,(right-left)*data.interval/(end-t0)*.65));
      for(const row of rows){
        const v=row[key], px=x(row.at+data.interval/2), color=v.close>=v.open?"var(--lens-green)":"var(--lens-red)";
        const group=node("g",{class:"candle","data-at":row.at,opacity:row.interrupted ? .55 : 1});
        group.append(node("line",{x1:px,x2:px,y1:y(v.high),y2:y(v.low),stroke:color}),
          node("rect",{x:px-width/2,y:Math.min(y(v.open),y(v.close)),width,height:Math.max(1,Math.abs(y(v.open)-y(v.close))),fill:color}));
        svg.append(group);
      }
    }
    if(baseline) {
      line("baseline","var(--lens-accent)",true);
      // A broken path's isolated move has no visible stroke. Keep each recorded
      // baseline visible without drawing continuity across missing intervals.
      for(const row of data.bars) if(Number.isFinite(row.baseline))
        svg.append(node("circle",{class:"baseline-point",cx:x(row.at+data.interval/2),cy:y(row.baseline),r:1.1,fill:"var(--lens-accent)"}));
    }
    // Price badges use the measured gutter and separate when values are close.
    // Each connector still points to the actual recorded value.
    tags.forEach(tag=>tag.labelY=Math.max(top+7,Math.min(bottom-7,y(tag.value))));
    tags.sort((a,b)=>a.labelY-b.labelY);
    if(tags.length===2&&tags[1].labelY-tags[0].labelY<18){
      const middle=(tags[0].labelY+tags[1].labelY)/2;
      tags[0].labelY=Math.max(top+7,Math.min(bottom-25,middle-9));tags[1].labelY=tags[0].labelY+18;
    }
    for(const label of axis.querySelectorAll('text'))if(tags.some(t=>Math.abs(Number(label.getAttribute('y'))-4-t.labelY)<13))label.setAttribute('visibility','hidden');
    for(const tag of tags){
      const group=node('g',{class:tag.kind+'-price-tag','data-value':tag.value,'aria-hidden':'true'});
      group.append(node('title',{},tag.name+': '+fmt(tag.value)+' pts'),
        node('line',{x1:right-2,x2:right+5,y1:y(tag.value),y2:tag.labelY,stroke:tag.color,'stroke-width':1}),
        node('rect',{x:right+3,y:tag.labelY-8,width:width-right-3,height:17,rx:2,fill:'var(--lens-sunk)'}),
        node('text',{x:width-axisInset,y:tag.labelY+4,'text-anchor':'end',style:'font:600 12px system-ui;fill:'+tag.color},fmt(tag.value)));
      svg.append(group);
    }
    svg.setAttribute("aria-label",`${key==="gap"?measureName:"Deviation"} ${$("chart-style").value} chart, ${rows.length} bars, New York time.${priceY?" Vest midpoint line uses the left price axis; the selected gap measure uses the right points axis.":" No recorded instrument price in this range."} Use arrow keys to inspect OHLC values.`);
    inspect();
  }
  function pointer(event) {
    if(!plot)return;
    const r=svg.getBoundingClientRect(), px=(event.clientX-r.left)*plot.width/r.width, py=(event.clientY-r.top)*244/r.height;
    if(px<plot.left||px>plot.right||py<plot.top||py>plot.bottom){selected=null;inspect();return;}
    const target=plot.t0+(px-plot.left)/(plot.right-plot.left)*(plot.end-plot.t0);
    const row=plot.rows.reduce((a,b)=>Math.abs(b.at+data.interval/2-target)<Math.abs(a.at+data.interval/2-target)?b:a);
    // Don't snap across a missing period and imply a quote existed there.
    selected=Math.abs(row.at+data.interval/2-target)<=data.interval/2?row.at:null;
    inspect();
  }
  svg.addEventListener("pointermove",pointer);
  svg.addEventListener("pointerdown",event=>{svg.focus();pointer(event);});
  svg.addEventListener("pointerleave",()=>{selected=null;inspect();});
  svg.addEventListener("keydown",event=>{
    if(!plot||!["ArrowLeft","ArrowRight","Home","End","Escape"].includes(event.key))return;
    event.preventDefault();event.stopPropagation();
    const rows=plot.rows;
    let i=selected===null?rows.length-1:Math.max(0,rows.findIndex(r=>r.at===selected));
    if(event.key==="ArrowLeft")i=Math.max(0,i-1);
    if(event.key==="ArrowRight")i=Math.min(rows.length-1,i+1);
    if(event.key==="Home")i=0;
    if(event.key==="End")i=rows.length-1;
    selected=event.key==="Escape"?null:rows[i].at;inspect(true);
  });
  async function update(state) {
    if(disposed)return;
    current=state;
    priceDecimals=state.price_decimals??2;tickSize=state.tick_size??.25;
    if(data && (data.contract!==state.contract?.symbol || data.run_id!==state.run_id)){data=null;selected=null;next=0;revision++;draw();}
    if(document.hidden||!svg.clientWidth)return;
    if(busy||Date.now()<next||!state.contract)return;
    busy=true; const token=revision, run=state.run_id, contract=state.contract.symbol;
    try {
      const result=await sendMessage({type:"history",span:Number($("chart-range").value),interval:Number($("chart-interval").value)});
      if(disposed||document.hidden||token!==revision||run!==current?.run_id||contract!==current?.contract?.symbol)return;
      if(!result.ok)throw new Error(result.error);
      if(result.history.run_id!==run||result.history.contract!==contract)throw new Error("Monitor changed; refreshing history");
      data=result.history;
      // Corrected source buckets are omitted by the engine at every resolution.
      const excluded=data.excluded_observations?` · ${data.excluded_observations} observations excluded after an index correction`:"";
      $("chart-coverage").textContent=`${data.observations.toLocaleString()} ${observations}${data.first_at?` · ${detail.format(new Date(data.first_at*1000))} – ${detail.format(new Date(data.last_at*1000))} NY`:""}${data.truncated?" · archive limit reached":""}${data.skipped_records?` · ${data.skipped_records} damaged log records skipped`:""}${data.restore_overlaps?` · ${data.restore_overlaps} overlapping saved buckets omitted; newer observations kept`:""}${data.price_observations?` · ${data.price_observations.toLocaleString()} recorded midpoint observations since ${detail.format(new Date(data.price_first_at*1000))} NY`:" · Instrument prices begin recording with version 0.9.0"}${data.skipped_price_records?` · ${data.skipped_price_records} invalid price series omitted; premium history retained`:""}`;
      draw();
      if(excluded)$("chart-coverage").textContent+=excluded;
    } catch(error) {
      if(disposed||document.hidden||token!==revision)return;
      $("chart-coverage").textContent=`History unavailable: ${error.message}. Any chart shown is retained history.`;
    } finally {busy=false;next=token===revision?Date.now()+1000:0;}
  }
  function reload(){
    globalThis.VestLensChart.constrain(root);
    data=null;selected=null;next=0;revision++;
    text($("chart-coverage"),svg.clientWidth?"Loading selected history…":"History selection changed. Open the chart to load its coverage.");
    draw();if(current)update(current);
  }
  for(const id of ["chart-range","chart-interval"]) $(id).addEventListener("change",reload);
  $("chart-settings")?.addEventListener("lens-chart-restored",reload);
  for(const id of ["chart-style","chart-metric"]) $(id).addEventListener("change",draw);
  draw();
  const resize=new ResizeObserver(()=>{if(!svg.isConnected){resize.disconnect();return;}draw();});
  resize.observe(svg);
  // Discard in-flight hidden responses; the next fresh state reloads the chart.
  function visibilityChanged(){revision++;next=0;}
  document.addEventListener("visibilitychange",visibilityChanged);
  return {update,dispose(){disposed=true;current=null;revision++;resize.disconnect();document.removeEventListener("visibilitychange",visibilityChanged);}, pause(){
    if(current){current=null;revision++;next=0;}
  }, clear(){
    current=null;data=null;plot=null;revision++;next=0;draw();
    $("chart-coverage").textContent="History hidden for this market.";$("chart-legend").textContent="";
  }};
};
// The quick picker, full settings and chart reload share the same constraints.
globalThis.VestLensChart.constrain = root => {
  const span=Number(root.getElementById("chart-range").value),field=root.getElementById("chart-interval");
  const minimum=span>86400?300:span>14400?60:span>3600?15:5;
  for(const option of field.options)option.disabled=Number(option.value)<minimum;
  if(Number(field.value)<minimum)field.value=String(minimum);
};
