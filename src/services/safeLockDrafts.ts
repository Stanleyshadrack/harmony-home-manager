/** In-memory layout drafts only. Never persist arbitrary form fields or financial/identity data. */
export type PropertyLayoutDraft={propertyType:'apartment'|'house'|'commercial'|'mixed';unitCapacity:number|null};
export type UnitLayoutDraft={unitType:'studio'|'one_bedroom'|'two_bedroom'|'three_bedroom'|'penthouse';bedrooms:number;bathrooms:number;unitFloor:number|null};
type LayoutDrafts={'property-layout':PropertyLayoutDraft;'unit-layout':UnitLayoutDraft};
export type LayoutKind=keyof LayoutDrafts;
const drafts=new Map<LayoutKind,{owner:string;path:string;expires:number;value:PropertyLayoutDraft|UnitLayoutDraft}>();
const TTL=15*60_000;
function whole(value:unknown,min:number,max:number):number|null{
 const n=typeof value==='number'?value:typeof value==='string'&&value.trim()!==''?Number(value):NaN;
 return Number.isInteger(n)&&n>=min&&n<=max?n:null;
}
export function sanitizeLayoutDraft<K extends LayoutKind>(kind:K,input:unknown):LayoutDrafts[K]|null{
 if(!input||typeof input!=='object')return null;
 const v=input as Record<string,unknown>;
 if(kind==='property-layout'){
   if(typeof v.propertyType!=='string'||!['apartment','house','commercial','mixed'].includes(v.propertyType))return null;
   return {propertyType:v.propertyType as PropertyLayoutDraft['propertyType'],unitCapacity:whole(v.unitCapacity,1,2147483647)} as LayoutDrafts[K];
 }
 if(typeof v.unitType!=='string'||!['studio','one_bedroom','two_bedroom','three_bedroom','penthouse'].includes(v.unitType))return null;
 const bedrooms=whole(v.bedrooms,0,1000),bathrooms=whole(v.bathrooms,1,1000);
 if(bedrooms===null||bathrooms===null)return null;
 return {unitType:v.unitType as UnitLayoutDraft['unitType'],bedrooms,bathrooms,unitFloor:whole(v.unitFloor,-2147483648,2147483647)} as LayoutDrafts[K];
}
export function saveSafeDraft<K extends LayoutKind>(kind:K,owner:string,path:string,input:unknown){
 const value=sanitizeLayoutDraft(kind,input);if(!value)return;
 const expires=Date.now()+TTL;drafts.set(kind,{owner,path,expires,value});
 if(typeof window!=='undefined')window.setTimeout(()=>{if(drafts.get(kind)?.expires===expires)drafts.delete(kind);},TTL);
}
export function readSafeDraft<K extends LayoutKind>(kind:K,owner:string,path:string):LayoutDrafts[K]|null{
 const d=drafts.get(kind);
 if(!d)return null;
 if(d.expires<=Date.now()){drafts.delete(kind);return null;}
 return d.owner===owner&&d.path===path?d.value as LayoutDrafts[K]:null;
}
export function discardSafeDraft(kind:LayoutKind,owner:string){if(drafts.get(kind)?.owner===owner)drafts.delete(kind);}
export function clearSafeDrafts(){drafts.clear();}
if(typeof window!=='undefined')window.addEventListener('apartment:discard-lock-drafts',clearSafeDrafts);
