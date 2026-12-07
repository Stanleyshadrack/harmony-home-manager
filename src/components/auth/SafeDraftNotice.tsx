import {FileClock} from 'lucide-react';
import {Button} from '@/components/ui/button';
export function SafeDraftNotice({onRestore,onDiscard}:{onRestore:()=>void;onDiscard:()=>void}){
 return <div role="status" className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4"><div className="flex items-start gap-3"><FileClock className="mt-0.5 h-5 w-5 shrink-0 text-primary"/><div><p className="text-sm font-medium">Unsaved layout choices available</p><p className="mt-1 text-xs text-muted-foreground">Restore basic layout choices from before the screen locked. Re-enter private details, property selection and financial amounts. Nothing is submitted automatically.</p></div></div><div className="flex flex-wrap gap-2"><Button size="sm" type="button" variant="outline" onClick={onRestore}>Restore choices</Button><Button size="sm" type="button" variant="ghost" onClick={onDiscard}>Discard</Button></div></div>;
}
