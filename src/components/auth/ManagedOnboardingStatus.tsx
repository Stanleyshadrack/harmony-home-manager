"use client";
import {useEffect,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Card,CardContent} from '@/components/ui/card';
import {CheckCircle,Clock,ShieldCheck} from 'lucide-react';
import {onboardingSecurity,type ApplicationState} from '@/lib/managedOnboarding';

export function ManagedOnboardingStatus({token,initialState,codes,onClearCodes,onLogin}:{
 token:string;initialState:ApplicationState;codes:string[];onClearCodes:()=>void;onLogin:()=>void;
}){
 const [state,setState]=useState(initialState);
 const [unavailable,setUnavailable]=useState(false);
 const [saved,setSaved]=useState(false);
 useEffect(()=>{
  let cancelled=false;
  async function refresh(){
   try{const result=await onboardingSecurity.status(token);if(!cancelled){setState(result.state);setUnavailable(false);}}
   catch{if(!cancelled)setUnavailable(true);}
  }
  void refresh();
  const timer=setInterval(()=>void refresh(),15000);
  return ()=>{cancelled=true;clearInterval(timer);};
 },[token]);
 const messages:Record<ApplicationState,string>={
  UNSUBMITTED:'This private status link is no longer available. Contact your administrator.',
  PENDING:'Your application has been submitted. Management is reviewing your details.',
  AWAITING_LEASE:'Your profile has been approved. Sign-in will become available after the required document and lease approvals.',
  READY:'Your account is approved and ready. Sign in using the password and security method you already set up.',
  REJECTED:'Your application was rejected. Contact management for assistance.',
  INACTIVE:'Your account is not currently available for sign-in. Contact management.',
 };
 return <div className="min-h-screen flex items-center justify-center p-4"><Card className="w-full max-w-md"><CardContent className="p-6 space-y-5">
  <div className="text-center space-y-2">{state==='READY'?<CheckCircle className="mx-auto h-10 w-10 text-success"/>:<Clock className="mx-auto h-10 w-10 text-primary"/>}
   <h2 className="text-xl font-semibold">{state==='READY'?'Account ready for sign-in':state==='REJECTED'?'Application rejected':'Application status'}</h2>
   <p role="status" className="text-sm text-muted-foreground">{messages[state]}</p></div>
  {codes.length>0&&!saved&&<div className="space-y-3 rounded-md border p-3">
   <h3 className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4"/>Save your recovery codes</h3>
   <p className="text-xs text-muted-foreground">These are shown only once. Save them securely in a password manager. Each code can be used only once with your password if you lose your security device. Never send them to your administrator.</p>
   <div className="grid gap-1 font-mono text-xs select-all break-all">{codes.map(code=><div key={code}>{code}</div>)}</div>
   <Button variant="outline" className="w-full" onClick={()=>{setSaved(true);onClearCodes();}}>I have saved my recovery codes</Button>
  </div>}
  {unavailable&&<p className="text-sm text-muted-foreground">Status temporarily unavailable. This page will retry automatically.</p>}
  <p className="text-xs text-muted-foreground">Keep the original private invitation link. It can show status for up to 30 days after submission. It cannot sign you in or change your credentials. This page checks for updates while it is open.</p>
  {state==='READY'&&<Button disabled={codes.length>0&&!saved} className="w-full" onClick={onLogin}>Sign in to your account</Button>}
  {state==='UNSUBMITTED'&&<Button variant="outline" className="w-full" onClick={onLogin}>Go to managed sign-in</Button>}
 </CardContent></Card></div>;
}
