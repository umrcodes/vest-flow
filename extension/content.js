(() => {
  "use strict";
  // A queued SPA attachment can arrive after navigation away from the market.
  try{if(!/^\/trade\/[A-Z0-9][A-Z0-9-]{0,79}\/?$/.test(decodeURIComponent(location.pathname)))return;}catch{return;}
  const existing = document.getElementById("vest-futures-lens-root");
  // Re-injection also replaces panels left by an invalidated extension context.
  if (existing) {existing.dispatchEvent(new Event("lens-dispose"));existing.remove();}
  const host = document.createElement("div");
  host.id = "vest-futures-lens-root";
  host.style.cssText = "position:fixed;left:24px;top:48px;z-index:2147483000;max-width:calc(100vw - 24px)";
  (document.body || document.documentElement).append(host);
  const root = host.attachShadow({mode: "open"});
  const brand={name:"Vest Flow",website:"https://trader-umr.com",terms:"https://trader-umr.com/terms",twitter:"https://twitter.com/trader_umr",affiliate:"https://go.trader-umr.com/vest",code:"UMR"};
  const brandImage=`<img class="brand-image" src="${chrome.runtime.getURL("icon-32.png")}" alt="" width="20" height="20" draggable="false">`;
  const websiteIcon='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z"/></svg>';
  const settingsIcon='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/></svg>';
  const alertsIcon='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>';
  const alertsButton=id=>`<button id="${id}" class="alerts-button" type="button" aria-label="Recent alerts: 0" title="Recent alerts: 0" aria-haspopup="dialog" aria-controls="lens-popover">${alertsIcon}<span id="${id}-count" class="alert-count hidden" aria-hidden="true"></span></button>`;
  const compactIcon='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="7" width="18" height="10" rx="4"/></svg>';
  const chartIcon='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="m7 15 3-4 3 2 4-6"/></svg>';
  const collapseIcon='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h14"/></svg>';
  const brandFooter=()=>`<footer class="brand-footer" aria-label="UMR links"><div class="brand-links">
    <a class="brand-info" data-affiliate-copy href="${brand.affiliate}" target="_blank" rel="sponsored noopener noreferrer" aria-label="Copy referral code UMR and open Vest using the affiliate link in a new tab" title="Copy UMR and open Vest. UMR may earn a commission."><span class="vest-logo" aria-hidden="true"></span>Affiliate · <b>UMR</b> ↗</a>
    <span class="brand-social"><a class="brand-icon" href="${brand.website}" target="_blank" rel="noopener noreferrer" aria-label="Visit trader-umr.com" title="trader-umr.com · opens in a new tab">${websiteIcon}</a>
    <a class="brand-icon" href="${brand.twitter}" target="_blank" rel="noopener noreferrer" aria-label="Visit @trader_umr on X (Twitter)" title="@trader_umr on X (Twitter) · opens in a new tab">X</a><a class="brand-terms" href="${brand.terms}" target="_blank" rel="noopener noreferrer" title="trader-umr.com terms · opens in a new tab">Terms</a></span>
  </div><p class="brand-copy-feedback" role="status" aria-live="polite"></p></footer>`;
  root.innerHTML = `<style>
    /* Night Shift dark and Sage FX light surfaces from trader-umr.com global.css.
       Light chart/text colours are deepened where needed for small-label contrast. */
    :host{all:initial;font:14px/1.5 system-ui;color-scheme:dark;
      --lens-ink:#cccac2;--lens-secondary-text:rgba(204,202,194,.82);
      --lens-surface:#242936;--lens-surface-soft:#1f2430;--lens-raised:#282e3b;--lens-sunk:#181c26;
      --lens-accent:#ffcc66;--lens-accent-strong:#ffa659;--lens-cyan:#5ccfe6;--lens-purple:#dfbfff;--lens-green:#d5ff80;--lens-red:#f28779;
      --lens-line:#525c71;--lens-control-border:#707a8c;--lens-grid:rgba(82,92,113,.55);--lens-border:rgba(112,122,140,.3);
      --lens-header:rgba(31,36,48,.88);--lens-tint:rgba(255,204,102,.1);--lens-range-fill:rgba(255,204,102,.32);
      --lens-panel:linear-gradient(180deg,rgba(40,46,59,.94),rgba(36,41,54,.92));--lens-shadow:0 24px 60px rgba(0,0,0,.34);color:var(--lens-ink)}
    :host([data-theme=light]){color-scheme:light;
      --lens-ink:#393433;--lens-secondary-text:#5c625c;--lens-surface:#fff8f1;--lens-surface-soft:#fff8f1;--lens-raised:#fffcf6;--lens-sunk:#f4efe5;
      --lens-accent:#926012;--lens-accent-strong:#2d6851;--lens-cyan:#236a68;--lens-purple:#a44834;--lens-green:#267852;--lens-red:#b93f35;
      --lens-line:#b8b6a9;--lens-control-border:#8e9183;--lens-grid:rgba(70,66,64,.18);--lens-border:rgba(57,52,51,.18);
      --lens-header:#f1f0e6;--lens-tint:rgba(146,96,18,.08);--lens-range-fill:rgba(146,96,18,.2);
      --lens-panel:linear-gradient(180deg,#fffcf6,#fff8f1);--lens-shadow:0 24px 60px rgba(39,34,35,.14)}
    *{box-sizing:border-box}.hidden{display:none!important}
    .panel{width:300px;max-width:calc(100vw - 24px);background:var(--lens-panel),var(--lens-surface-soft);border:1px solid var(--lens-line);border-radius:12px;box-shadow:var(--lens-shadow);overflow:hidden}
    header{display:flex;align-items:center;gap:6px;padding:8px 10px;background:var(--lens-header);border-bottom:1px solid var(--lens-border);cursor:grab;touch-action:none;user-select:none}
    header.dragging{cursor:grabbing}header strong{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--lens-ink);font-size:14px}
    .move-handle{cursor:grab;border-radius:3px}.brand-image{display:inline-block;width:20px;height:20px;margin-right:6px;border-radius:4px;vertical-align:-4px;pointer-events:none;object-fit:contain}.pill .brand-image{width:16px;height:16px;vertical-align:-3px}
    button,input,select{font:inherit;color:var(--lens-ink);background:var(--lens-raised);border:1px solid var(--lens-control-border);border-radius:5px;padding:4px 8px}
    button{cursor:pointer}button:hover{color:var(--lens-accent-strong);background:var(--lens-surface-soft);border-color:var(--lens-accent)}
    button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible,.move-handle:focus-visible{outline:2px solid var(--lens-accent);outline-offset:2px}
    header button{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;min-width:28px;min-height:30px;padding:4px;border:0;background:transparent;color:var(--lens-secondary-text)}header button:hover{color:var(--lens-accent-strong);background:var(--lens-sunk)}header button svg{width:16px;height:16px;flex:0 0 16px;margin:0;background:none;border-radius:0;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}button:disabled{cursor:default;opacity:.6}
    .body{padding:9px 14px;max-height:calc(100vh - 114px);overflow:auto}.status{font-weight:700;color:var(--lens-accent)}.live{color:var(--lens-green)}
    .muted{color:var(--lens-secondary-text);font-size:12px}.alert{color:var(--lens-accent);background:var(--lens-tint);border:1px solid var(--lens-accent);border-radius:6px;padding:8px;margin:8px 0}
    .positive{color:var(--lens-cyan)}.negative{color:var(--lens-purple)}
    summary{cursor:pointer;color:var(--lens-accent-strong);padding:4px 0;font-size:13px}summary:hover{color:var(--lens-accent)}details{border-top:1px solid var(--lens-border);margin-top:6px}
    label{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:7px 0;font-size:12px}input[type=number]{width:86px}input[type=checkbox]{accent-color:var(--lens-accent-strong);width:16px;height:16px}
    svg{display:block;width:100%;background:var(--lens-sunk);border-radius:6px;margin-top:8px}svg text{font:11px system-ui;fill:var(--lens-ink)}
    .events{max-height:120px;overflow:auto}.events p{border-bottom:1px solid var(--lens-border);padding:5px 0;margin:0;font-size:12px}
    .saved{color:var(--lens-green)}#saved[data-state=error],.preference-feedback{color:var(--lens-red)}.settings-feedback:empty,#test-alert-result:empty,.preference-feedback:empty{display:none}
    .sr-only{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}
    #settings-toggle[aria-expanded=true]{color:var(--lens-accent-strong)}
    .settings-top{display:flex;align-items:center;justify-content:space-between;margin:2px 0 12px}.settings-top h2{font-size:16px;margin:0}.settings-top button{font-size:12px;min-height:30px}
    .appearance{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px;margin-bottom:12px}.theme-options{display:flex;gap:4px}.theme-options button{min-height:32px;font-size:12px;padding:4px 12px}.theme-options button[aria-pressed=true]{border-color:var(--lens-accent-strong);box-shadow:inset 0 0 0 1px var(--lens-accent-strong);color:var(--lens-accent-strong)}
    .settings-section>summary{font-size:14px;padding:10px 0;display:list-item}.section-hint{float:right;color:var(--lens-secondary-text);font-size:12px;font-weight:400}
    .chart-tools{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 12px}.chart-tools label{display:block;margin:0;color:var(--lens-secondary-text)}.chart-tools select{display:block;font-size:12px;padding:6px;width:100%;margin-top:4px;min-width:0}
    .model-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 12px}.model-fields>div{display:grid;grid-template-rows:subgrid;grid-row:span 3;min-width:0}.model-fields label{display:block;margin:0;font-size:13px;line-height:1.5}.model-fields input,.model-fields select{display:block;width:100%;min-width:0;height:2.75em;min-height:38px;margin:0;padding:7px 8px;font-size:14px;line-height:1.4;align-self:start}.field-extra{display:grid;align-content:start;gap:7px}.manual-minimum label{font-size:12px;margin-bottom:5px}.field-help{font-size:12px;line-height:1.4;color:var(--lens-secondary-text);margin:6px 0 10px}.advanced{margin:12px 0;border:0}.advanced summary{font-size:14px;padding:6px 0}.advanced .model-fields{margin-top:8px}
    .field-heading{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:30px}.field-heading label{min-width:0;overflow-wrap:anywhere}.info-pill{flex:0 0 28px;width:28px;min-height:28px;border-radius:999px;padding:1px;font-size:13px;font-weight:700;color:var(--lens-secondary-text)}.info-pill[aria-expanded=true]{color:var(--lens-accent-strong);border-color:var(--lens-accent-strong);background:var(--lens-sunk)}.setting-help{font-size:13px;line-height:1.5;background:var(--lens-sunk);border:1px solid var(--lens-border);border-radius:6px;padding:10px 12px;margin:10px 0}.setting-help p{margin:0}.setting-help p+p{margin-top:8px}.setting-help b{color:var(--lens-accent-strong)}
    .distance-estimate{display:block;font-size:12px;line-height:1.5;color:var(--lens-secondary-text);font-variant-numeric:tabular-nums}#distance-notice{color:var(--lens-accent-strong)}
    .settings-preview{font-size:12px;line-height:1.45;background:var(--lens-sunk);border-left:3px solid var(--lens-accent);border-radius:3px;padding:8px 10px;margin:10px 0}.apply-button{width:100%;min-height:34px;font-size:13px}
    .notification-options{border-top:1px solid var(--lens-border);margin-top:14px;padding:5px 0}.notification-options label{min-height:25px;margin:4px 0;font-size:13px}.notification-footer{display:flex;align-items:center;gap:10px;margin:5px 0}.notification-footer button{font-size:12px;min-height:30px}.notification-footer small{font-size:11px;color:var(--lens-secondary-text)}
    .settings-about{font-size:12px;color:var(--lens-secondary-text);border-top:1px solid var(--lens-border);padding-top:9px;margin:12px 0 3px}
    #settings-panel{container-type:inline-size;font-size:13px;line-height:1.5}#settings-panel .field-help,#settings-panel .settings-preview,#settings-panel .vest-note,#settings-panel .vest-stats,#settings-panel .draft-state{font-size:13px;line-height:1.5}#settings-panel .settings-section>summary{font-size:15px}#settings-panel .advanced>summary{font-size:14px}#settings-panel .settings-top button,#settings-panel .theme-options button,#settings-panel .notification-footer button,#settings-panel .monitor-actions button,#settings-panel .affiliate-actions button,#settings-panel .affiliate-actions a{font-size:13px;min-height:36px}#settings-panel .apply-actions button{font-size:13px;min-height:36px}#settings-panel .notification-options label{min-height:32px}#settings-panel .notification-footer{flex-wrap:wrap;gap:8px}#settings-panel .notification-footer small{font-size:12px;line-height:1.5;flex:1;min-width:130px}#settings-panel .preference-feedback,#settings-panel #saved,#settings-panel #test-alert-result{font-size:13px;line-height:1.5;overflow-wrap:anywhere}
    :host([data-theme=light]) #settings-panel{--lens-control-border:#808575}
    @container (max-width:320px){.model-fields{grid-template-columns:minmax(0,1fr)}}
    .vest-logo {
      width: 18px;
      height: 12px;
      flex: 0 0 18px;
      background-color: currentColor;
      mask: url("${chrome.runtime.getURL('vest-mark.svg')}") center / contain no-repeat;
    }
    .brand-footer{border-top:1px solid var(--lens-border);margin-top:9px;padding-top:7px;color:var(--lens-secondary-text);font-size:11px}.brand-links{display:flex;align-items:center;gap:4px 6px;flex-wrap:wrap}.brand-social{display:inline-flex;align-items:center;margin-left:auto;gap:2px}.brand-footer a,.brand-footer button{display:inline-flex;align-items:center;justify-content:center;gap:4px;min-height:26px;border-radius:5px;color:var(--lens-secondary-text);font-size:11px;text-decoration:none}.brand-footer a:hover,.brand-footer button:hover{color:var(--lens-accent-strong)}.brand-footer a:focus-visible{outline:2px solid var(--lens-accent);outline-offset:2px}.brand-footer svg{width:14px;height:14px;flex:0 0 14px;margin:0;background:none;border-radius:0;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.brand-info{padding:2px 6px;background:transparent;border-color:var(--lens-border)}.pill .brand-footer{margin:2px 12px 0;padding:5px 0 7px}.brand-icon{width:26px;flex:0 0 26px}.brand-icon:hover{background:var(--lens-sunk)}
    .pill{width:278px;max-width:calc(100vw - 24px);border:1px solid var(--lens-line);border-radius:14px;background:var(--lens-panel),var(--lens-surface);box-shadow:var(--lens-shadow);overflow:hidden}
    .pill header{padding:5px 10px;border:0;background:transparent;gap:6px}.pill header strong{font-size:13px;color:var(--lens-ink)}.pill header button{min-width:28px;min-height:28px;padding:1px 5px;font-size:14px}
    .collapsed{width:224px;max-width:calc(100vw - 24px);border:1px solid var(--lens-line);border-radius:12px;background:var(--lens-panel),var(--lens-surface);box-shadow:var(--lens-shadow);overflow:hidden}
    .collapsed header{padding:5px 8px;gap:4px;border:0;background:transparent}.collapsed header strong{font-size:13px}.collapsed .brand-image{width:16px;height:16px;vertical-align:-3px}.collapsed header button{min-height:28px}.collapsed header .feed-dot{min-width:24px;width:24px;flex-basis:24px}.collapsed[data-alert=true]{border-color:var(--lens-accent)}.collapsed .preference-feedback{margin:0;padding:0 8px 5px;font-size:11px}.collapsed .preference-feedback:empty{display:none}
    .metric-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:8px 0}.metric-pair>div{min-width:0}.metric-pair .text-action{display:block;font-size:11px;line-height:1.4;min-height:28px}.metric-pair b{display:block;font-size:26px;line-height:1.3;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.03em;white-space:nowrap;overflow-x:auto;scrollbar-width:thin}.metric-pair .metric-caption{display:block;font-size:10px;color:var(--lens-secondary-text)}.pill-values{padding:0 12px;gap:8px;margin:4px 0 8px}.pill-values b{font-size:22px}.pill-values .text-action{font-size:10px}
    .pill-meter{height:5px;margin:9px 12px 7px;position:relative;background:var(--lens-line);border-radius:4px}.pill-meter:before{content:'';position:absolute;inset:0 10%;background:var(--lens-range-fill)}.pill-meter:after{content:'';position:absolute;left:50%;top:-3px;height:11px;width:1px;background:var(--lens-secondary-text)}.pill-marker{position:absolute;width:4px;height:11px;top:-3px;border-radius:2px;background:var(--lens-ink);transform:translateX(-50%);box-shadow:0 0 0 1px var(--lens-surface)}
    .metric-band{margin-top:7px;padding:6px 8px;border:1px solid var(--lens-border);border-radius:7px;background:var(--lens-sunk)}.metric-band .pill-meter{margin:4px 0 7px}.band-labels{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 5px;color:var(--lens-secondary-text);font-size:9px;line-height:1.3;font-variant-numeric:tabular-nums}.band-labels>span{min-width:0;overflow-wrap:anywhere}.band-labels>span:nth-child(2){text-align:right}.premium-band .pill-meter:before{display:none}.premium-fill{position:absolute;top:0;height:100%;border-radius:4px;opacity:.45}.metric-band .pill-marker{z-index:1}
.pill[data-alert=true]{border-color:var(--lens-accent)}.pill .preference-feedback{padding:0 12px 8px;margin:0;font-size:11px}
    .text-action{font:inherit;color:inherit;border:0;background:transparent;padding:0;text-align:left;text-decoration:underline;text-decoration-style:dotted;text-underline-offset:3px;min-height:24px}.text-action:hover{background:transparent}.pill-caption{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:2px 12px 0;font-size:10px;color:var(--lens-secondary-text)}.pill-caption button{font-size:10px}.draft-note{display:block;font-size:11px;color:var(--lens-accent);margin:5px 0}.pill .draft-note{margin:0 12px 6px}header button[data-dirty=true]{box-shadow:inset 0 -3px var(--lens-accent)}.apply-actions{display:flex;gap:8px}.apply-actions .apply-button{flex:1}.apply-actions button{font-size:12px}.draft-state{font-size:12px;color:var(--lens-accent);margin:6px 0}.monitor-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.monitor-actions a{font-size:12px;color:var(--lens-cyan)}.monitor-actions button{font-size:12px;min-height:30px}#chart-settings-feedback{font-size:12px;margin:4px 0 10px}#chart-settings-feedback[data-state=error]{color:var(--lens-red)}#chart-settings-feedback:empty{display:none}
    .affiliate-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.affiliate-actions button{font-size:12px;min-height:32px}.affiliate-actions a{display:inline-flex;align-items:center;min-height:32px;color:var(--lens-cyan);font-size:12px}.affiliate-actions a:focus-visible{outline:2px solid var(--lens-accent);outline-offset:3px}.affiliate-actions p{flex-basis:100%;margin:0}.affiliate-actions p:empty{display:none}
    .brand-footer .brand-info{border:1px solid var(--lens-border);white-space:nowrap;padding:2px 5px}.brand-terms{padding:0 3px}.brand-copy-feedback{margin:3px 0 0;font-size:11px;line-height:1.4;color:var(--lens-accent-strong)}.brand-copy-feedback:empty{display:none}
    .pill header{display:grid;grid-template-columns:minmax(0,1fr) repeat(3,28px);gap:2px 6px}.pill header strong{grid-column:1;grid-row:1;font-size:13px;line-height:1.3}.pill header button{grid-row:1}#pill-alerts{grid-column:2}#pill-settings{grid-column:3}#pill-open{grid-column:4}

    .lens-popover{position:fixed;z-index:2;width:320px;overflow:auto;background:var(--lens-surface);color:var(--lens-ink);border:1px solid var(--lens-control-border);border-radius:10px;padding:12px;box-shadow:var(--lens-shadow);font-size:13px;line-height:1.5}
    .popover-head{display:flex;align-items:start;gap:10px;margin-bottom:8px}.popover-head h2{flex:1;margin:0;font-size:15px;color:var(--lens-accent-strong)}.popover-head button{min-width:30px;min-height:30px;padding:0;font-size:19px}
    .popover-pane p{margin:6px 0 9px}.popover-pane fieldset{margin:0 0 10px;padding:0;border:0}.popover-pane legend{margin-bottom:5px;color:var(--lens-secondary-text)}.popover-choices{display:flex;gap:6px;flex-wrap:wrap}.popover-choices button{font-size:12px;min-height:30px}.popover-choices button[aria-pressed=true]{border-color:var(--lens-accent-strong);color:var(--lens-accent-strong);background:var(--lens-sunk)}.help-example{padding:8px;border-radius:6px;background:var(--lens-sunk)}
    .pill-values .text-action{font-size:10px;color:var(--lens-secondary-text);line-height:1.4}.pill-values .text-action span{display:inline}.settings-section .appearance{margin-top:7px}#settings>.settings-section{margin-top:0}#settings>.settings-section>summary{font-weight:600}.lens-popover .events{max-height:240px}.lens-popover:focus-visible{outline:2px solid var(--lens-accent)}
    .feed-row{display:flex;align-items:center;gap:2px;height:28px;min-width:0}.feed-symbol{font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.feed-dot{display:inline-flex;align-items:center;justify-content:center;flex:0 0 28px;width:28px;height:28px;padding:0;border:0;background:transparent;border-radius:50%}.feed-dot:before{content:"";width:7px;height:7px;border-radius:50%;background:var(--lens-accent)}.feed-dot[data-state=live]:before{background:var(--lens-green)}.feed-dot[data-state=paused]:before{background:var(--lens-secondary-text)}.feed-dot:hover{background:var(--lens-sunk)}.reading-age{margin-left:auto;flex-shrink:0;font-size:10px;line-height:1.4;color:var(--lens-secondary-text);font-variant-numeric:tabular-nums;white-space:nowrap}.pill .feed-row{margin:0 12px}#recent-alerts[data-alert=true],#pill-alerts[data-alert=true]{color:var(--lens-accent);font-weight:600}
    .metric-pair{row-gap:0}.metric-pair>div{display:grid;grid-template-rows:subgrid;grid-row:span 5}.metric-pair .metric-context{font-size:11px;line-height:1.5;color:var(--lens-secondary-text);margin-top:6px;min-height:33px}.metric-reference{display:block;color:var(--lens-ink);font-size:12px;font-weight:500;font-variant-numeric:tabular-nums;white-space:nowrap;overflow-x:auto;scrollbar-width:thin}.metric-pair .text-action{font-size:12px}.pill-values .text-action{font-size:11px}.metric-pair .metric-caption{font-size:11px}.alerts-button{position:relative}.alert-count{position:absolute;right:0;top:0;min-width:12px;padding:0 2px;border-radius:8px;background:var(--lens-raised);color:var(--lens-secondary-text);font-size:9px;line-height:12px}.alerts-button[data-alert=true] .alert-count{color:var(--lens-accent)}
  </style>
  <div id="vest-announcement" class="sr-only" role="status" aria-live="polite" aria-atomic="true"></div>
  <section class="collapsed hidden" id="collapsed" aria-label="Vest Flow by UMR collapsed view">
    <header id="collapsed-header" title="Drag to reposition Vest Flow by UMR"><strong class="move-handle" id="collapsed-drag-handle" tabindex="0" role="button" aria-label="Move collapsed Vest Flow by UMR" title="Drag to move · Arrow keys move 10 px · Shift moves 1 px">${brandImage}${brand.name}</strong><button id="collapsed-feed-dot" class="feed-dot" type="button" data-state="updating" aria-label="Connecting · Open connection details" aria-haspopup="dialog" aria-controls="lens-popover"></button><button id="collapsed-compact" type="button" aria-label="Open compact view" title="Open compact view">${compactIcon}</button><button id="collapsed-chart" type="button" aria-label="Open chart view" title="Open chart view">${chartIcon}</button></header>
    <p id="collapsed-preference-feedback" class="preference-feedback" role="status"></p>
  </section>
  <section class="pill hidden" id="pill" aria-label="Vest Flow by UMR compact view">
    <header id="pill-header" title="Drag to reposition Vest Flow by UMR"><strong class="move-handle" id="pill-drag-handle" tabindex="0" role="button" aria-label="Move compact Vest Flow by UMR" title="Vest Flow by UMR · Drag to move · Arrow keys move 10 px · Shift moves 1 px">${brandImage}Vest Flow</strong>${alertsButton("pill-alerts")}<button id="pill-settings" aria-label="Settings" title="Settings">${settingsIcon}</button><button id="pill-open" aria-label="Open chart view" title="Open chart">${chartIcon}</button><button id="pill-collapse" type="button" aria-label="Collapse panel" title="Collapse to header">${collapseIcon}</button></header>
    <div class="feed-row"><span id="pill-symbol" class="feed-symbol">Vest</span><button id="pill-feed-dot" class="feed-dot" type="button" data-state="updating" aria-label="Connecting · Open connection details" aria-haspopup="dialog" aria-controls="lens-popover"></button><span id="pill-reading-age" class="reading-age">—</span></div>
    <div class="metric-pair pill-values"><div title="Current premium minus its recent weighted average"><button id="pill-help" class="text-action" type="button" aria-haspopup="dialog" aria-controls="lens-popover">Deviation ?</button><b id="pill-deviation">—</b><span id="pill-deviation-label" class="metric-caption">points</span><div class="metric-context" title="Alerts require fresh data and the chosen hold time. During delays, this is the last recorded distance.">Alert distance<span id="pill-threshold" class="metric-reference">—</span></div><div id="pill-deviation-band"></div></div><div title="How far Vest is trading above or below its published index"><button id="pill-prices-help" class="text-action" type="button" aria-haspopup="dialog" aria-controls="lens-popover">Premium ?</button><b id="pill-premium">—</b><span id="pill-premium-label" class="metric-caption">points</span><div class="metric-context" title="Recent weighted average of the premium, with large jumps softened.">Average premium<span id="pill-normal" class="metric-reference">—</span></div><div id="pill-premium-band"></div></div></div>
    <button id="pill-draft" class="text-action draft-note hidden">Unapplied alert changes · Review</button>
    <p id="pill-preference-feedback" class="preference-feedback" role="status"></p>
    ${brandFooter()}
  </section>
  <section class="panel" aria-label="Vest Flow by UMR">
    <header id="panel-header" title="Drag to reposition Vest Flow by UMR"><strong class="move-handle" id="drag-handle" tabindex="0" role="button" aria-label="Move Vest Flow by UMR" title="Drag to move · Arrow keys move 10 px · Shift moves 1 px">${brandImage}${brand.name}</strong>${alertsButton("recent-alerts")}<button id="settings-toggle" aria-label="Settings" title="Settings" aria-expanded="false" aria-controls="settings-panel">${settingsIcon}</button><button id="minimize" aria-label="Switch to compact view" title="Compact view">${compactIcon}</button><button id="panel-collapse" type="button" aria-label="Collapse panel" title="Collapse to header">${collapseIcon}</button></header>
    <div class="body">
      <div id="settings-panel" class="hidden" role="group" aria-label="Vest Flow by UMR settings">
        <div class="settings-top"><h2>Settings</h2><button id="settings-back" title="Return to the monitor; alert changes need Apply">Back</button></div>
        <div class="appearance"><span>Appearance</span><div class="theme-options" role="group" aria-label="Color theme"><button id="theme-dark" type="button" aria-pressed="true">Dark</button><button id="theme-light" type="button" aria-pressed="false">Light</button></div></div>
        <p id="ui-preference-feedback" class="preference-feedback muted" role="status" aria-live="polite"></p>
        <p class="field-help">Theme, sound and notifications save automatically. Apply saves alert rules.</p>
        <details id="monitor-options" class="settings-section"><summary>Monitor status</summary><p id="monitor-reason" class="field-help">Waiting for the monitor…</p><div class="monitor-actions"><button id="monitor-toggle" type="button" disabled>Pause monitor</button><a id="supported-market" class="hidden" target="_blank" rel="noopener noreferrer">Open supported market</a></div><p id="monitor-feedback" class="preference-feedback" role="status"></p><div id="vest-diagnostics"></div></details>
        <details id="chart-options" class="settings-section"><summary>Chart <span id="chart-settings-summary" class="section-hint">1h · 1m</span></summary>
          <div id="chart-settings" class="chart-tools" role="group" aria-label="Chart settings"><label>History<select id="chart-range"><option value="900">15 minutes</option><option value="3600" selected>1 hour</option><option value="14400">4 hours</option><option value="86400">24 hours</option><option value="259200">3 days</option></select></label><label>Bar size<select id="chart-interval"><option value="5">5 seconds</option><option value="15">15 seconds</option><option value="60" selected>1 minute</option><option value="300">5 minutes</option></select></label><label>Display<select id="chart-style"><option value="candles">Candles</option><option value="line">Line</option></select></label><label>Measure<select id="chart-metric"><option value="gap">Premium</option><option value="deviation">Deviation</option></select></label></div><p id="chart-history-help" class="field-help"></p><p id="chart-settings-feedback" role="status" aria-live="polite"></p><p id="vest-chart-legend" class="field-help"></p><p id="vest-chart-coverage" class="field-help"></p>
        </details>
        <details id="alert-options" class="settings-section" open><summary>Alerts</summary>
          <form id="settings">
            <div class="model-fields">
              <div><div class="field-heading"><label for="sensitivity">Sensitivity</label><button class="info-pill" type="button" aria-label="Explain alert sensitivity" aria-expanded="false" aria-controls="help-sensitivity">i</button></div><select id="sensitivity" aria-describedby="help-sensitivity" disabled><option value="2">Sensitive</option><option value="3" selected>Balanced</option><option value="4">Selective</option><option value="custom" disabled>Custom</option></select><div class="field-extra"><output id="auto-distance" class="distance-estimate">Waiting for market…</output></div></div>
              <div><div class="field-heading"><label for="persistence-input">Hold time · sec</label><button class="info-pill" type="button" aria-label="Explain alert duration" aria-expanded="false" aria-controls="help-persistence">i</button></div><input id="persistence-input" name="persistence_seconds" aria-label="Hold time (seconds)" type="number" min="1" max="120" required aria-describedby="help-persistence"></div>
            </div>
            <div id="help-sensitivity" class="setting-help hidden"><p><b>How large a deviation should get your attention?</b> Sensitive uses a smaller alert distance; Selective requires a larger one. Balanced keeps the original default.</p><p>The distance adapts to this market’s recent premium variability: <b>Sensitive 2× · Balanced 3× · Selective 4×.</b> Hold time stays separate. A minimum set in Advanced can raise the distance, so presets may sometimes show the same value.</p><p>Apply saves the rules for this market and restarts learning. Custom multipliers are available in Advanced → Average &amp; sensitivity. These presets are starting points, not optimized trading signals.</p></div><p id="distance-notice" class="field-help hidden"></p>
            <div id="help-persistence" class="setting-help hidden"><p><b>Ignore quick spikes.</b> The move must stay at or beyond the alert line, on the same side, for this long.</p><p>For example, <b>5 seconds</b> means a 1-second spike is too brief. Moving back inside the line, switching sides or losing fresh data restarts the wait. Warm-up must finish before alerts can start.</p></div>
            <details id="baseline-options" class="advanced"><summary>Average & sensitivity</summary>
              <div class="model-fields">
                <div><div class="field-heading"><label for="half-life-input">Half-life · min</label><button class="info-pill" type="button" aria-label="Explain Half-life minutes" aria-expanded="false" aria-controls="help-half-life">i</button></div><input id="half-life-input" name="baseline_half_life_minutes" aria-label="Average premium half-life (minutes)" type="number" min="1" max="240" required aria-describedby="help-half-life"></div>
                <div><div class="field-heading"><label for="volatility-input">Volatility multiplier ×</label><button class="info-pill" type="button" aria-label="Explain volatility multiplier" aria-expanded="false" aria-controls="help-volatility">i</button></div><input id="volatility-input" name="sigma_multiple" type="number" min="1" max="10" step="0.5" required aria-describedby="help-volatility"></div>
              </div>
              <div class="model-fields">
                <div><div class="field-heading"><label for="distance-mode">Minimum distance</label><button class="info-pill" type="button" aria-label="Explain minimum distance" aria-expanded="false" aria-controls="help-minimum">i</button></div><select id="distance-mode" aria-describedby="help-minimum" disabled><option value="auto">Auto</option><option value="manual">Auto + minimum</option></select></div>
                <div id="minimum-field" class="hidden"><div class="field-heading"><label for="minimum-input">Minimum · points</label></div><input id="minimum-input" name="minimum_deviation_points" aria-label="Minimum deviation (points)" type="number" min="0.000000000001" max="1000000000000" step="any" required disabled aria-describedby="help-minimum"></div>
              </div>
              <div id="help-minimum" class="setting-help hidden"><p><b>Auto adapts to this market.</b> The distance follows its recent premium variability and your sensitivity. Each market learns separately. Alerts wait until learning finishes.</p><p><b>Auto + minimum</b> adds a floor in this market’s price units. For example, a 5-point minimum keeps the alert distance at least 5 points, even if Auto calculates 3. Auto can still raise it above 5. Apply saves the choice for this market only.</p></div>
              <div id="help-half-life" class="setting-help hidden"><p><b>How quickly should the average adapt?</b> Smaller values follow changes faster. Larger values keep the average premium steadier.</p><p>For example, <b>15 minutes</b> means older readings lose about half their influence over 15 minutes while fresh data keeps arriving. They fade gradually; they are not deleted after 15 minutes. Large jumps are also softened.</p></div>
              <div id="help-volatility" class="setting-help hidden"><p><b>Fine-tune sensitivity.</b> Sensitive is 2×, Balanced 3× and Selective 4×. Other values appear as Custom. This multiplies the variability of the premium around its recent average, not the instrument’s overall price movement. Higher values require larger deviations.</p><p>Auto + minimum uses whichever is larger: this result or your chosen floor. The variability estimate has a one-tick lower limit. Editing this value updates the sensitivity selector; Apply saves it.</p></div>
            </details>
            <div id="settings-preview" class="settings-preview"></div><p id="settings-dirty" class="draft-state" role="status"></p><div class="apply-actions"><button class="apply-button" type="submit" disabled>Apply &amp; restart warm-up</button><button id="settings-discard" type="button" disabled>Discard</button></div><p id="saved" class="muted settings-feedback"></p>
          </form>
          <div class="notification-options"><label>Desktop notifications<input id="notifications" type="checkbox" checked></label><label>Sound in this tab<input id="sound" type="checkbox" checked></label><p id="delivery-detail" class="field-help"></p><div class="notification-footer"><button id="test-alert" type="button">Test alert</button><small>Delivery preferences save instantly.</small></div><p id="test-alert-result" class="muted" role="status" aria-live="polite"></p></div>
        </details>
        <details id="values-help-options" class="settings-section"></details>
        <details id="affiliate-options" class="settings-section"><summary>Vest referral</summary><p class="field-help"><b>Referral code UMR.</b> Check the current discount, eligible purchases and expiry on Vest before paying.</p><p class="field-help"><b>I may earn a commission if you use my referral link or code.</b> Using a referral is optional; monitoring, charts and alerts do not require a referral or purchase.</p><div id="affiliate-actions" class="affiliate-actions"></div><p class="field-help">The extension does not set affiliate cookies, apply referral codes, replace existing referral links or open referral websites automatically. Opening Vest uses an affiliate link; Vest and the redirect service apply their own privacy and cookie policies.</p></details>
        <p class="settings-about">${brand.name} <span id="version"></span> · Direct Vest API</p>
      </div>
      <div id="monitor-panel"><div id="alert" class="alert hidden" role="status"></div><div id="vest-view"></div><button id="view-draft" class="text-action draft-note hidden">Unapplied alert changes · Review</button><p id="view-preference-feedback" class="preference-feedback muted" role="status"></p><div id="events" class="events hidden">No alerts yet.</div>
        ${brandFooter()}
      </div>
    </div>
  </section>`;
  const $ = id => root.getElementById(id);
  const writeText=(id,value)=>{const el=$(id);if(el&&el.textContent!==value)el.textContent=value;};
  function setAlertCount(id,count){const button=$(id),label="Recent alerts: "+count;button.title=label;button.setAttribute("aria-label",label);writeText(id+"-count",count>99?"99+":String(count));$(id+"-count").classList.toggle("hidden",count===0);}
  $("version").textContent=chrome.runtime.getManifest?.().version || "preview";
  // One form owns the basic and advanced rules, even across collapsed sections.
  const form=$("settings"),alertsSection=$("alert-options"),baselineSection=$("baseline-options"),rules=[...form.children];
  form.remove();form.replaceChildren();
  for(const node of rules)if(node!==baselineSection)alertsSection.insertBefore(node,alertsSection.querySelector(".notification-options"));
  const appearanceSection=document.createElement("details");appearanceSection.id="appearance-options";appearanceSection.className="settings-section";
  appearanceSection.innerHTML='<summary>Appearance</summary>';
  appearanceSection.append(root.querySelector(".appearance"),$("ui-preference-feedback"));
  appearanceSection.querySelector(".appearance>span").textContent="Theme";
  const advancedSection=document.createElement("details");advancedSection.id="advanced-options";advancedSection.className="settings-section";
  advancedSection.innerHTML='<summary>Advanced</summary>';
  $("values-help-options").innerHTML='<summary>How it’s calculated</summary><p class="field-help">Premium = Vest price minus Vest index. Deviation = premium minus average premium. Average premium is a recent weighted reference learned from earlier readings, not the average instrument price or a simple average over the selected chart range. Newer readings count more, and large jumps are softened. The method is a clipped EWMA; Half-life sets how quickly the average adapts.</p><p class="field-help">Auto distance = volatility multiplier × this market’s recent premium variability. The variability estimate is at least one exchange tick. Auto + minimum in Advanced can raise the threshold. Deviation must stay beyond the current threshold, on the same side, for your chosen number of seconds. Defaults are exploratory, not optimized.</p><p class="field-help">After an alert, the move must settle back inside half the current threshold before another can trigger. There is also a 2-minute cooldown by default. Changing rules or restarting a market session begins learning again.</p>';
  advancedSection.append(baselineSection,$("values-help-options"),$("monitor-options"),$("affiliate-options"));
  form.append(appearanceSection,alertsSection,advancedSection,$("settings-preview"),$("settings-dirty"),root.querySelector(".apply-actions"),$("saved"));
  $("settings-panel").insertBefore(form,root.querySelector(".settings-about"));
  // The quick controls own the visible chart UI. Hidden selects retain the
  // existing validated preference and chart contracts without duplicate menus.
  const chartControls=$("chart-settings");chartControls.classList.add("hidden");root.append(chartControls);
  const popover=document.createElement("section");popover.id="lens-popover";popover.className="lens-popover hidden";
  popover.setAttribute("role","dialog");popover.setAttribute("aria-labelledby","popover-title");
  popover.innerHTML=`<div class="popover-head"><h2 id="popover-title" tabindex="-1"></h2><button id="popover-close" type="button" aria-label="Close help">×</button></div>
    <div id="popover-help" class="popover-pane hidden"><p><b>Deviation — how far from the recent average?</b><br>Current premium minus average premium. Positive means above that average; negative means below it.</p><p><b>Premium — where is Vest trading?</b><br>Vest’s price minus the reference index published by Vest. Positive means above the index; negative means below it.</p><p class="help-example">Example: <b>Premium −76.90</b> minus <b>Average premium −81.00</b> gives <b>Deviation +4.10</b> points. Vest is below its index, while its premium is above its recent average.</p><p><b>Alert distance:</b> the deviation must stay at or beyond this distance, on the same side, for the chosen hold time. Fresh data and completed learning are required. During delays, the displayed distance belongs to the retained reading.</p><p><b>The bars:</b> the left centre means the premium matches its average. Its gold band shows the alert distance. The right centre means Vest’s price matches its index. Its coloured fill shows the price gap, and its range adjusts automatically.</p><p>Each bar has its own scale. Read the end labels in points; the left marker stops at the ends for larger moves.</p><p class="field-help">Average premium is a recent weighted reference, not fair value or a buy/sell signal.</p><button id="calculation-help" type="button" class="text-action">How it’s calculated</button></div>
    <div id="popover-prices" class="popover-pane hidden"><p id="vest-prices"></p><p><b>Vest price:</b> halfway between the best buying and selling quotes. Your actual fill can differ.</p><p><b>Vest index:</b> the reference price published by Vest for this market. It isn’t a separate futures quote or a price you can trade at.</p><p><b>Premium = Vest price − index.</b> Positive means above the index; negative means below it.</p><p><b>Average premium:</b> the recent weighted average of the premium, with large jumps softened. This is the reference used to calculate deviation; it is not the average price of the instrument.</p><p>The centre of this bar means the two prices match. Its end labels adjust to fit the gap; they are not alert limits. Alerts use <b>Deviation</b>, the distance from average premium.</p><p class="field-help">We match each Vest quote with the latest index reading available at that quote’s time.</p></div>
    <div id="popover-status" class="popover-pane hidden"><p><b id="feed-status-detail">Connecting</b> · <span id="vest-alert-status">Alerts waiting</span></p><p id="vest-reason"></p><p id="feed-reading-detail">Waiting for first reading.</p><p class="field-help">Green: live. Amber: updating. Grey: paused. During delays, the last reading stays visible; alerts wait for fresh matched prices.</p><button id="feed-settings" class="text-action" type="button">Monitor settings</button></div>
    <div id="popover-alerts" class="popover-pane hidden"><p class="field-help">Recent alerts for this market · New York time</p></div>
    <div id="popover-chart" class="popover-pane hidden"><fieldset><legend>Measure</legend><div id="quick-chart-metric" class="popover-choices"></div></fieldset><fieldset><legend>Display</legend><div id="quick-chart-style" class="popover-choices"></div></fieldset><p class="field-help">Inspect: hover or tap a candle. Keyboard: ← → Home End. Times use New York.</p></div>`;
  root.append(popover);
  $("popover-alerts").append($("alert"));
  $("events").classList.remove("hidden");$("popover-alerts").append($("events"));
  for(const id of ["chart-history-help","chart-settings-feedback","vest-chart-legend","vest-chart-coverage"])$("popover-chart").append($(id));
  $("chart-options").remove();
  function settingsInputs(){return [...form.querySelectorAll("input[name]")];}
  function autoDistance(){return $("distance-mode").value==="auto";}
  function settingValue(field){return field.name==="minimum_deviation_points"&&autoDistance()?null:Number(field.value);}
  function fillSettings(values){
    $("distance-mode").value=values.minimum_deviation_points===null?"auto":"manual";
    for(const field of settingsInputs())field.value=values[field.name]??"";
  }

  function clearAffiliateOffer(){
    $("affiliate-actions").replaceChildren();$("affiliate-options").open=false;
  }
  function revealAffiliateOffer(){
    const actions=$("affiliate-actions");if(actions.childElementCount)return;
    const copy=document.createElement("button"),link=document.createElement("a"),feedback=document.createElement("p");
    copy.type="button";copy.textContent="Copy "+brand.code;copy.setAttribute("aria-label","Copy Vest referral code "+brand.code);
    link.href=brand.affiliate;link.target="_blank";link.rel="sponsored noopener noreferrer";
    link.textContent="Copy UMR & open Vest ↗";link.setAttribute("aria-label","Copy referral code UMR and open Vest using the affiliate link in a new tab");
    feedback.className="field-help";feedback.setAttribute("role","status");feedback.setAttribute("aria-live","polite");
    copy.onclick=async()=>{copy.disabled=true;try{await copyDiscountCode(feedback);}finally{copy.disabled=false;}};
    bindCopyLink(link,feedback);
    actions.append(copy,link,feedback);
  }
  $("affiliate-options").addEventListener("toggle",()=>{
    if($("affiliate-options").open)revealAffiliateOffer();else $("affiliate-actions").replaceChildren();
  });
  const copyFeedbackTimers=new Map();
  async function copyDiscountCode(feedback){
    if(disposed||!host.isConnected||!feedback.isConnected)return;
    clearTimeout(copyFeedbackTimers.get(feedback));copyFeedbackTimers.delete(feedback);
    feedback.textContent="Copying UMR…";
    try{
      if(!navigator.clipboard?.writeText)throw Error("Clipboard unavailable");
      // Start under the click's user gesture; never read the clipboard.
      await navigator.clipboard.writeText(brand.code);
      if(disposed||!host.isConnected||!feedback.isConnected)return;
      feedback.textContent="UMR copied.";
      copyFeedbackTimers.set(feedback,setTimeout(()=>{copyFeedbackTimers.delete(feedback);feedback.textContent="";},4000));
    }catch{
      if(!disposed&&host.isConnected&&feedback.isConnected)feedback.textContent="Couldn’t copy automatically. Code: UMR — select and copy it.";
    }
  }
  function bindCopyLink(link,feedback){
    const copyOnOpen=event=>{if(event.button<=1)void copyDiscountCode(feedback);};
    // Keep native navigation synchronous. Clipboard failure must not block it.
    link.addEventListener("click",copyOnOpen);link.addEventListener("auxclick",copyOnOpen);
  }
  for(const link of root.querySelectorAll("[data-affiliate-copy]"))bindCopyLink(link,link.closest("footer").querySelector(".brand-copy-feedback"));
  const infoPills=[...$("settings").querySelectorAll(".info-pill")];
  let activePopover=null,popoverOpener=null;
  function closePopover(restoreFocus=false){
    if(!activePopover)return;const opener=popoverOpener;
    activePopover=null;popoverOpener=null;$("lens-popover").classList.add("hidden");
    opener?.setAttribute("aria-expanded","false");
    if(restoreFocus&&opener?.isConnected&&opener.getClientRects().length)opener.focus({preventScroll:true});
  }
  function positionPopover(){
    if(!activePopover||!popoverOpener?.isConnected)return;
    const box=popoverOpener.getBoundingClientRect(),card=$("lens-popover"),margin=8;
    card.style.width=Math.min(320,innerWidth-2*margin)+"px";card.style.maxHeight=Math.max(80,innerHeight-2*margin)+"px";
    const height=card.getBoundingClientRect().height;
    card.style.left=Math.max(margin,Math.min(box.left,innerWidth-card.getBoundingClientRect().width-margin))+"px";
    const below=box.bottom+6,above=box.top-height-6;
    card.style.top=Math.max(margin,Math.min(below+height<=innerHeight-margin?below:above,innerHeight-height-margin))+"px";
  }
  function openPopover(kind,opener){
    if(activePopover===kind&&popoverOpener===opener){closePopover(true);return;}
    showChartTimes(false);closePopover(false);
    activePopover=kind;popoverOpener=opener;
    const titles={help:"How to read this",prices:"Premium",alerts:"Recent alerts",chart:"Chart view",status:"Connection details"};
    writeText("popover-title",titles[kind]);
    for(const name of Object.keys(titles))$("popover-"+name).classList.toggle("hidden",name!==kind);
    opener.setAttribute("aria-haspopup","dialog");opener.setAttribute("aria-controls","lens-popover");opener.setAttribute("aria-expanded","true");
    $("lens-popover").classList.remove("hidden");positionPopover();$("popover-title").focus({preventScroll:true});
  }
  $("popover-close").onclick=()=>closePopover(true);
  $("calculation-help").onclick=()=>{closePopover(false);showSettings(true,"help");};
  function syncChartChoices(){
    for(const button of $("popover-chart").querySelectorAll("[data-choice-field]"))button.setAttribute("aria-pressed",String($(button.dataset.choiceField).value===button.dataset.value));
  }
  for(const id of ["chart-metric","chart-style"]){
    for(const option of $(id).options){
      const button=document.createElement("button");button.type="button";button.textContent=option.textContent;
      button.dataset.choiceField=id;button.dataset.value=option.value;
      button.onclick=()=>{$(id).value=option.value;$(id).dispatchEvent(new Event("change",{bubbles:true}));};
      $("quick-"+id).append(button);
    }
  }
  let openInfoPill=null;
  function closeSettingHelp(){
    if(!openInfoPill)return;
    $(openInfoPill.getAttribute("aria-controls")).classList.add("hidden");
    openInfoPill.setAttribute("aria-expanded","false");openInfoPill=null;
  }
  for(const button of infoPills)button.onclick=()=>{
    const opening=openInfoPill!==button;closeSettingHelp();
    if(opening){openInfoPill=button;$(button.getAttribute("aria-controls")).classList.remove("hidden");button.setAttribute("aria-expanded","true");}
  };
  for(const id of ["alert-options","baseline-options","advanced-options"])$(id).addEventListener("toggle",()=>{
    if(!$(id).open&&openInfoPill&&$(id).contains(openInfoPill))closeSettingHelp();
    if(id==="advanced-options"&&!$(id).open)clearAffiliateOffer();
  });
  let viewMode="normal",themeMode="dark",settingsOrigin="normal",viewTouched=false,themeTouched=false,uiWrite=Promise.resolve();
  function preferenceFeedback(message){
    for(const id of ["ui-preference-feedback","pill-preference-feedback","view-preference-feedback","collapsed-preference-feedback"]){const el=$(id);if(el&&el.textContent!==message)el.textContent=message;}
  }
  function saveUiPreference(key,value){
    uiWrite=uiWrite.catch(()=>{}).then(()=>chrome.storage.local.set({[key]:value})).then(()=>{
      if(host.isConnected)preferenceFeedback("");
    }).catch(()=>{if(host.isConnected)preferenceFeedback("Appearance or view not saved. Choose it again to retry.");});
  }
  function applyTheme(value,persist=false){
    themeMode=value==="light"?"light":"dark";host.dataset.theme=themeMode;
    for(const mode of ["dark","light"])$("theme-"+mode).setAttribute("aria-pressed",String(mode===themeMode));
    if(persist){themeTouched=true;saveUiPreference("lensTheme",themeMode);}
  }
  $("theme-dark").onclick=()=>applyTheme("dark",true);$("theme-light").onclick=()=>applyTheme("light",true);applyTheme("dark");
  function showSettings(open,section){
    closePopover(false);showChartTimes(false);
    if(open&&$("settings-panel").classList.contains("hidden")){settingsOrigin=viewMode;viewTouched=true;setView("normal",false);}
    $("settings-panel").classList.toggle("hidden",!open);$("monitor-panel").classList.toggle("hidden",open);
    $("settings-toggle").setAttribute("aria-expanded",String(open));root.querySelector(".body").scrollTop=0;
    if(open){
      if(section==="chart"){showSettings(false);openPopover("chart",$("chart-measure"));return;}
      else if(section==="monitor"){$("advanced-options").open=true;$("monitor-options").open=true;$("monitor-options").querySelector("summary").focus();}
      else if(section==="help"){$("advanced-options").open=true;$("values-help-options").open=true;$("values-help-options").querySelector("summary").focus();}
      else if(section==="alerts"){$("alert-options").open=true;$("notifications").focus();}
      else if(section==="affiliate"){$("advanced-options").open=true;$("affiliate-options").open=true;revealAffiliateOffer();$("affiliate-options").querySelector("summary").focus();}
      else $("settings-back").focus();
    }else{closeSettingHelp();clearAffiliateOffer();setView(settingsOrigin,false);$({pill:"pill-settings",collapsed:"collapsed-feed-dot",normal:"settings-toggle"}[settingsOrigin]).focus();}
  }
  $("settings-toggle").onclick=()=>showSettings($("settings-panel").classList.contains("hidden"));
  $("pill-settings").onclick=()=>showSettings(true);$("settings-back").onclick=()=>showSettings(false);
  $("feed-settings").onclick=()=>{closePopover(false);showSettings(true,"monitor");};
  for(const id of ["view-draft","pill-draft"])$(id).onclick=()=>{showSettings(true);$("alert-options").open=true;$("sensitivity").focus();};
  $("settings-panel").addEventListener("keydown",event=>{
    if(event.key!=="Escape")return;event.preventDefault();event.stopPropagation();
    if(openInfoPill){const button=openInfoPill;closeSettingHelp();button.focus();}else showSettings(false);
  });
  const chartFields={"chart-range":["900","3600","14400","86400","259200"],"chart-interval":["5","15","60","300"],"chart-style":["candles","line"],"chart-metric":["gap","deviation"]};
  const chartTimeLabels={"900":"15m","3600":"1h","14400":"4h","86400":"24h","259200":"3d","5":"5s","15":"15s","60":"1m","300":"5m"};
  let chartTouched=false,chartWrite=Promise.resolve();
  function syncChartTimes(){
    const menu=$("chart-time-menu");if(!menu)return;
    for(const button of menu.querySelectorAll("[data-chart-field]")){
      const field=$(button.dataset.chartField),option=[...field.options].find(item=>item.value===button.dataset.value);
      button.disabled=!option||option.disabled;
      button.setAttribute("aria-pressed",String(field.value===button.dataset.value));
      button.title=button.disabled?"Choose a shorter history to use this bar size.":option.textContent;
    }
    const span=Number($("chart-range").value),fine=$("chart-interval").value==="5";
    const hint=span>86400?"3d uses 5m bars.":span>14400?"24h uses bars of 1 minute or longer.":span>3600?"4h uses bars of 15 seconds or longer.":fine?"5s detail is kept for 1 hour.":"History = time shown. 5s bars are available up to 1h.";
    const recording="History builds while this extension monitors. Recording stops shortly after the last tab for that market closes. Time spent offline, paused, asleep or with the browser stopped stays blank. A longer range does not download older prices.";
    writeText("chart-time-hint",hint);writeText("chart-recording-note",recording);writeText("chart-history-help",hint+" "+recording);
  }
  function showChartTimes(open,restoreFocus=false){
    const menu=$("chart-time-menu"),button=$("chart-context");if(!menu||!button)return;
    menu.classList.toggle("hidden",!open);button.setAttribute("aria-expanded",String(open));
    if(open){closePopover(false);syncChartTimes();$("quick-chart-range").querySelector('[aria-pressed="true"]')?.focus();}
    else if(restoreFocus)button.focus();
  }
  function constrainChart(){
    globalThis.VestLensChart.constrain(root);
  }
  function chartSettingsTitle(){
    constrainChart();
    $("settings-toggle").title="Settings · Chart: "+Object.keys(chartFields).map(id=>$(id).selectedOptions[0].textContent).join(" · ");
    if(!$("chart-context"))return;
    $("chart-context").textContent=chartTimeLabels[$("chart-range").value]+" · "+chartTimeLabels[$("chart-interval").value];
    $("chart-context").setAttribute("aria-label","Chart history "+$("chart-range").selectedOptions[0].textContent+", bars "+$("chart-interval").selectedOptions[0].textContent+". Change times here.");
    writeText("chart-settings-summary",$("chart-context").textContent);
    syncChartTimes();
    const premium=$("chart-metric").value==="gap",measure=premium?"Premium ▾":"Deviation ▾";
    $("chart-measure").textContent=measure;$("chart-measure").setAttribute("aria-label","Chart measure: "+(premium?"Premium":"Deviation")+". Open chart choices");
    $("chart-baseline-key").textContent=premium?"Average premium":"No deviation";$("chart-baseline-key").title=premium?"Average premium at each bar’s last observation":"Premium equals its average here (no deviation)";syncChartChoices();
  }
  function chartPreferenceFeedback(message,error=false){
    writeText("chart-settings-feedback",message);$("chart-settings-feedback").dataset.state=error?"error":"status";
    writeText("chart-preference-feedback",error?message:"");
  }
  $("chart-settings").addEventListener("change",()=>{
    chartTouched=true;chartSettingsTitle();
    const preferences=Object.fromEntries(Object.keys(chartFields).map(id=>[id,$(id).value]));
    chartPreferenceFeedback("Saving chart choice…");
    chartWrite=chartWrite.catch(()=>{}).then(()=>chrome.storage.local.set({lensChart:preferences})).then(()=>{
      if(host.isConnected)chartPreferenceFeedback("Chart choice saved.");
    }).catch(()=>{
      if(host.isConnected)chartPreferenceFeedback("Chart view not saved. This display choice will reset on reload; choose it again to retry.",true);
    });
  });
  chartSettingsTitle();
  let priceDecimals=2;
  const fmt = (v, digits=priceDecimals) => Number.isFinite(v) ? v.toLocaleString("en-US", {minimumFractionDigits:digits, maximumFractionDigits:digits}) : "—";
  const signed = v => Number.isFinite(v) ? (v > 0 ? "+" : "") + fmt(v) : "—";

  let state = null, configured = false, appliedSettings = "", busy = false, seenAlert = null, soundOn = true, audio = null, lastReply = 0;
  function pageSymbol(){try{const match=/^\/trade\/([^/]+)\/?$/.exec(location.pathname);return match?decodeURIComponent(match[1]):"";}catch{return "";}}
  let routeSymbol=pageSymbol(),routeRevision=0;
  async function sendMessage(message){
    syncMarketRoute();const page=routeSymbol,revision=routeRevision;
    if(!page)throw Error("Open a Vest instrument trading page");
    if(["settings","monitor"].includes(message.type)&&(!state||![state.vest_page_symbol,state.api_symbol].includes(page))){
      const error=Error("Wait for the selected market before changing its settings");error.staleMarket=true;throw error;
    }
    const result=await chrome.runtime.sendMessage({...message,page_symbol:page,subscription:revision});
    if(page!==pageSymbol()||revision!==routeRevision){const error=Error("Market changed; old response discarded");error.staleMarket=true;throw error;}
    return result;
  }
  let desktopOn = true, eventsKey = "",settingsSaving=false,monitorBusy=false,settingsDirty=false,monitorAvailable=false,monitorProblem="";
  const eventClock=new Intl.DateTimeFormat("en-GB",{timeZone:"America/New_York",month:"short",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
  function settingsFeedback(message, error=false) {
    $("saved").textContent=message;$("saved").dataset.state=error?"error":"status";
  }
  $("saved").setAttribute("role","status");$("saved").setAttribute("aria-live","polite");
  function updateDraftState(){
    settingsDirty=Boolean(state&&configured&&settingsInputs().some(field=>settingValue(field)!==state.settings[field.name]));
    writeText("settings-dirty",settingsDirty?"Unapplied changes · active rules are unchanged.":"Using saved alert rules.");
    $("settings").querySelector("button[type=submit]").disabled=!state||!settingsDirty||settingsSaving;
    $("settings-discard").disabled=!settingsDirty||settingsSaving;
    for(const id of ["view-draft","pill-draft"])$(id).classList.toggle("hidden",!settingsDirty);
    for(const id of ["settings-toggle","pill-settings"]){const value=String(settingsDirty);if($(id).dataset.dirty!==value)$(id).dataset.dirty=value;}
  }
  $("settings-discard").onclick=()=>{if(!state||settingsSaving)return;fillSettings(state.settings);settingsFeedback("Unapplied changes discarded.");settingsPreview();};
  function updateDelivery(){
    const activeSound=soundOn&&audio?.state==="running",error=state?.vest?.coverage?.notification_error;
    writeText("delivery-detail",error||((desktopOn?"Desktop is enabled; browser and OS notification permissions still apply. ":"Desktop notifications are off. ")+(activeSound?"Sound is active in this tab.":soundOn?"Click or press a key in this tab to activate sound.":"Sound is off.")+" In-panel alerts remain available when detection is ready."));
  }
  function updateMonitorControls(reason){
    const enabled=state?.monitor_enabled!==false;
    $("monitor-toggle").disabled=!monitorAvailable||monitorBusy;
    writeText("monitor-toggle",enabled?"Pause this market":"Resume this market");
    const m=state?.vest;
    writeText("monitor-reason",reason||monitorProblem||(!state?"Waiting for the monitor…":!enabled?"Monitoring is paused. Resume to reconnect and learn a fresh average premium.":m?.coverage?.notification_error?m.coverage.notification_error:!m?.alerts_enabled?"Reference context needs an extension update. Live prices can remain visible while alerts stay paused.":m?.status!=="LIVE"?(m?.reason||"Waiting for fresh Vest data. The monitor reconnects automatically."):!m.premium?.ready?"Collecting fresh observations to estimate average premium. Alerts start after warm-up; changed rules or a worker restart begin a fresh warm-up.":"Feed is live and deviation alerts are ready. Delivery choices are shown under Alerts."));
    const symbol=state?.vest_page_symbol;
    $("supported-market").classList.toggle("hidden",!symbol);
    if(symbol){const href="https://next.vestmarkets.com/trade/"+encodeURIComponent(symbol);if($("supported-market").getAttribute("href")!==href)$("supported-market").setAttribute("href",href);writeText("supported-market","Open "+symbol);}
  }
  $("monitor-toggle").onclick=async()=>{
    if(!state||monitorBusy||!monitorAvailable)return;
    monitorBusy=true;updateMonitorControls();writeText("monitor-feedback","");
    try{const result=await sendMessage({type:"monitor",enabled:state.monitor_enabled===false});if(!result?.ok)throw Error(result?.error||"No response from the monitor");render(result.state);}
    catch(error){if(!error.staleMarket)writeText("monitor-feedback","Monitor choice failed: "+error.message);}
    finally{monitorBusy=false;updateMonitorControls();}
  };
  function setView(mode,persist=true){
    closePopover(false);showChartTimes(false);
    viewMode=["pill","collapsed"].includes(mode)?mode:"normal";
    root.querySelector(".panel").classList.toggle("hidden",viewMode!=="normal");$("pill").classList.toggle("hidden",viewMode!=="pill");$("collapsed").classList.toggle("hidden",viewMode!=="collapsed");
    if(persist){viewTouched=true;saveUiPreference("lensView",viewMode);}
    position(host.offsetLeft,host.offsetTop);
  }
  function openChart(){
    clearAffiliateOffer();
    $("settings-panel").classList.add("hidden");$("monitor-panel").classList.remove("hidden");$("settings-toggle").setAttribute("aria-expanded","false");
    setView("normal");$("minimize").focus();
  }
  $("minimize").onclick=()=>{showSettings(false);setView("pill");$("pill-open").focus();};
  $("pill-open").onclick=openChart;host.addEventListener("lens-show",openChart);
  for(const id of ["panel-collapse","pill-collapse"])$(id).onclick=()=>{showSettings(false);setView("collapsed");$("collapsed-chart").focus();};
  $("collapsed-chart").onclick=openChart;
  $("collapsed-compact").onclick=()=>{setView("pill");$("pill-open").focus();};
  function position(left,top){
    const compact=viewMode!=="normal",box=(compact?$(viewMode):root.querySelector(".panel")).getBoundingClientRect();
    host.style.left=Math.max(8,Math.min(Number.isFinite(left)?left:24,innerWidth-box.width-8))+"px";
    host.style.top=Math.max(8,Math.min(Number.isFinite(top)?top:48,innerHeight-(compact?box.height:180)-8))+"px";
    root.querySelector(".body").style.maxHeight=Math.max(100,innerHeight-parseFloat(host.style.top)-66)+"px";
  }
  function savePosition(){void chrome.storage.local.set({lensPosition:{left:host.offsetLeft,top:host.offsetTop}}).catch(()=>{});}
  const dragEvents = new AbortController();
  for(const type of ["pointerdown","focusin"])document.addEventListener(type,event=>{
    if(!activePopover)return;const path=event.composedPath();
    if(!path.includes($("lens-popover"))&&!path.includes(popoverOpener))closePopover(false);
  },{capture:true,signal:dragEvents.signal});
  document.addEventListener("keydown",event=>{
    if(activePopover&&event.key==="Escape"){event.preventDefault();event.stopPropagation();closePopover(true);}
  },{capture:true,signal:dragEvents.signal});
  window.addEventListener("resize",positionPopover,{signal:dragEvents.signal});
  root.querySelector(".body").addEventListener("scroll",()=>closePopover(false),{signal:dragEvents.signal});

  let drag = null;
  function finishDrag(event) {
    if(!drag || (event && event.pointerId!==drag.pointerId)) return;
    const active=drag;drag=null;active.element.classList.remove("dragging");
    if(active.element.hasPointerCapture(active.pointerId))active.element.releasePointerCapture(active.pointerId);
    if(active.moved && host.isConnected)savePosition();
  }
  for(const element of [$("panel-header"),$("pill-header"),$("collapsed-header")]){
    element.addEventListener("pointerdown",event=>{
      if(!event.isPrimary || event.button!==0 || event.target.closest("button"))return;
      finishDrag();event.preventDefault();
      $(element===$("collapsed-header")?"collapsed-drag-handle":element===$("pill-header")?"pill-drag-handle":"drag-handle").focus({preventScroll:true});
      drag={element,pointerId:event.pointerId,x:event.clientX,y:event.clientY,left:host.offsetLeft,top:host.offsetTop,moved:false};
      element.setPointerCapture(event.pointerId);element.classList.add("dragging");
    },{signal:dragEvents.signal});
    element.addEventListener("pointermove",event=>{
      if(!drag || event.pointerId!==drag.pointerId)return;
      const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
      if(Math.hypot(dx,dy)>=3)drag.moved=true;
      if(drag.moved)position(drag.left+dx,drag.top+dy);
    },{signal:dragEvents.signal});
    for(const type of ["pointerup","pointercancel","lostpointercapture"])element.addEventListener(type,finishDrag,{signal:dragEvents.signal});
  }
  for(const handle of [$("drag-handle"),$("pill-drag-handle"),$("collapsed-drag-handle")])handle.addEventListener("keydown",event=>{
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
    if(!delta)return;event.preventDefault();event.stopPropagation();const step=event.shiftKey?1:10;
    position(host.offsetLeft+delta[0]*step,host.offsetTop+delta[1]*step);savePosition();
  },{signal:dragEvents.signal});
  window.addEventListener("resize", () => position(host.offsetLeft, host.offsetTop),{signal:dragEvents.signal});
  chrome.storage.local.get(["lensPosition","desktopAlerts","soundAlerts","lensChart","lensTheme","lensView"]).then(p => {
    if(!host.isConnected)return;
    if(!chartTouched&&p.lensChart&&typeof p.lensChart==="object"&&!Array.isArray(p.lensChart)){
      for(const [id,options] of Object.entries(chartFields)){const value=id==="chart-range"&&String(p.lensChart[id])==="604800"?"259200":String(p.lensChart[id]);if(options.includes(value))$(id).value=value;}
      chartSettingsTitle();$("chart-settings").dispatchEvent(new Event("lens-chart-restored"));
    }
    if(!themeTouched)applyTheme(p.lensTheme);
    if(!viewTouched)setView(p.lensView,false);
    position(p.lensPosition?.left??host.offsetLeft,p.lensPosition?.top??host.offsetTop);
    desktopOn=p.desktopAlerts!==false;$("notifications").checked=desktopOn;
    soundOn = p.soundAlerts !== false;
    $("sound").checked = soundOn;
    $("sound").title = soundOn ? "Sound enabled; click or press a key in this tab to activate audio." : "Sound disabled.";
    updateDelivery();
  }).catch(error=>settingsFeedback("Preferences unavailable: "+error.message+". Defaults shown.",true));
  $("notifications").onchange = async () => {
    const input=$("notifications"),requested=input.checked;input.disabled=true;
    try{await chrome.storage.local.set({desktopAlerts:requested});desktopOn=requested;}
    catch(error){input.checked=desktopOn;settingsFeedback("Notification choice not saved: "+error.message,true);}
    finally{input.disabled=false;updateDelivery();}
  };
  async function armAudio() {
    if (!soundOn) return;
    try {
      audio ||= new AudioContext();
      if (audio.state !== "running") await audio.resume();
      $("sound").title = audio.state === "running" ? "Sound active in this tab." : "Click or press a key in this tab to activate audio.";
    } catch (_) {$("sound").title = "Audio unavailable. Try turning sound off and on.";}
    finally{if(host.isConnected)updateDelivery();}
  }
  function audioGesture(event) {if (host.isConnected && event.isTrusted) void armAudio();}
  document.addEventListener("pointerdown",audioGesture,true);
  document.addEventListener("keydown",audioGesture,true);
  $("sound").onchange = async () => {
    const input=$("sound"),previous=soundOn;soundOn=input.checked;input.disabled=true;
    try{await chrome.storage.local.set({soundAlerts:soundOn});}
    catch(error){soundOn=previous;input.checked=previous;settingsFeedback("Sound choice not saved: "+error.message,true);}
    finally{input.disabled=false;updateDelivery();}
    if(soundOn) void armAudio(); else $("sound").title="Sound disabled.";
  };
  function deliveryPreferenceChanged(changes,area){
    if(area!=="local"||!host.isConnected)return;
    if(changes.desktopAlerts){desktopOn=changes.desktopAlerts.newValue!==false;$("notifications").checked=desktopOn;}
    if(changes.soundAlerts){soundOn=changes.soundAlerts.newValue!==false;$("sound").checked=soundOn;$("sound").title=soundOn?"Sound enabled; click or press a key in this tab to activate audio.":"Sound disabled.";}
    if(changes.desktopAlerts||changes.soundAlerts)updateDelivery();
  }
  chrome.storage.onChanged?.addListener(deliveryPreferenceChanged);
  function chime() {if (!soundOn || audio?.state !== "running") return; const oscillator=audio.createOscillator(), gain=audio.createGain(); oscillator.frequency.value=660;gain.gain.value=.06;oscillator.connect(gain);gain.connect(audio.destination);oscillator.start();oscillator.stop(audio.currentTime+.2);}
  let testAlertTimer = null;
  function cancelTestAlert() {clearTimeout(testAlertTimer);testAlertTimer=null;}
  $("test-alert").onclick = async () => {
    $("test-alert").disabled=true;
    $("test-alert-result").textContent="Requesting desktop test…";
    $("alert").textContent="TEST ONLY — deviation alert display.";
    $("alert").classList.remove("hidden");
    cancelTestAlert();
    testAlertTimer=setTimeout(()=>{
      testAlertTimer=null;
      $("alert").classList.add("hidden");
    },5000);
    // Resume and play without delaying desktop delivery if tab audio is blocked.
    void armAudio().then(chime).catch(()=>{});
    try {
      // Persist the visible choice before the worker reads it, even during a fast toggle/click.
      await chrome.storage.local.set({desktopAlerts:$("notifications").checked});
      const result=await sendMessage({type:"test-alert"});
      $("test-alert-result").textContent=result?.ok
        ? "Desktop test requested. If no banner appears, check Windows notifications and Do not disturb."
        : result?.error || "No response to the desktop test.";
    } catch (error) {
      $("test-alert-result").textContent=`Desktop test failed: ${error.message}. Reload Vest Flow by UMR and open its supported market.`;
    } finally {$("test-alert").disabled=false;}
  };
  $("settings").addEventListener("invalid",event=>{if($("baseline-options").contains(event.target)){$("advanced-options").open=true;$("baseline-options").open=true;}else $("alert-options").open=true;},{capture:true});
  $("settings").onsubmit = async event => {
    event.preventDefault(); if (!state) return;
    const button=$("settings").querySelector("button[type=submit]");
    updateDraftState();if(button.disabled||settingsSaving)return;settingsSaving=true;settingsPreview();settingsFeedback("Saving…");
    try{
      const settings = {...state.settings}; for (const field of settingsInputs()) settings[field.name] = settingValue(field);
      const response = await sendMessage({type:"settings", settings});
      if(!response?.ok)throw Error(response?.error||"No response from the monitor");
      state.settings={...(response.settings||settings)};appliedSettings=JSON.stringify(state.settings);configured=true;
      fillSettings(state.settings);
      settingsFeedback(response.changed===false?"Already saved; warm-up unchanged.":"Saved; warming up again.");
    }catch(error){if(!error.staleMarket)settingsFeedback("Not saved: "+error.message+". Try again after reconnecting.",true);}
    finally{settingsSaving=false;settingsPreview();}
  };
  function settingsPreview(){
    updateDraftState();
    const fields=$("settings").elements;
    const auto=autoDistance(),min=auto?0:Number(fields.minimum_deviation_points.value),multiple=Number(fields.sigma_multiple.value),persist=Number(fields.persistence_seconds.value);
    const p=monitorAvailable&&state?.vest?.status==="LIVE"?state.vest.premium:null,sigma=p?.sigma;
    // Presets are a view of the existing numeric setting, not a second saved authority.
    const preset=[2,3,4].includes(multiple)?String(multiple):"custom";
    if($("sensitivity").value!==preset)$("sensitivity").value=preset;
    const custom=$("sensitivity").querySelector('[value="custom"]'),customLabel=Number.isFinite(multiple)&&multiple>=1&&multiple<=10?"Custom ("+multiple+"×)":"Custom";
    if(custom.textContent!==customLabel)custom.textContent=customLabel;
    $("sensitivity").disabled=!state||settingsSaving;
    $("distance-mode").disabled=!state||settingsSaving;
    for(const input of settingsInputs())input.disabled=!state||settingsSaving||(input.name==="minimum_deviation_points"&&auto);
    $("minimum-field").classList.toggle("hidden",auto);
    const valid=settingsInputs().every(input=>!input.willValidate||input.validity.valid);
    const value=valid&&Number.isFinite(sigma)?Math.max(min,multiple*sigma):null;
    writeText("auto-distance",!valid?"Check values below":Number.isFinite(value)?(settingsDirty?"Preview":p.ready?"Current":"Learning")+" ±"+fmt(value)+" pts":state?"Waiting for fresh prices…":"Waiting for market…");
    const notice=state?.settings_notice||"";writeText("distance-notice",notice);$("distance-notice").classList.toggle("hidden",!notice);
    if(!valid){
      const message="Enter valid values to preview the alert threshold.";
      if($("settings-preview").textContent!==message)$("settings-preview").textContent=message;return;
    }
    const learning=state&&(!p||!p.ready),prefix=state?(state.vest_page_symbol+" · "):"";
    const message=prefix+(Number.isFinite(value)?(learning?"Learning estimate: ±":"Alert at ±")+fmt(value)+" pts for "+persist+"s on the same side.":auto?"Auto: "+multiple+" × this market’s premium variability, held "+persist+"s.":"Threshold = max("+min+" pts, "+multiple+" × premium variability), held "+persist+"s.")+(learning?" Alerts require fresh data and completed warm-up.":"");
    const preview=message+(settingsDirty?" Apply saves these changes and restarts warm-up.":" Current saved alert rules.");
    if($("settings-preview").textContent!==preview)$("settings-preview").textContent=preview;
  }
  $("sensitivity").addEventListener("input",()=>{
    if(["2","3","4"].includes($("sensitivity").value))$("volatility-input").value=$("sensitivity").value;
  });
  $("settings").addEventListener("input",settingsPreview);
  $("distance-mode").addEventListener("change",()=>{
    if(!autoDistance()&&!$("minimum-input").value&&state){
      const sigma=monitorAvailable&&state.vest?.status==="LIVE"?state.vest.premium?.sigma:null;
      const seed=Number($("volatility-input").value)*(Number.isFinite(sigma)?sigma:state.tick_size);
      $("minimum-input").value=Number.isFinite(seed)&&seed>0?Number(seed.toPrecision(10)):state.tick_size;
    }
    settingsPreview();
  });
  const market=globalThis.VestLensMarket({root,sendMessage});
  for(const id of ["values-help","pill-help"])$(id).onclick=()=>openPopover("help",$(id));
  for(const id of ["price-details","pill-prices-help"])$(id).onclick=()=>openPopover("prices",$(id));
  for(const id of ["recent-alerts","pill-alerts"])$(id).onclick=()=>openPopover("alerts",$(id));
  for(const id of ["vest-feed-dot","pill-feed-dot","collapsed-feed-dot"])$(id).onclick=()=>openPopover("status",$(id));
  for(const id of ["chart-range","chart-interval"]){
    for(const option of $(id).options){
      const button=document.createElement("button");button.type="button";button.textContent=chartTimeLabels[option.value];
      button.dataset.chartField=id;button.dataset.value=option.value;
      button.setAttribute("aria-label",(id==="chart-range"?"Show ":"Bar size ")+option.textContent);
      button.onclick=()=>{if(button.disabled)return;$(id).value=option.value;$(id).dispatchEvent(new Event("change",{bubbles:true}));};
      $("quick-"+id).append(button);
    }
  }
  $("chart-context").onclick=()=>showChartTimes($("chart-time-menu").classList.contains("hidden"));
  $("chart-context").addEventListener("keydown",event=>{if(event.key==="Escape"&&!$("chart-time-menu").classList.contains("hidden")){event.preventDefault();event.stopPropagation();showChartTimes(false,true);}});
  $("chart-time-close").onclick=()=>showChartTimes(false,true);
  $("chart-time-menu").addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();event.stopPropagation();showChartTimes(false,true);}});
  function dismissChartTimes(event){
    if($("chart-time-menu").classList.contains("hidden"))return;
    const path=event.composedPath();
    if(!path.includes($("chart-time-menu"))&&!path.includes($("chart-context")))showChartTimes(false);
  }
  for(const type of ["pointerdown","focusin"])document.addEventListener(type,dismissChartTimes,{capture:true,signal:dragEvents.signal});
  $("chart-measure").onclick=()=>openPopover("chart",$("chart-measure"));
  chartSettingsTitle();
  function offline(message) {
    if(monitorAvailable&&activePopover!=="status")closePopover(false);
    monitorAvailable=false;monitorProblem=message;updateMonitorControls();
    for(const id of ["recent-alerts","pill-alerts","collapsed"])$(id).dataset.alert="false";
    eventsKey="";market.unavailable(message);$("pill").dataset.alert="false";cancelTestAlert();$("alert").classList.add("hidden");settingsPreview();
  }
  function render(data) {
    if(!data||pageSymbol()!==routeSymbol||![data.vest_page_symbol,data.api_symbol].includes(routeSymbol))return;
    priceDecimals=Number.isInteger(data.price_decimals)?Math.max(2,Math.min(8,data.price_decimals)):2;
    $("minimum-input").min="0.000000000001";$("minimum-input").max="1000000000000";$("minimum-input").step="any";
    $("minimum-input").title="Price units for "+data.vest_page_symbol+"; exchange tick "+data.tick_size+". Saved separately for this market.";
    const age=Date.now()/1000-data.generated_at;
    if(!Number.isFinite(age)||age>3||age< -1){offline("Monitor heartbeat stale or clock mismatch");return;}
    if(data.comparison_source!=="vest_index"){offline("Monitor update required for direct Vest reference mode");return;}
    if(!data.vest||typeof data.vest.contract_key!=="string"){offline("Monitor data unavailable");return;}
    state=data;monitorAvailable=true;monitorProblem="";updateMonitorControls();updateDelivery();
    market.render(data);
    const settingsText=JSON.stringify(data.settings);
    if(!configured||(settingsText!==appliedSettings&&!settingsDirty&&!settingsSaving)){fillSettings(data.settings);configured=true;appliedSettings=settingsText;}
    settingsPreview();
    const m=data.vest,newest=m?.alerts?.[0],now=Date.now()/1000;
    const fresh=newest&&newest.source==="vest_index"&&newest.contract===m.contract_key&&newest.segment_id===m.segment_id&&newest.run_id===data.run_id&&m.status==="LIVE"&&m.alerts_enabled&&m.premium?.ready&&now-newest.observed_at>=0;
    if(newest&&newest.id!==seenAlert){if(seenAlert!==null&&fresh&&now-newest.observed_at<15)chime();seenAlert=newest.id;}
    if(seenAlert===null&&!newest)seenAlert="initialized";
    const pillAlert=String(Boolean(fresh&&now-newest.observed_at<20));if($("pill").dataset.alert!==pillAlert)$("pill").dataset.alert=pillAlert;
    if($("collapsed").dataset.alert!==pillAlert)$("collapsed").dataset.alert=pillAlert;
    if(fresh&&now-newest.observed_at<20){cancelTestAlert();const message=`Deviation ${signed(newest.deviation)} pts; premium ${signed(newest.gap)} pts.`;if($("alert").textContent!==message)$("alert").textContent=message;$("alert").classList.remove("hidden");writeText("vest-announcement",message);}
    else if(testAlertTimer===null){$("alert").classList.add("hidden");writeText("vest-announcement","");}
    const events=(m?.alerts||[]).filter(event=>event.source==="vest_index"&&event.contract===m.contract_key);
    const key=JSON.stringify([data.run_id,m?.contract_key,events]);
    for(const id of ["recent-alerts","pill-alerts"]){$(id).dataset.alert=pillAlert;setAlertCount(id,events.length);}
    if(eventsKey===key)return;eventsKey=key;
    $("events").replaceChildren();
    for(const event of events){
      if(event.source!=="vest_index"||event.contract!==m.contract_key)continue;
      const p=document.createElement("p");p.textContent=`${eventClock.format(new Date(event.observed_at*1000))} NY · deviation ${signed(event.deviation)} pts · premium ${signed(event.gap)} pts`;$("events").append(p);
    }
    if(!$("events").childElementCount)$("events").textContent="No alerts yet.";
  }
  let livePort=null,timer=null,disposed=false,streamRetryAt=0,nextPollAt=0,visibilityRevision=0;
  function syncMarketRoute(){
    const page=pageSymbol();if(page===routeSymbol)return;
    routeSymbol=page;routeRevision++;state=null;configured=false;appliedSettings="";seenAlert=null;lastReply=0;priceDecimals=2;settingsDirty=false;streamRetryAt=0;
    $("distance-mode").value="auto";$("minimum-input").value="";
    settingsFeedback("");writeText("monitor-feedback","");$("events").textContent="No alerts yet.";
    for(const id of ["recent-alerts","pill-alerts"])setAlertCount(id,0);
    closePopover(false);
    offline(page?"Connecting to "+page+"…":"Open a Vest instrument trading page");market.clear(page?"Connecting to "+page+"…":"Choose a market",page||"Vest");
    host.style.display=page?"":"none";
    // A fresh port prevents any delayed old-market binding from taking over.
    const old=livePort;livePort=null;try{old?.disconnect();}catch{}
    connectStream();
  }
  function dispose(){
    if(disposed)return;disposed=true;
    // An invalidated extension port can throw synchronously. Stop recurring work
    // before touching it so cleanup cannot strand a throwing interval.
    clearInterval(timer);timer=null;
    document.removeEventListener("visibilitychange",visibilityChanged);
    finishDrag();closePopover(false);showChartTimes(false);clearAffiliateOffer();dragEvents.abort();cancelTestAlert();market.dispose();
    for(const timer of copyFeedbackTimers.values())clearTimeout(timer);copyFeedbackTimers.clear();
    document.removeEventListener("pointerdown",audioGesture,true);
    document.removeEventListener("keydown",audioGesture,true);
    try{chrome.storage.onChanged?.removeListener(deliveryPreferenceChanged);}catch{}
    if(audio)void audio.close().catch(()=>{});
    const port=livePort;livePort=null;try{port?.disconnect();}catch{}
  }
  host.addEventListener("lens-dispose",dispose,{once:true});
  function connectionFailed(error){
    if(disposed)return;
    if(/extension context invalidated/i.test(error?.message||String(error))){
      offline("Extension reloaded. Refresh this Vest tab or open the supported market from Vest Flow by UMR.");dispose();
    }else offline("Extension disconnected. Reopen Vest Flow by UMR after reloading the extension.");
  }
  async function poll(){
    if(disposed||document.hidden||busy||!routeSymbol||Date.now()<nextPollAt)return;busy=true;nextPollAt=Date.now()+500;const visibleRun=visibilityRevision;
    try{const result=await sendMessage({type:"state"});if(disposed||document.hidden||visibleRun!==visibilityRevision||!host.isConnected)return;lastReply=Date.now();if(result.ok)render(result.state);else offline(result.error);}
    catch(error){if(!document.hidden&&visibleRun===visibilityRevision&&!error.staleMarket)connectionFailed(error);}finally{busy=false;}
  }
  function connectStream(){
    if(disposed||document.hidden||livePort||!routeSymbol||Date.now()<streamRetryAt)return;
    try{
      if(!chrome.runtime.connect)return;
      const port=chrome.runtime.connect({name:"vest-lens-live"});livePort=port;
      port.onMessage.addListener(result=>{if(disposed||document.hidden||!host.isConnected||livePort!==port||result.page_symbol!==pageSymbol()||result.subscription!==routeRevision)return;lastReply=Date.now();if(result.ok)render(result.state);else offline(result.error);});
      port.onDisconnect.addListener(()=>{if(livePort===port){livePort=null;streamRetryAt=Date.now()+1500;}});
      port.postMessage({type:"subscribe",page_symbol:routeSymbol,subscription:routeRevision});
    }catch(error){livePort=null;connectionFailed(error);}
  }
  function visibilityChanged(){
    if(disposed)return;
    visibilityRevision++;
    if(document.hidden){const port=livePort;livePort=null;try{port?.disconnect();}catch{};return;}
    // Only current state is useful after a hidden/frozen interval. Do not replay
    // old sounds or briefly label the retained display live before it arrives.
    lastReply=0;streamRetryAt=0;nextPollAt=0;seenAlert=null;
    offline("Reconnecting to the latest update");
    syncMarketRoute();connectStream();if(!livePort)void poll();
  }
  document.addEventListener("visibilitychange",visibilityChanged);
  connectStream();void poll();
  if(!disposed)timer=setInterval(()=>{if(!host.isConnected){dispose();return;}if(document.hidden)return;syncMarketRoute();if(lastReply&&Date.now()-lastReply>3500)offline("Monitor not responding");connectStream();if(!livePort||!lastReply||Date.now()-lastReply>1200)void poll();},250);
})();
