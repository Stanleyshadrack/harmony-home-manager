"use client";

import { Fingerprint, Loader2, ShieldCheck, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type PasskeySetupPhase = "ready" | "device" | "submitting";

export function PasskeySetupDialog({open, identity, phase, error, onClose, onContinue, onAuthenticator}:{
  open:boolean;
  identity:string;
  phase:PasskeySetupPhase;
  error:string;
  onClose:()=>void;
  onContinue:()=>void;
  onAuthenticator:()=>void;
}) {
  const busy=phase!=="ready";
  return (
    <Dialog open={open} onOpenChange={value=>{if(!value&&!busy)onClose();}}>
      <DialogContent
        className={`w-[calc(100%-2rem)] max-w-md rounded-xl max-h-[90dvh] overflow-y-auto ${busy?"[&>button:last-child]:hidden":""}`}
        onEscapeKeyDown={event=>{if(busy)event.preventDefault();}}
        onInteractOutside={event=>{if(busy)event.preventDefault();}}
      >
        <DialogHeader className="space-y-3 text-center sm:text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Fingerprint className="h-8 w-8" aria-hidden="true"/>
          </div>
          <DialogTitle>Create your passkey</DialogTitle>
          <DialogDescription>
            Secure your Harmony Property Manager account with your device.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-lg border bg-muted/40 p-3 text-center">
            <p className="text-xs text-muted-foreground">Your system identity</p>
            <p className="mt-1 break-all text-sm font-medium">{identity}</p>
          </div>
          <div className="flex items-start gap-3 text-sm">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/>
            <div>
              <p className="font-medium">Use your trusted device</p>
              <p className="text-muted-foreground">Your browser or password manager will open a secure prompt. Follow its instructions to create the passkey using a fingerprint, face recognition, device PIN or security key.</p>
            </div>
          </div>
          <div className="flex items-start gap-3 text-sm">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/>
            <div>
              <p className="font-medium">Your information stays private</p>
              <p className="text-muted-foreground">Harmony does not receive your biometrics or device PIN. Your account remains disabled until the required approvals are complete.</p>
            </div>
          </div>
          {busy&&<div role="status" aria-live="polite" className="flex items-center gap-3 rounded-lg border bg-muted/40 p-3 text-sm">
            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary" aria-hidden="true"/>
            <div>
              <p className="font-medium">{phase==="device"?"Waiting for your device":"Verifying and submitting"}</p>
              <p className="text-xs text-muted-foreground">{phase==="device"?"Complete or cancel the secure prompt on your device.":"Your passkey is being verified and your application submitted."}</p>
            </div>
          </div>}
          {error&&<p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter className="gap-2 sm:space-x-0">
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button type="button" disabled={busy} onClick={onContinue}>
            {busy?<Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true"/>:null}
            {busy?"Please complete verification":error?"Try again":"Continue securely"}
          </Button>
        </DialogFooter>
        <Button type="button" variant="ghost" disabled={busy} onClick={onAuthenticator} className="h-auto whitespace-normal text-sm text-muted-foreground">
          Use an authenticator app instead
        </Button>
      </DialogContent>
    </Dialog>
  );
}
