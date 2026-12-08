import {useEffect,useRef,useState} from 'react';
import {useLocation} from 'react-router-dom';
import {SESSION_LOCK_CAPTURE_EVENT} from '@/services/sessionLock';
import {readSafeDraft,saveSafeDraft,discardSafeDraft,type LayoutKind} from '@/services/safeLockDrafts';
/** Form-specific allowlisted layout fields only; capture before the locked UI unmounts. */
export function useSafeLockDraft<K extends LayoutKind>(kind:K,owner:string|undefined,open:boolean,capture:()=>unknown){
 const location=useLocation();const latest=useRef(capture);latest.current=capture;
 const [available,setAvailable]=useState(false);
 useEffect(()=>{
   setAvailable(!!(open&&owner&&readSafeDraft(kind,owner,location.pathname)));
   if(!open||!owner)return;
   const onCapture=(event:Event)=>{
     const d=(event as CustomEvent<{accountId:string;path:string}>).detail;
     if(d?.accountId!==owner||d.path!==location.pathname)return;
     const value=latest.current();if(value!=null)saveSafeDraft(kind,owner,location.pathname,value);
   };
   window.addEventListener(SESSION_LOCK_CAPTURE_EVENT,onCapture);
   return()=>window.removeEventListener(SESSION_LOCK_CAPTURE_EVENT,onCapture);
 },[kind,owner,open,location.pathname]);
 const discard=()=>{if(owner)discardSafeDraft(kind,owner);setAvailable(false);};
 const restore=()=>{const value=owner?readSafeDraft(kind,owner,location.pathname):null;discard();return value;};
 return {available,restore,discard};
}
