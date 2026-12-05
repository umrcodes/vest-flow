const {test}=require('node:test');
const assert=require('node:assert/strict');
global.VestLensCore=require('../extension/engine.js');
const Store=require('../extension/store.js');

test('database restore includes the same bounded exchange-clock lead as the engine',async()=>{
  const ranges=[];global.IDBKeyRange={bound:(low,high)=>{ranges.push([low,high]);return {};}};
  global.indexedDB={open(){const request={};queueMicrotask(()=>{request.result={close(){}};request.onsuccess();});return request;}};
  const store=new Store();
  store.transaction=async(_mode,work)=>{work({objectStore:()=>({index:()=>({getAll:()=>({})})})});};
  await store.open(999.8);
  assert.ok(ranges.every(([,upper])=>upper>=1000.8));
  assert.deepEqual(ranges.map(([low])=>low),[999.8-259200-15,999.8-3600-5]);store.close();
});

test('a pending database open has a deadline and a late connection is closed',async()=>{
  let request;global.indexedDB={open(){request={};return request;}};
  const store=new Store(15);await assert.rejects(store.open(100),/open timed out/);
  let closed=0;request.result={close(){closed++;}};request.onsuccess();
  assert.equal(closed,1);assert.equal(store.db,null);
});

test('a blocked open can be retried and cancellation rejects late successful opening',async()=>{
  const requests=[];global.indexedDB={open(){const r={};requests.push(r);return r;}};
  const store=new Store(100),blocked=store.open(100);requests[0].onblocked();await assert.rejects(blocked,/blocked/);
  const retry=store.open(101);store.close();let closed=0;
  requests[1].result={close(){closed++;}};requests[1].onsuccess();await assert.rejects(retry,/cancelled/);
  assert.equal(closed,1);assert.equal(store.db,null);
});

test('a hung write aborts, closes storage and restores dirty revisions',async()=>{
  const store=new Store(15);let aborted=0,closed=0;
  const tx={abort(){aborted++;},objectStore:()=>({put(){},index:()=>({getAllKeys:()=>({})})})};
  store.db={transaction:()=>tx,close(){closed++;}};global.IDBKeyRange={upperBound:()=>({})};
  const history={dirty:new Set(['ref|90']),rows:new Map([['ref|90',{contract:'ref',at:90}]])};
  await assert.rejects(store.save(history,100),/transaction timed out/);
  assert.deepEqual([...history.dirty],['ref|90']);assert.equal(aborted,1);assert.equal(closed,1);assert.equal(store.db,null);
});

test('a successful write leaves observations appended during commit dirty',async()=>{
  const store=new Store(100),written=[];
  const tx={objectStore:()=>({put:r=>written.push(r),index:()=>({getAllKeys:()=>({})})})};
  store.db={transaction:()=>tx};global.IDBKeyRange={upperBound:()=>({})};
  const history={dirty:new Set(['ref|90']),rows:new Map([['ref|90',{contract:'ref',at:90,count:1}]])};
  const saving=store.save(history,100);history.rows.get('ref|90').count=2;history.dirty.add('ref|90');tx.oncomplete();await saving;
  assert.equal(written[0].count,1);assert.equal(history.rows.get('ref|90').count,2);assert.ok(history.dirty.has('ref|90'));
});

test('an aborted write is rejected and its revisions remain retryable',async()=>{
  const store=new Store(100),tx={objectStore:()=>({put(){},index:()=>({getAllKeys:()=>({})})})};
  store.db={transaction:()=>tx};global.IDBKeyRange={upperBound:()=>({})};
  const history={dirty:new Set(['ref|90']),rows:new Map([['ref|90',{contract:'ref',at:90}]])};
  const saving=store.save(history,100);tx.onabort();await assert.rejects(saving,/aborted/);assert.ok(history.dirty.has('ref|90'));
});
