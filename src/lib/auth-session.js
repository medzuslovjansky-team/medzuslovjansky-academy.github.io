function safeGet(storage,key){try{return storage?.getItem(key)??null}catch{return null}}
function safeSet(storage,key,value){try{storage?.setItem(key,value);return true}catch{return false}}
function safeRemove(storage,key){try{storage?.removeItem(key)}catch{}}
function parseAuthSession(value){if(!value)return null;try{const session=JSON.parse(value);return session?.access_token&&session?.refresh_token&&session?.user?.id?session:null}catch{return null}}
export function readAuthSession({persistentStorage,tabStorage,storageKey}){
 const persistentValue=safeGet(persistentStorage,storageKey),persistentSession=parseAuthSession(persistentValue);
 if(persistentSession){safeRemove(tabStorage,storageKey);return persistentSession}
 if(persistentValue!==null)safeRemove(persistentStorage,storageKey);
 const tabValue=safeGet(tabStorage,storageKey),tabSession=parseAuthSession(tabValue);
 if(!tabSession){if(tabValue!==null)safeRemove(tabStorage,storageKey);return null}
 if(safeSet(persistentStorage,storageKey,tabValue))safeRemove(tabStorage,storageKey);
 return tabSession;
}
export function writeAuthSession(session,{persistentStorage,tabStorage,storageKey},now=Date.now()){
 if(!session){safeRemove(persistentStorage,storageKey);safeRemove(tabStorage,storageKey);return null}
 const normalized={...session,expires_at:session.expires_at??(now/1000+(session.expires_in??3600))},serialized=JSON.stringify(normalized);
 if(safeSet(persistentStorage,storageKey,serialized))safeRemove(tabStorage,storageKey);else safeSet(tabStorage,storageKey,serialized);
 return normalized;
}

export function accountPresentation(user) {
 const email=typeof user?.email==='string'?user.email.trim():'';
 return {
  label:user?.id?'Аккаунт':'Войти',
  initials:email?Array.from(email.slice(0,2)).join('').toLocaleUpperCase('ru'):'IS',
  title:email||'Локальный профиль'
 };
}
