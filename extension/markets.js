/* Resolve public page aliases through Vest metadata, never a guessed ticker. */
"use strict";
globalThis.VestLensMarkets = (() => {
  const validSymbol = value => typeof value === "string" && /^[A-Z0-9][A-Z0-9-]{0,79}$/.test(value);
  function resolve(base, metadata, page) {
    if (!validSymbol(page)) throw Error("Open a Vest instrument trading page to choose a market");
    const rows = metadata?.symbols || [];
    let matches = rows.filter(row => row.displaySymbol === page || row.symbol === page);
    // Older bookmarks and saved selections use the former display name.
    if (matches.length === 0 && page === "NQ-PERP") {
      matches = rows.filter(row => row.assetId === 103 && row.symbol === "NDX-USD-PERP");
    }
    if (matches.length !== 1) throw Error("Market unavailable in Vest public metadata: " + page);
    const row = matches[0], tick = Number(row.minTickSize), group = row.tickSizes?.[0];
    if (!validSymbol(row.symbol) || !validSymbol(row.displaySymbol) || !Number.isSafeInteger(row.assetId) || row.assetId < 0 ||
        !Number.isFinite(tick) || tick <= 0 || !Number.isFinite(Number(group)) || Number(group) <= 0 ||
        typeof group !== "string" || !/^\d+(?:\.\d+)?$/.test(group)) throw Error("Unsupported public metadata for " + page);
    const legacy = row.assetId === 103 && row.symbol === "NDX-USD-PERP";
    const priceDecimals = Math.max(2, Math.min(8, Math.ceil(-Math.log10(tick)) + 1));
    return {...base, symbol: row.symbol, page_symbol: row.displaySymbol, instrument: row.displaySymbol.replace(/-PERP$/, ""),
      asset_id: row.assetId, tick_size: tick, depth_group: group, price_decimals: priceDecimals,
      reference_id: "index:" + row.assetId, legacy_nq: legacy,
      settings: {...base.settings, minimum_deviation_points:null}};
  }
  function pageFromUrl(value) {
    try { const url = new URL(value); if (url.protocol !== "https:" || url.hostname !== "next.vestmarkets.com") return null;
      const match = /^\/trade\/([^/]+)\/?$/.exec(url.pathname), page = match && decodeURIComponent(match[1]);
      return validSymbol(page) ? page : null;
    } catch { return null; }
  }
  return {resolve, pageFromUrl};
})();
