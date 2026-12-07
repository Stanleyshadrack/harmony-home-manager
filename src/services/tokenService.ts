// Remember me controls browser persistence, not server token lifetime or MFA.
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}
const ACCESS_TOKEN_KEY = "accessToken";
const REFRESH_TOKEN_KEY = "refreshToken";
const ACTIVE_EMAIL_KEY = "apartment:active-email";
const TAB_ONLY_KEY = "apartment:tab-only-auth";

function tabOnly(): boolean {
  return window.sessionStorage.getItem(TAB_ONLY_KEY)==="true" ||
    window.sessionStorage.getItem(ACCESS_TOKEN_KEY)!==null;
}
function selectedStorage(): Storage {
  return tabOnly()?window.sessionStorage:window.localStorage;
}
function removeCredentials(store:Storage){
  store.removeItem(ACCESS_TOKEN_KEY);
  store.removeItem(REFRESH_TOKEN_KEY);
  store.removeItem(ACTIVE_EMAIL_KEY);
}
function writeTokens(store:Storage,tokens:AuthTokens){
  if(!tokens.accessToken||!tokens.refreshToken)throw new Error("Missing authentication tokens");
  store.setItem(REFRESH_TOKEN_KEY,tokens.refreshToken);
  store.setItem(ACCESS_TOKEN_KEY,tokens.accessToken);
}
export const tokenService = {
  /** Explicit, successfully authenticated login. Unchecked is tab-session storage. */
  setTokens(tokens:AuthTokens,rememberMe=false):void {
    if(typeof window==="undefined")return;
    if(!tokens.accessToken||!tokens.refreshToken)throw new Error("Missing authentication tokens");
    // Never leave an old persistent pair available as a fallback after a new login.
    window.sessionStorage.setItem(TAB_ONLY_KEY,"true");
    try{
      removeCredentials(window.sessionStorage);
      removeCredentials(window.localStorage);
      const store=rememberMe?window.localStorage:window.sessionStorage;
      writeTokens(store,tokens);
      if(rememberMe)window.sessionStorage.removeItem(TAB_ONLY_KEY);
    }catch(error){
      removeCredentials(window.sessionStorage);
      removeCredentials(window.localStorage);
      throw error;
    }
  },
  /** Refresh must not change the persistence selected at sign-in. */
  rotateTokens(tokens:AuthTokens,expectedRefreshToken:string):boolean {
    if(typeof window==="undefined")return false;
    const store=selectedStorage();
    if(store.getItem(REFRESH_TOKEN_KEY)!==expectedRefreshToken||!store.getItem(ACCESS_TOKEN_KEY))return false;
    writeTokens(store,tokens);
    return true;
  },
  isTabOnly():boolean {
    return typeof window!=="undefined"&&tabOnly();
  },
  getAccessToken():string|null {
    return typeof window==="undefined"?null:selectedStorage().getItem(ACCESS_TOKEN_KEY);
  },
  getRefreshToken():string|null {
    return typeof window==="undefined"?null:selectedStorage().getItem(REFRESH_TOKEN_KEY);
  },
  setActiveEmail(email:string):void {
    if(typeof window!=="undefined")selectedStorage().setItem(ACTIVE_EMAIL_KEY,email);
  },
  getActiveEmail():string|null {
    return typeof window==="undefined"?null:selectedStorage().getItem(ACTIVE_EMAIL_KEY);
  },
  /** Isolate a stale tab from another account's newly stored persistent session. */
  detachTab():void {
    if(typeof window==="undefined")return;
    removeCredentials(window.sessionStorage);
    window.sessionStorage.setItem(TAB_ONLY_KEY,"true");
  },
  clearTokens():void {
    if(typeof window==="undefined")return;
    // A tab-only session must not clear an unrelated persistent login created later.
    if(!tabOnly())removeCredentials(window.localStorage);
    this.detachTab();
  },
  getAuthHeader():string|null {
    const token=this.getAccessToken();
    return token?`Bearer ${token}`:null;
  },
};
