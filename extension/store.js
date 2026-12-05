/* Observed OHLC buckets, not raw tick capture. Extension-origin IndexedDB. */
"use strict";
globalThis.VestLensStore = class {
  constructor(timeoutMs = 2000, databaseName = "vest-lens-history", restoreMultiplier = 1) {
    this.db = null;
    this.generation = 0;
    this.timeoutMs = timeoutMs;
    this.databaseName = databaseName;
    this.restoreMultiplier = restoreMultiplier;
  }

  close() {
    this.generation++;
    this.db?.close();
    this.db = null;
  }

  transaction(mode, work, timeoutMs = this.timeoutMs) {
    if (!this.db) return Promise.reject(Error("History database unavailable"));
    return new Promise((resolve, reject) => {
      const db = this.db;
      const tx = db.transaction(VestLensCore.History.buckets.map(b => b.store), mode);
      let settled = false;
      const finish = error => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        error ? reject(error) : resolve();
      };
      const timer = setTimeout(() => {
        finish(Error("History transaction timed out"));
        try { tx.abort(); } catch {}
        if (this.db === db) this.close();
      }, timeoutMs);
      tx.oncomplete = () => finish();
      tx.onerror = () => finish(tx.error || Error("History transaction failed"));
      tx.onabort = () => finish(tx.error || Error("History transaction aborted"));
      try { work(tx); }
      catch (error) {
        finish(error);
        try { tx.abort(); } catch {}
      }
    });
  }

  async open(now = Date.now() / 1000) {
    this.close();
    const generation = this.generation;
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open(this.databaseName, 2);
      let settled = false;
      const finish = (error, value) => {
        if (settled) { value?.close(); return; }
        settled = true;
        clearTimeout(timer);
        error ? reject(error) : resolve(value);
      };
      const timer = setTimeout(() => finish(Error("History database open timed out")), this.timeoutMs);
      request.onupgradeneeded = () => {
        if (settled || generation !== this.generation) { request.transaction.abort(); return; }
        // Add the fine archive without rewriting or deleting existing 15s bars.
        for (const bucket of VestLensCore.History.buckets) {
          if (request.result.objectStoreNames.contains(bucket.store)) continue;
          const bars = request.result.createObjectStore(bucket.store, {keyPath: ["contract", "at"]});
          bars.createIndex("at", "at");
        }
      };
      request.onsuccess = () => finish(null, request.result);
      request.onerror = () => finish(request.error || Error("History database open failed"));
      request.onblocked = () => finish(Error("History upgrade blocked by another extension view"));
    });
    if (generation !== this.generation) { db.close(); throw Error("History opening cancelled"); }
    this.db = db;
    db.onversionchange = () => { if (this.db === db) this.close(); else db.close(); };
    const rows = [];
    let loadError = null;
    try {
      await this.transaction("readonly", tx => {
        for (const bucket of VestLensCore.History.buckets) {
          // Bulk-read a bounded range, avoiding one callback per week-old bucket.
          const range = IDBKeyRange.bound(now - bucket.retention - bucket.seconds, now + VestLensCore.SOURCE_CLOCK_TOLERANCE_SECONDS);
          const limit = bucket.limit * this.restoreMultiplier;
          const request = tx.objectStore(bucket.store).index("at").getAll(range, limit + 1);
          request.onsuccess = () => {
            if (request.result.length > limit) {
              loadError = Error("Saved history exceeds the bounded restore limit");
              tx.abort();
              return;
            }
            for (const row of request.result) rows.push({...row,
              resolution_seconds: row.resolution_seconds === undefined || row.resolution_seconds === bucket.seconds ? bucket.seconds : 0});
          };
        }
      }, Math.max(this.timeoutMs, 10000));
      return rows.sort((a, b) => a.at - b.at);
    } catch (error) { this.close(); throw loadError || error; }
  }

  async save(history, now) {
    if (!this.db) throw Error("History database unavailable");
    const keys = [...history.dirty];
    const rows = keys.map(key => history.rows.get(key)).filter(Boolean).map(row => structuredClone(row));
    // A new observation during the transaction re-adds its revision to dirty.
    keys.forEach(key => history.dirty.delete(key));
    try {
      await this.transaction("readwrite", tx => {
        for (const bucket of VestLensCore.History.buckets) {
          const bars = tx.objectStore(bucket.store);
          for (const row of rows) if ((row.resolution_seconds ?? 15) === bucket.seconds) bars.put(row);
          // Bounded cleanup also recovers after a long browser shutdown without
          // timing out and rolling back every new save in a large delete cursor.
          const request = bars.index("at").getAllKeys(IDBKeyRange.upperBound(now - bucket.retention - bucket.seconds, true), 1000);
          request.onsuccess = () => { for (const key of request.result) bars.delete(key); };
        }
      });
    } catch (error) { keys.forEach(key => history.dirty.add(key)); throw error; }
  }
};
if (typeof module !== "undefined") module.exports = globalThis.VestLensStore;
