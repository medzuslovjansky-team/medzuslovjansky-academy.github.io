import test from 'node:test';
import assert from 'node:assert/strict';
import {readAuthSession,writeAuthSession} from '../src/lib/auth-session.js';
class MemoryStorage{#values=new Map();getItem(key){return this.#values.has(key)?this.#values.get(key):null}setItem(key,value){this.#values.set(key,String(value))}removeItem(key){this.#values.delete(key)}}
const key='medzu_supabase_session_v1',makeSession=(overrides={})=>({access_token:'access-token',refresh_token:'refresh-token',expires_in:3600,user:{id:'user-123'},...overrides});
test('sessions survive closing a tab',()=>{const p=new MemoryStorage(),t=new MemoryStorage();writeAuthSession(makeSession(),{persistentStorage:p,tabStorage:t,storageKey:key},1000000);assert.equal(t.getItem(key),null);const restored=readAuthSession({persistentStorage:p,tabStorage:new MemoryStorage(),storageKey:key});assert.equal(restored.user.id,'user-123');assert.equal(restored.refresh_token,'refresh-token')});
test('legacy tab-only sessions migrate to persistent storage',()=>{const p=new MemoryStorage(),t=new MemoryStorage();t.setItem(key,JSON.stringify(makeSession({access_token:'legacy'})));const restored=readAuthSession({persistentStorage:p,tabStorage:t,storageKey:key});assert.equal(restored.access_token,'legacy');assert.equal(JSON.parse(p.getItem(key)).access_token,'legacy');assert.equal(t.getItem(key),null)});
test('persistent session wins over tab-only value',()=>{const p=new MemoryStorage(),t=new MemoryStorage();p.setItem(key,JSON.stringify(makeSession({access_token:'persistent'})));t.setItem(key,JSON.stringify(makeSession({access_token:'temporary'})));assert.equal(readAuthSession({persistentStorage:p,tabStorage:t,storageKey:key}).access_token,'persistent');assert.equal(t.getItem(key),null)});
test('sign out clears both storage locations',()=>{const p=new MemoryStorage(),t=new MemoryStorage();writeAuthSession(makeSession(),{persistentStorage:p,tabStorage:t,storageKey:key});writeAuthSession(null,{persistentStorage:p,tabStorage:t,storageKey:key});assert.equal(p.getItem(key),null);assert.equal(t.getItem(key),null)});
test('tab storage is fallback when persistent storage is blocked',()=>{const p={getItem(){throw Error()},setItem(){throw Error()},removeItem(){throw Error()}},t=new MemoryStorage();writeAuthSession(makeSession(),{persistentStorage:p,tabStorage:t,storageKey:key});assert.equal(JSON.parse(t.getItem(key)).user.id,'user-123')});

import {accountPresentation} from '../src/lib/auth-session.js';
test('account navigation reflects authenticated state',()=>{
 assert.deepEqual(accountPresentation({id:'user-123',email:'student@example.com'}),{
  label:'Аккаунт',initials:'ST',title:'student@example.com'
 });
});
test('account navigation keeps sign-in label for guest state',()=>{
 assert.deepEqual(accountPresentation(null),{label:'Войти',initials:'IS',title:'Локальный профиль'});
});
