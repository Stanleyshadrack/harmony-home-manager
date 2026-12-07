export const SIDEBAR_COOKIE_NAME = 'sidebar:state';
export const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
export const DESKTOP_MEDIA_QUERY = '(min-width: 768px)';

export function readSidebarPreference(cookie: string, fallback = true): boolean {
 const value = cookie.split(';').map(part => part.trim()).find(part => part.startsWith(SIDEBAR_COOKIE_NAME + '='))?.slice(SIDEBAR_COOKIE_NAME.length + 1);
 return value === 'true' ? true : value === 'false' ? false : fallback;
}
export function sidebarPreferenceCookie(open: boolean): string {
 return SIDEBAR_COOKIE_NAME + '=' + open + '; path=/; max-age=' + SIDEBAR_COOKIE_MAX_AGE + '; SameSite=Lax';
}
