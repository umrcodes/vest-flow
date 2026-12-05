// Public metadata shapes shared by deterministic extension tests; no live API.
const base=require('../../extension/config.js');
require('../../extension/markets.js');
const metadata={symbols:[
  {symbol:'NDX-USD-PERP',displaySymbol:'NQ-PERP',assetId:103,minTickSize:'0.25',tickSizes:['0.25']},
  {symbol:'ES-USD-PERP',displaySymbol:'ES-PERP',assetId:104,minTickSize:'0.25',tickSizes:['0.25']},
  {symbol:'BTC-PERP',displaySymbol:'BTC-PERP',assetId:1,minTickSize:'0.1',tickSizes:['0.1']},
  {symbol:'AUD-USD-PERP',displaySymbol:'AUD-USD-PERP',assetId:105,minTickSize:'0.00001',tickSizes:['0.00001']}
]};
module.exports={metadata,config:page=>globalThis.VestLensMarkets.resolve(base,metadata,page)};
