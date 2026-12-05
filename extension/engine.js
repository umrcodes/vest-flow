/* Deterministic public protocol, causal baseline and bounded browser analytics. */
"use strict";
globalThis.VestLensCore = (()=>{
  const finite=Number.isFinite, uuid=()=>crypto.randomUUID();
  // Exchange and desktop wall clocks can differ slightly after a restart.
  // This is bounded tolerance, not clock correction: keep source timestamps,
  // causal index matching, and the separate monotonic receive-age check.
  const SOURCE_CLOCK_TOLERANCE_SECONDS=1;
  const sourceFresh=(at,wall,maxAge=5)=>finite(at)&&finite(wall)&&at<=wall+SOURCE_CLOCK_TOLERANCE_SECONDS&&wall-at<=maxAge;
  const bounds={baseline_half_life_minutes:[1,240],minimum_deviation_points:[1e-12,1e12],sigma_multiple:[1,10],
    persistence_seconds:[1,120],cooldown_seconds:[10,3600],warmup_seconds:[60,7200],minimum_samples:[10,1000]};
  function settings(value){
    if(!value||Object.keys(value).length!==Object.keys(bounds).length)throw Error("Unknown or missing alert setting");
    for(const [key,[lo,hi]] of Object.entries(bounds)){
      // null means Auto; numeric values remain an optional manual minimum.
      if(key==="minimum_deviation_points"&&value[key]===null)continue;
      if(!finite(value[key])||value[key]<lo||value[key]>hi)throw Error(`Invalid ${key}`);
    }
    return {...value};
  }
  function storedSettings(value){return {version:2,settings:settings(value)};}
  function restoreSettings(value,defaults,tick){
    if(value===undefined)return {settings:settings(defaults),notice:""};
    if(value?.version!==undefined){
      if(value.version!==2||Object.keys(value).length!==2)throw Error("Unsupported saved settings version");
      return {settings:settings(value.settings),notice:""};
    }
    const restored=settings(value),oldDefault=Number((48*tick).toPrecision(10));
    // This comparison migrates the pre-0.10 default only; new manual choices
    // are versioned, so deliberately choosing 48 ticks is preserved on restart.
    const migrate=restored.minimum_deviation_points===oldDefault;
    if(migrate)restored.minimum_deviation_points=null;
    return {settings:restored,notice:migrate?"The previous 48-tick minimum switched to Auto. Choose Auto + minimum in Advanced to set your own floor.":""};
  }
  const number=v=>typeof v==="boolean"||v===null||v===""?null:finite(Number(v))?Number(v):null;
  function decimal(v,positive=false,nonnegative=false){
    if(typeof v!=="string"||!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(v))throw Error("Invalid source decimal");
    const n=number(v);if(n===null||(positive&&n<=0)||(nonnegative&&n<0))throw Error("Invalid decimal domain");return n;
  }
  const timestamp=v=>Number.isInteger(v)&&v>0&&v<1e15?v/1000:null;
  const channels=c=>[`${c.symbol}@depth_${c.depth_group}`,`${c.symbol}@ticker`];
  function reference(c,now){
    if(c.reference_id)return c.reference_id;
    if(now>=Date.parse(c.roll_review_by_utc)/1000)return null;
    return c.contracts.find(x=>Date.parse(x.from_utc)/1000<=now&&now<Date.parse(x.until_utc)/1000)?.symbol||null;
  }
  function metadata(c,value){
    const item=value?.symbols?.find(x=>x.symbol===c.symbol);
    if(item?.assetId!==c.asset_id||item?.tickSizes?.[0]!==c.depth_group||Number(item.minTickSize)!==c.tick_size)throw Error("Vest instrument metadata changed; reopen this market after updating the extension");
  }
  function parse(raw,c){
    if(typeof raw!=="string"||raw.length>1048576)throw Error("Unsupported public message");
    const m=JSON.parse(raw);if(!m||typeof m!=="object"||Array.isArray(m))throw Error("Invalid public message");
    if(m.channel===undefined)return {kind:"control",control:m};
    if(!channels(c).includes(m.channel))throw Error("Unrequested channel");
    const kind=m.channel.split("@")[1],at=timestamp(m.tsMs),d=m.data;
    const out={kind:kind.startsWith("depth_")?"depth":"ticker",at,valid:false};
    try{
      if(!d||typeof d!=="object"||Array.isArray(d))throw Error("Invalid public data");
      if(out.kind==="depth"){
        if(at===null||["U","u","sequence","seq","sequenceId","prevSeq","lastUpdateId","updateId","delta"].some(k=>k in m||k in d)||["delta","update"].includes(m.type)||["delta","update"].includes(d.type))throw Error("Unsupported depth protocol");
        const sides=["bids","asks"].map((side,i)=>{
          if(!Array.isArray(d[side])||d[side].length>10000)throw Error("Invalid snapshot sides");
          const all=d[side].map(level=>{if(!Array.isArray(level)||level.length!==2)throw Error("Invalid level");return [decimal(level[0],true),decimal(level[1],false,true)];}).filter(x=>x[1]>0);
          if(!all.length||all.some((x,j)=>!finite(x[0]*x[1])||j>0&&(i?all[j-1][0]>=x[0]:all[j-1][0]<=x[0])))throw Error("Empty or unordered depth");
          return all;
        });
        if(sides[0][0][0]>sides[1][0][0])throw Error("Crossed book");
        out.bid=sides[0][0][0];out.ask=sides[1][0][0];out.mid=out.bid+(out.ask-out.bid)/2;
        if(!finite(out.mid)||out.mid<=0)throw Error("Invalid derived midpoint");
      }else if(out.kind==="ticker"){
        if(d.symbol!==c.symbol||at===null||typeof d.status!=="string")throw Error("Ticker identity or timestamp missing");
        out.index=decimal(d.indexPrice,true);out.mark=decimal(d.markPrice,true);out.status=d.status;
      }
      out.valid=true;
    }catch(error){out.error=error.message;}
    return out;
  }
  class Baseline{
    constructor(s,tick){this.settings=settings(s);this.tick=tick;this.mean=null;this.variance=0;this.last=null;this.first_at=null;this.valid_seconds=0;this.samples=0;this.armed=true;this.last_alert=-Infinity;this.invalidate();}
    invalidate(){this.candidate_start=null;this.candidate_side=0;}
    observe(at,gap){
      if(!finite(at)||!finite(gap))throw Error("Non-finite observation");
      if(this.last!==null&&at<=this.last)return null;
      if(this.last!==null&&at-this.last>60)Object.assign(this,new Baseline(this.settings,this.tick));
      const dt=this.last===null?0:at-this.last,prior=this.mean,sigma=Math.max(this.tick,Math.sqrt(Math.max(0,this.variance))),s=this.settings;
      const threshold=Math.max(s.minimum_deviation_points??0,s.sigma_multiple*sigma),deviation=prior===null?null:gap-prior;
      const alpha=-Math.expm1(-Math.log(2)*dt/(60*s.baseline_half_life_minutes)),residual=prior===null?0:Math.max(-6*sigma,Math.min(6*sigma,deviation));
      const nextMean=prior===null?gap:prior+alpha*residual,nextVariance=prior===null?0:(1-alpha)*(this.variance+alpha*residual*residual);
      // Validate the entire update before changing persistence or learned state.
      if(![sigma,threshold,nextMean,nextVariance].every(finite)||deviation!==null&&!finite(deviation))throw Error("Non-finite baseline calculation");
      const ready=this.valid_seconds>=s.warmup_seconds&&this.samples>=s.minimum_samples,side=deviation===null?0:deviation>0?1:-1;
      let alert=false;
      if(!ready||deviation===null||Math.abs(deviation)<threshold){this.invalidate();if(deviation!==null&&Math.abs(deviation)<threshold*.5)this.armed=true;}
      else if(this.armed){
        if(side!==this.candidate_side){this.candidate_start=at;this.candidate_side=side;}
        if(at-this.candidate_start>=s.persistence_seconds&&at-this.last_alert>=s.cooldown_seconds){alert=true;this.armed=false;this.last_alert=at;}
      }
      this.mean=nextMean;this.variance=nextVariance;
      this.first_at??=at;this.last=at;this.samples++;this.valid_seconds+=Math.min(dt,10);
      return {baseline:prior,deviation,sigma,threshold,ready,alert,side:side>0?"Vest rich":"Vest cheap",warmup_remaining_seconds:Math.max(0,s.warmup_seconds-this.valid_seconds),samples:this.samples};
    }
  }
  function ohlc(old,value){
    if(!old)return {open:value,high:value,low:value,close:value};
    old.high=Math.max(old.high,value);old.low=Math.min(old.low,value);old.close=value;return old;
  }
  function merge(old,value){
    if(!value)return old;if(!old)return {...value};old.high=Math.max(old.high,value.high);old.low=Math.min(old.low,value.low);old.close=value.close;return old;
  }
  class History{
    // Keep the existing 15s archive intact. Fine bars are recorded independently;
    // a saved 15s candle cannot truthfully be split into three 5s candles.
    static buckets=Object.freeze([
      Object.freeze({seconds:15,retention:259200,store:"bars",limit:20000}),
      Object.freeze({seconds:5,retention:3600,store:"bars5s",limit:1000})
    ]);
    constructor(){this.rows=new Map();this.dirty=new Set();this.previous=null;this.watermarks=new Map();this.invalidatedThrough=new Map();this.truncated=false;this.skipped=0;this.skipped_price=0;this.restore_overlaps=0;this.lastPrune=-Infinity;}
    key(row){return row.contract+"|"+row.at+(row.resolution_seconds===5?"|5":"");}
    invalidate(contract,from,through){
      // OHLC cannot be repaired without the constituent observations. Retain the
      // original bars as evidence, but exclude disputed buckets from consumers.
      this.invalidatedThrough.set(contract,Math.max(through,this.invalidatedThrough.get(contract)??-Infinity));
      for(const [key,r] of this.rows)if(r.contract===contract&&r.first_at<=through&&r.last_at>=from){
        r.invalidated_from=Math.min(from,r.invalidated_from??Infinity);
        r.invalidated_through=Math.max(through,r.invalidated_through??-Infinity);this.dirty.add(key);
      }
      this.previous=null;
    }
    disputed(contract,at){
      return History.buckets.some(bucket=>{
        const r=this.rows.get(this.key({contract,at:Math.floor(at/bucket.seconds)*bucket.seconds,resolution_seconds:bucket.seconds}));
        return finite(r?.invalidated_through)&&at>=(r.invalidated_from??r.first_at)&&at<=r.invalidated_through;
      });
    }
    prune(now,force=false){
      // The longer archive must not be scanned on every 100ms observation.
      if(!force&&now>=this.lastPrune&&now-this.lastPrune<60)return;
      this.lastPrune=now;
      for(const [key,r] of this.rows){
        const bucket=History.buckets.find(b=>b.seconds===(r.resolution_seconds??15));
        if(r.at+bucket.seconds<now-bucket.retention){this.rows.delete(key);this.dirty.delete(key);}
      }
      for(const [key,at] of this.watermarks)if(at<now-History.buckets[0].retention-History.buckets[0].seconds)this.watermarks.delete(key);
    }
    restore(rows,now){
      const limit=History.buckets.reduce((n,b)=>n+b.limit,0);
      if(rows.length>limit)this.truncated=true;
      for(let r of rows.slice(-limit)){
        const bucket=History.buckets.find(b=>b.seconds===(r?.resolution_seconds??15));
        const validOHLC=v=>v===null||v&&[v.open,v.high,v.low,v.close].every(finite)&&v.low<=Math.min(v.open,v.close)&&v.high>=Math.max(v.open,v.close)&&v.low<=v.high;
        if(!r||!bucket||typeof r.contract!=="string"||r.contract.length>150||!finite(r.at)||r.at%bucket.seconds!==0||r.at>now+SOURCE_CLOCK_TOLERANCE_SECONDS||r.at+bucket.seconds<now-bucket.retention||!Number.isSafeInteger(r.count)||r.count<1||![r.first_at,r.last_at].every(finite)||r.first_at<r.at||r.last_at<r.first_at||r.last_at>=r.at+bucket.seconds||r.last_at>now+SOURCE_CLOCK_TOLERANCE_SECONDS||!(r.baseline===null||finite(r.baseline))||!validOHLC(r.gap)||!validOHLC(r.deviation)){this.skipped++;continue;}
        // The optional price series was added after premium history. Preserve
        // legacy premium bars; never infer an instrument price from their gaps.
        const priceValid=r.price&&validOHLC(r.price)&&r.price.low>0&&Number.isSafeInteger(r.price_count)&&r.price_count>0&&r.price_count<=r.count&&
          [r.price_first_at,r.price_last_at].every(finite)&&r.price_first_at>=r.first_at&&r.price_last_at>=r.price_first_at&&r.price_last_at<=r.last_at;
        if(!priceValid){
          if(r.price!=null||(r.price_count!==undefined&&r.price_count!==0)||r.price_first_at!=null||r.price_last_at!=null)this.skipped_price++;
          r={...r,price:null,price_count:0,price_first_at:null,price_last_at:null};
        }
        const key=this.key(r),live=this.rows.get(key);
        if(r.invalidated_through!==undefined&&(!finite(r.invalidated_through)||r.invalidated_through<r.first_at||r.invalidated_through>now+SOURCE_CLOCK_TOLERANCE_SECONDS)||
          r.invalidated_from!==undefined&&(!finite(r.invalidated_from)||!finite(r.invalidated_through)||r.invalidated_from>r.invalidated_through||r.invalidated_from>r.last_at)){this.skipped++;continue;}
        const invalidated=Math.max(r.invalidated_through??-Infinity,live?.invalidated_through??-Infinity);
        if(finite(invalidated)){
          // A delayed read or overlapping restore must never undo a correction.
          const from=Math.min(finite(r.invalidated_through)?r.invalidated_from??r.first_at:Infinity,finite(live?.invalidated_through)?live.invalidated_from??live.first_at:Infinity);
          r={...r,invalidated_from:from,invalidated_through:invalidated};
          if(live){live.invalidated_from=from;live.invalidated_through=invalidated;this.dirty.add(key);}
          this.invalidatedThrough.set(r.contract,Math.max(invalidated,this.invalidatedThrough.get(r.contract)??-Infinity));
        }
        if(!live||live.last_at<=r.last_at)this.rows.set(key,structuredClone(r));
        else if(r.last_at<live.first_at){
          // Storage may finish opening after the feed starts. Merge only disjoint
          // observations; overlapping OHLC buckets cannot be deduplicated exactly.
          this.rows.set(key,{...live,first_at:r.first_at,count:r.count+live.count,
            gap:merge(r.gap?{...r.gap}:null,live.gap),deviation:merge(r.deviation?{...r.deviation}:null,live.deviation),
            price:merge(r.price?{...r.price}:null,live.price),price_count:r.price_count+(live.price_count||0),
            price_first_at:r.price_first_at??live.price_first_at??null,price_last_at:live.price_last_at??r.price_last_at??null,
            break_before:r.break_before,interrupted:true,...(finite(invalidated)?{invalidated_from:r.invalidated_from,invalidated_through:invalidated}:{})});
          this.dirty.add(key);
        }else{
          live.interrupted=true;this.restore_overlaps++;this.dirty.add(key);
        }
        const latest=this.rows.get(key).last_at;
        this.watermarks.set(r.contract,Math.max(latest,this.watermarks.get(r.contract)??-Infinity));
      }
      this.prune(now,true);
    }
    append(row,now){
      if(!finite(row.at)||!finite(row.gap)||row.at>now+SOURCE_CLOCK_TOLERANCE_SECONDS||row.at<now-History.buckets[0].retention||row.at<=(this.watermarks.get(row.contract)??-Infinity))return;
      const broken=!this.previous||row.contract!==this.previous.contract||row.at-this.previous.at>12||row.segment_id!==this.previous.segment_id||row.samples<=this.previous.samples;
      for(const bucket of History.buckets){
        if(row.at<now-bucket.retention)continue;
        const at=Math.floor(row.at/bucket.seconds)*bucket.seconds;
        const key=this.key({contract:row.contract,at,resolution_seconds:bucket.seconds});
        let bar=this.rows.get(key);
        if(!bar){bar={at,contract:row.contract,resolution_seconds:bucket.seconds,first_at:row.at,last_at:row.at,count:0,baseline:null,gap:null,deviation:null,price:null,price_count:0,price_first_at:null,price_last_at:null,break_before:broken,interrupted:false};this.rows.set(key,bar);}
        if(bar.count&&broken)bar.interrupted=true;
        bar.last_at=row.at;bar.count++;bar.baseline=row.baseline;bar.gap=ohlc(bar.gap,row.gap);
        if(finite(row.baseline))bar.deviation=ohlc(bar.deviation,row.gap-row.baseline);
        if(finite(row.mid)&&row.mid>0){bar.price=ohlc(bar.price,row.mid);bar.price_count=(bar.price_count||0)+1;bar.price_first_at??=row.at;bar.price_last_at=row.at;}
        this.dirty.add(key);
      }
      this.previous=row;this.watermarks.set(row.contract,row.at);this.prune(now);
    }
    candles(contract,now,span=3600,interval=60){
      if(![900,3600,14400,86400,259200].includes(span)||![5,15,60,300].includes(interval)||span/interval>2048)throw Error("Invalid chart range or interval");
      const bucket=History.buckets.find(b=>b.seconds===(interval===5?5:15));
      // Choose one resolution only, so observations are never double-counted.
      const start=now-span,selected=[...this.rows.values()].filter(r=>(r.resolution_seconds??15)===bucket.seconds&&r.contract===contract&&r.last_at>=start&&r.first_at<=now+SOURCE_CLOCK_TOLERANCE_SECONDS).sort((a,b)=>a.at-b.at);
      const bars=[],accepted=[];let previous=null,excluded=0;
      for(const r of selected){
        if(finite(r.invalidated_through)){excluded+=r.count;previous=null;continue;}
        accepted.push(r);const at=Math.floor(r.at/interval)*interval;let b=bars.at(-1);
        const broken=r.break_before||!previous||r.first_at-previous.last_at>12;
        if(!b||b.at!==at){b={at,first_at:r.first_at,last_at:r.last_at,count:0,gap:null,deviation:null,price:null,price_count:0,price_first_at:null,price_last_at:null,baseline:r.baseline,break_before:broken,interrupted:false};bars.push(b);}
        if(b.count&&broken)b.interrupted=true;
        b.interrupted||=r.interrupted;b.count+=r.count;b.last_at=r.last_at;b.baseline=r.baseline;b.gap=merge(b.gap,r.gap);b.deviation=merge(b.deviation,r.deviation);previous=r;
        if(r.price){b.price=merge(b.price,r.price);b.price_count+=r.price_count||0;b.price_first_at??=r.price_first_at;b.price_last_at=r.price_last_at;}
      }
      const prices=bars.filter(r=>r.price);
      return {schema_version:2,generated_at:now,contract,start,end:now,interval,bars,observations:accepted.reduce((n,r)=>n+r.count,0),first_at:accepted[0]?.first_at??null,last_at:accepted.at(-1)?.last_at??null,excluded_observations:excluded,
        price_observations:prices.reduce((n,r)=>n+r.price_count,0),price_first_at:prices[0]?.price_first_at??null,price_last_at:prices.at(-1)?.price_last_at??null,skipped_price_records:this.skipped_price,
        retention_seconds:bucket.retention,truncated:this.truncated,skipped_records:this.skipped,restore_overlaps:this.restore_overlaps,boundary_resolution_seconds:bucket.seconds};
    }
  }
  class Market{
    constructor(c,s=c.settings){this.config=c;this.settings=settings(s);this.archive=new History();this.reference=null;this.contract_key=`vest|${c.symbol}|unmapped`;this.used_index=null;this.book=null;this.last_book_at=null;this.last_book_mid=null;this.ticker=null;this.tickers=[];this.last_ticker_at=null;this.connection_gaps=0;this.continuous_since=null;this.configure(s);}
    configure(s){this.settings=settings(s);this.model=new Baseline(s,this.config.tick_size);this.last_premium_at=null;this.last_premium=null;this.last_metrics=null;this.segment=uuid();this.premium_active=false;this.continuity=null;}
    setReference(value){if(value===this.reference)return;this.reference=value;this.contract_key=`vest|${this.config.symbol}|${value||"unmapped"}`;this.last_reading=null;this.used_index=null;this.continuous_since=null;this.configure(this.settings);}
    restoreLastReading(now,keys){
      // Display-only recovery from validated, exact-market archive rows. The
      // latest price and premium must describe the very same observation.
      // Never seed the live model, alert persistence or a new history sample.
      const invalidated=this.archive.invalidatedThrough.get(this.contract_key);
      if(this.last_reading&&this.archive.disputed(this.contract_key,this.last_reading.at))this.last_reading=null;
      if(finite(invalidated)&&this.model.first_at!==null&&this.model.first_at<=invalidated){
        // A later raw comparison may be sound, but its learned baseline can
        // still depend on the disputed observation replayed before storage opened.
        if(this.last_reading)this.last_reading={...this.last_reading,baseline:null,deviation:null,threshold:null};
        this.used_index=null;this.configure(this.settings);
      }
      let last=null;
      for(const [key,r] of this.archive.rows){
        if(keys&&!keys.has(key)||r.contract!==this.contract_key||finite(r.invalidated_through)||!r.gap||!r.price||r.price_last_at!==r.last_at||r.last_at>now+SOURCE_CLOCK_TOLERANCE_SECONDS||r.last_at<now-History.buckets[0].retention)continue;
        if(!last||r.last_at>last.last_at)last=r;
      }
      if(!last||this.last_reading&&this.last_reading.at>=last.last_at)return;
      const mid=last.price.close,points=last.gap.close,index=mid-points,bps=points/index*10000,deviation=finite(last.baseline)?points-last.baseline:null;
      if(!finite(index)||index<=0||!finite(bps)||deviation!==null&&!finite(deviation))return;
      this.last_reading={at:last.last_at,mid,index,points,bps,baseline:last.baseline,
        deviation,threshold:null,restored:true};
    }
    interrupt(){this.model.invalidate();this.segment=uuid();this.premium_active=false;this.continuity=null;}
    checkContinuity(wall,mono){
      const c=this.continuity;
      if(c&&(wall>c.wall_until||mono>c.mono_until||mono<c.mono_start))this.interrupt();
    }
    correctIndex(){
      const used=this.used_index,through=Math.max(this.last_premium_at??used.last_quote_at,this.archive.watermarks.get(this.contract_key)??-Infinity);
      this.archive.invalidate(this.contract_key,used.first_quote_at,through);
      this.last_reading=used.previous_reading;this.used_index=null;this.configure(this.settings);
    }
    disconnect(){this.book=null;this.ticker=null;this.tickers=[];this.book_issue="";this.ticker_issue="";this.interrupt();this.connection_gaps++;this.continuous_since=null;}
    consume(e,wall,mono){
      // Check the old pair before a new packet can hide its expired freshness.
      this.checkContinuity(wall,mono);
      if(this.continuous_since===null)this.continuous_since=wall;
      if(e.kind==="depth"){
        this.book_issue=e.valid&&e.at>wall+SOURCE_CLOCK_TOLERANCE_SECONDS?"Vest book timestamp is more than 1s ahead of this computer. Sync the system clock.":"";
        if(!e.valid||!sourceFresh(e.at,wall)||this.last_book_at!==null&&(e.at<this.last_book_at||e.at===this.last_book_at&&e.mid!==this.last_book_mid)){this.book=null;this.interrupt();return;}
        this.last_book_at=e.at;this.last_book_mid=e.mid;
        this.book={at:e.at,rx:mono,bid:e.bid,ask:e.ask,mid:e.mid};
      }else if(e.kind==="ticker"){
        this.ticker_issue=e.valid&&e.at>wall+SOURCE_CLOCK_TOLERANCE_SECONDS?"Vest index timestamp is more than 1s ahead of this computer. Sync the system clock.":"";
        const valid=e.valid&&sourceFresh(e.at,wall)&&(this.last_ticker_at===null||e.at>=this.last_ticker_at);
        const r={...e,rx:mono,valid};this.ticker=valid?r:null;
        if(!valid){this.tickers=[];this.interrupt();}
        else{
          if(this.used_index?.at===e.at&&this.used_index.index!==e.index)this.correctIndex();
          this.last_ticker_at=e.at;this.tickers.push(r);if(this.tickers.length>256)this.tickers.shift();
          if(e.status!=="TRADING")this.interrupt();
        }
      }
      if(this.continuity&&!this.inputs(wall,mono,true).match)this.interrupt();
    }
    inputs(now,mono,connected){
      const fresh=x=>!!(connected&&x&&sourceFresh(x.at,now)&&mono-x.rx>=0&&mono-x.rx<=5);
      const book_ok=fresh(this.book),ticker_ok=fresh(this.ticker),trading=ticker_ok&&this.ticker.status==="TRADING";
      const quote=book_ok?{at:this.book.at,bid:this.book.bid,ask:this.book.ask,mid:this.book.mid}:null;
      const ref=ticker_ok?{at:this.ticker.at,index:this.ticker.index,mark:this.ticker.mark,market_status:this.ticker.status}:null;
      const t=quote&&trading?this.tickers.findLast(t=>t.at<=quote.at):null;
      const match=t?.valid&&t.status==="TRADING"&&t.index>0&&quote.at-t.at<=2&&fresh(t)?t:null;
      return {book_ok,ticker_ok,trading,quote,ref,match};
    }
    snapshot(now,mono,connected){
      this.checkContinuity(now,mono);
      const {book_ok,ticker_ok,trading,quote,ref,match:t}=this.inputs(now,mono,connected);
      let premium=null,row=null;
      const invalidated=this.archive.invalidatedThrough.get(this.contract_key)??null;
      if(t&&(invalidated===null||quote.at>invalidated)){
          const p={at:quote.at,index:t.index,mid:quote.mid,points:quote.mid-t.index,bps:(quote.mid-t.index)/t.index*10000,skew_seconds:quote.at-t.at};
          if(![p.mid,p.index,p.points,p.bps].every(finite))throw Error("Non-finite premium calculation");
          if(this.last_premium_at===null||quote.at>this.last_premium_at){
            if(!this.premium_active)this.segment=uuid();
            if(this.used_index?.at!==t.at)this.used_index={at:t.at,index:t.index,first_quote_at:quote.at,previous_reading:this.last_reading??null};
            this.used_index.last_quote_at=quote.at;
            const metrics=this.model.observe(quote.at,p.points);this.last_premium_at=quote.at;this.last_metrics=metrics;this.last_premium=p;
            row={at:quote.at,mid:quote.mid,gap:p.points,baseline:metrics.baseline,samples:metrics.samples,contract:this.contract_key,segment_id:this.segment};this.archive.append(row,now);
          }
          if(this.last_premium_at===quote.at){
            premium={...this.last_premium,...this.last_metrics};
            // The display cache is separate from current analytics. Its timestamp
            // does not advance on repeated snapshots, disconnects or resets.
            if(!this.last_reading||premium.at>=this.last_reading.at)this.last_reading=Object.fromEntries(["at","index","mid","points","bps","skew_seconds","baseline","deviation","threshold"].map(k=>[k,premium[k]]));
            this.continuity={wall_until:Math.min(quote.at,t.at,this.ticker.at)+5,mono_until:Math.min(this.book.rx,t.rx,this.ticker.rx)+5,mono_start:mono};
          }
      }else{
        if(this.premium_active)this.interrupt();else this.model.invalidate();
      }
      this.premium_active=premium!==null;
      const [status,reason]=!connected?["PAUSED","Vest socket disconnected"]:!book_ok?["PAUSED",this.book_issue||"Vest book stale or unavailable"]:ticker_ok&&!trading?["PAUSED","Vest market is not trading"]:!ticker_ok?["PARTIAL",this.ticker_issue||"Book live; ticker/index stale"]:!premium?["PARTIAL","Waiting for aligned Vest index"]:["LIVE","OK"];
      return [{generated_at:now,status,reason,contract_key:this.contract_key,segment_id:this.segment,reference_contract:this.reference,quote,reference:ref,premium,last_reading:this.last_reading??null,reading_invalidated_through:invalidated,mark_minus_mid:ref&&quote?ref.mark-quote.mid:null,
        coverage:{continuous_since:this.continuous_since,connection_gaps:this.connection_gaps},
        book_age_seconds:this.book?now-this.book.at:null,ticker_age_seconds:this.ticker?now-this.ticker.at:null},row];
    }
  }
  return {SOURCE_CLOCK_TOLERANCE_SECONDS,settings,storedSettings,restoreSettings,number,channels,reference,metadata,parse,Baseline,History,Market};
})();
if(typeof module!=="undefined")module.exports=globalThis.VestLensCore;
