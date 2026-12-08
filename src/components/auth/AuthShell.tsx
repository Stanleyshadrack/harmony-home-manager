import type {ReactNode} from 'react';
import {Building2,ShieldCheck,KeyRound,CheckCircle2} from 'lucide-react';
import {ThemeSwitcher} from '@/components/ThemeSwitcher';
import {LanguageSwitcher} from '@/components/LanguageSwitcher';
export function HarmonyBrand({className=''}:{className?:string}){
 return <div className={'flex min-w-0 items-center gap-3 '+className}><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm"><Building2 className="h-6 w-6" aria-hidden="true"/></span><span className="min-w-0"><span className="block text-lg font-semibold tracking-tight leading-tight">Harmony</span><span className="block text-xs font-medium opacity-80">Property Manager</span></span></div>;
}
export function AuthShell({children,wide=false}:{children:ReactNode;wide?:boolean}){
 return <main className="flex min-h-[100dvh] w-full bg-background">
  <aside className="relative hidden w-[42%] shrink-0 overflow-hidden bg-slate-950 text-white lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-14">
   <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(45,212,191,.25),transparent_52%),radial-gradient(ellipse_at_bottom_left,rgba(20,184,166,.15),transparent_55%)]"/>
   <div className="relative"><HarmonyBrand/></div>
   <div className="relative max-w-md space-y-6"><p className="text-xs font-semibold uppercase tracking-[.2em] text-teal-300">Your property workspace</p><h1 className="text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">Property management, made simple.</h1><p className="text-base leading-relaxed text-slate-300">Manage properties, tenants and daily operations in one secure workspace.</p>
   <div className="grid gap-3 pt-2 text-sm text-slate-200"><span className="flex items-center gap-3"><ShieldCheck className="h-5 w-5 text-teal-300"/> Secure account access</span><span className="flex items-center gap-3"><CheckCircle2 className="h-5 w-5 text-teal-300"/> A consistent experience across devices</span><span className="flex items-center gap-3"><KeyRound className="h-5 w-5 text-teal-300"/> Convenient sign-in options</span></div></div>
   <p className="relative text-xs text-slate-400">© {new Date().getFullYear()} Harmony Property Manager</p>
  </aside>
  <section className="flex min-w-0 flex-1 flex-col"><header className="flex min-h-16 flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6"><div className="lg:hidden"><HarmonyBrand/></div><div className="ml-auto flex shrink-0 items-center gap-1"><LanguageSwitcher/><ThemeSwitcher/></div></header>
  <div className="flex flex-1 items-center justify-center px-4 pb-6 pt-3 sm:px-6 lg:px-10"><div className={'w-full min-w-0 space-y-5 '+(wide?'max-w-lg':'max-w-md')}>{children}</div></div>
  <footer className="flex items-center justify-center gap-2 px-4 pb-5 text-center text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4 shrink-0"/> Secure access to Harmony</footer></section>
 </main>;
}
