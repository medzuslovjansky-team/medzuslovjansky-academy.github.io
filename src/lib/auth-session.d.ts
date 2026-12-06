export type AuthSessionLike={access_token:string;refresh_token:string;expires_at?:number;expires_in?:number;user:{id:string}};
export type StorageLike=Pick<Storage,"getItem"|"setItem"|"removeItem">;
export function readAuthSession<T extends AuthSessionLike=AuthSessionLike>(options:{persistentStorage:StorageLike;tabStorage:StorageLike;storageKey:string}):T|null;
export function writeAuthSession<T extends AuthSessionLike>(session:T|null,options:{persistentStorage:StorageLike;tabStorage:StorageLike;storageKey:string},now?:number):T|null;
