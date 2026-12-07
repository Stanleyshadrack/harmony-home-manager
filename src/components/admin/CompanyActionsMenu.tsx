import {Building2,ChartNoAxesCombined,ArrowUpCircle,FileText,Receipt,History,MoreHorizontal,ChevronRight} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {DropdownMenu,DropdownMenuTrigger,DropdownMenuContent,DropdownMenuLabel,DropdownMenuGroup,DropdownMenuItem,DropdownMenuSeparator} from '@/components/ui/dropdown-menu';
import type {PortfolioCompany} from '@/api/service/subscriptionAdministration';
import type {CompanyAdminView} from '@/components/admin/SubscriptionAdministration';

const groups=[
 {label:'Company',items:[
  {view:'details',label:'Company details',description:'Profile and capacity utilization',icon:ChartNoAxesCombined},
 ]},
 {label:'Subscription',items:[
  {view:'actions',label:'Manage subscription',description:'Plans, upgrades and access',icon:ArrowUpCircle},
  {view:'quote',label:'Enterprise quotation',description:'Custom limits and pricing',icon:FileText},
 ]},
 {label:'Finance & audit',items:[
  {view:'invoices',label:'Invoices & payments',description:'Transactions and receipts',icon:Receipt},
  {view:'history',label:'Audit history',description:'Administrative changes',icon:History},
 ]},
] as const;

export function CompanyActionsMenu({company,onSelect}:{company:PortfolioCompany;onSelect:(company:PortfolioCompany,view:CompanyAdminView)=>void}){
 return <DropdownMenu>
  <DropdownMenuTrigger asChild>
   <Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0 rounded-lg border border-border/60 text-muted-foreground hover:text-foreground data-[state=open]:border-primary/40 data-[state=open]:bg-accent data-[state=open]:text-primary sm:h-8 sm:w-8" aria-label={'Actions for '+company.companyName}>
    <MoreHorizontal className="h-5 w-5" aria-hidden="true"/>
   </Button>
  </DropdownMenuTrigger>
  <DropdownMenuContent align="end" side="bottom" sideOffset={8} collisionPadding={12} className="z-[70] w-[19rem] max-w-[calc(100vw-1.5rem)] max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto overscroll-contain rounded-xl border-border/80 bg-popover p-2 shadow-xl">
   <DropdownMenuLabel className="flex items-start gap-3 rounded-lg bg-muted/45 p-3 font-normal">
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Building2 className="h-[18px] w-[18px]" aria-hidden="true"/></span>
    <span className="min-w-0 flex-1">
     <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Company actions</span>
     <span className="mt-0.5 block break-words text-sm font-semibold leading-snug text-foreground">{company.companyName}</span>
     <span className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">#{company.companyId}<Badge variant="outline" className="px-1.5 py-0 text-[10px] font-medium">{company.plan??'Unassigned'}</Badge></span>
    </span>
   </DropdownMenuLabel>
   {groups.map((group,index)=><DropdownMenuGroup key={group.label}>
    {index>0&&<DropdownMenuSeparator className="mx-2 my-1.5 bg-border/60"/>}
    <DropdownMenuLabel className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{group.label}</DropdownMenuLabel>
    {group.items.map(item=><DropdownMenuItem key={item.view} textValue={item.label} onSelect={()=>onSelect(company,item.view)} className="group min-h-12 cursor-pointer gap-2.5 rounded-lg px-2 py-2 focus:bg-accent/80">
     <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border/50 bg-muted/60 text-muted-foreground group-focus:text-primary"><item.icon className="h-4 w-4" aria-hidden="true"/></span>
     <span className="min-w-0 flex-1"><span className="block text-sm font-medium leading-tight">{item.label}</span><span className="mt-0.5 block text-xs leading-tight text-muted-foreground">{item.description}</span></span>
     <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70 group-focus:text-primary" aria-hidden="true"/>
    </DropdownMenuItem>)}
   </DropdownMenuGroup>)}
  </DropdownMenuContent>
 </DropdownMenu>;
}
