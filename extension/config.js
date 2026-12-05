/* Bundled public-data configuration. No user credentials or private endpoints. */
"use strict";
globalThis.VestLensConfig = {
  endpoint:"wss://ws.hz.vestmarkets.com/ws?version=1.0&xwebsocketserver=restserver0",
  metadata_url:"https://api-gateway.hz.vestmarkets.com/v3/exchangeInfo",
  default_market_symbol:"NDX-USD-PERP",
  settings:{baseline_half_life_minutes:15,minimum_deviation_points:null,sigma_multiple:3,persistence_seconds:5,
    cooldown_seconds:120,warmup_seconds:600,minimum_samples:60}
};
if(typeof module!=="undefined")module.exports=globalThis.VestLensConfig;
