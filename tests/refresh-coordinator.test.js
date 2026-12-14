import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRefreshCoordinator} from '../public/refresh-coordinator.js';
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('serializes overlapping refreshes and commits only a complete newest snapshot',async()=>{
  const requests=[],commits=[],errors=[];let active=0,maxActive=0;
  const refresh=createRefreshCoordinator({load:async()=>{active++;maxActive=Math.max(maxActive,active);const d=deferred();requests.push(d);try{return await d.promise}finally{active--}},commit:x=>commits.push(x),onError:e=>errors.push(e.message)});
  const first=refresh.request();await tick();const second=refresh.request();refresh.request();assert.equal(requests.length,1);
  requests[0].resolve({data:'before mutation',analytics:'old'});await tick();assert.deepEqual(commits,[]);assert.equal(requests.length,2);
  requests[1].resolve({data:'after mutation',analytics:'new'});await Promise.all([first,second]);assert.equal(maxActive,1);assert.deepEqual(commits,[{data:'after mutation',analytics:'new'}]);assert.deepEqual(errors,[]);
});
test('discards obsolete errors but reports a current network failure',async()=>{
  const requests=[],commits=[],errors=[];const refresh=createRefreshCoordinator({load:()=>{const d=deferred();requests.push(d);return d.promise},commit:x=>commits.push(x),onError:e=>errors.push(e.message)});
  const running=refresh.request();await tick();refresh.request();requests[0].reject(new Error('stale failure'));await tick();requests[1].reject(new Error('current failure'));await running;assert.deepEqual(commits,[]);assert.deepEqual(errors,['current failure']);
});
