import { useSyncExternalStore } from 'react';
import { DESKTOP_MEDIA_QUERY } from '@/utils/sidebarPreferences';

function subscribe(onChange: () => void) {
 const media = window.matchMedia(DESKTOP_MEDIA_QUERY);
 media.addEventListener('change', onChange);
 return () => media.removeEventListener('change', onChange);
}
function getSnapshot() {
 return !window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}
// Match Tailwind's md breakpoint, not content width or a delayed resize effect.
export function useIsMobile() {
 return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
