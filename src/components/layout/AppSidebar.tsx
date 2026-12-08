import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { NavLink } from '@/components/NavLink';
import { useAuth, UserRole } from '@/contexts/AuthContext';
import { useSubscriptionFeatures,featureForPath } from '@/hooks/useSubscriptionFeatures';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useProtectedMedia } from '@/hooks/useProtectedMedia';
import {
  Building2,
  LayoutDashboard,
  Home,
  Users,
  CreditCard,
  Wrench,
  MessageSquare,
  BarChart3,
  Settings,
  HelpCircle,
  LogOut,
  LockKeyhole,
  Bell,
  Shield,
  ChevronUp,
  ChevronDown,
  Gauge,
  ClipboardList,
  ShieldCheck,
  UsersRound,
  History,
  LogIn,
  ArrowRightLeft,
  CalendarClock,
  ClipboardCheck,
  Receipt,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { lockSession } from '@/services/sessionLock';
import { LucideIcon } from 'lucide-react';
import { getRoleModuleLabel } from '@/lib/roleModuleLabels';
import { identityPoolEnabled } from '@/lib/identityPool';
import { useEmployeeAccess } from '@/lib/employeeAccess';

interface NavItem {
  url: string;
  icon: LucideIcon;
  roles: UserRole[];
}
interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}
const managers: UserRole[] = ['super_admin','landlord'];
const all: UserRole[] = ['super_admin','landlord','employee','tenant'];
const navigationGroups: NavGroup[] = [
  {id:'overview',label:'navigation.groups.overview',items:[
    {url:'/dashboard',icon:LayoutDashboard,roles:managers},
    {url:'/employee-portal',icon:LayoutDashboard,roles:['employee']},
    {url:'/tenant-portal',icon:LayoutDashboard,roles:['tenant']},
  ]},
  {id:'property',label:'navigation.groups.property',items:[
    {url:'/properties',icon:Building2,roles:managers},
    {url:'/assigned-properties',icon:Building2,roles:['employee']},
    {url:'/units',icon:Home,roles:managers},
    {url:'/tenants',icon:Users,roles:managers},
    {url:'/employees',icon:UsersRound,roles:managers},
  ]},
  {id:'movements',label:'navigation.groups.movements',items:[
    {url:'/movements/move-in',icon:LogIn,roles:['super_admin','landlord','tenant']},
    {url:'/movements/move-out',icon:LogOut,roles:['super_admin','landlord','tenant']},
    {url:'/movements/transfers',icon:ArrowRightLeft,roles:['super_admin','landlord','tenant']},
    {url:'/movements/renewals',icon:CalendarClock,roles:['super_admin','landlord','tenant']},
    {url:'/movements/inspections',icon:ClipboardCheck,roles:['super_admin','landlord','employee']},
    {url:'/movements/history',icon:History,roles:['super_admin','landlord','tenant']},
  ]},
  {id:'finance',label:'navigation.groups.finance',items:[
    {url:'/billing',icon:CreditCard,roles:managers},
    ...(process.env.NEXT_PUBLIC_FINANCE_EXPENSES_ENABLED==='true'?[{url:'/expenses',icon:Receipt,roles:['landlord'] as UserRole[]}]:[]),
    ...(process.env.NEXT_PUBLIC_FINANCE_EXPENSES_ENABLED==='true'&&process.env.NEXT_PUBLIC_FINANCE_OVERSIGHT_ENABLED==='true'?[{url:'/finance-oversight/expenses',icon:Receipt,roles:['super_admin'] as UserRole[]},{url:'/finance-oversight/payment-centre',icon:CreditCard,roles:['super_admin'] as UserRole[]}]:[]),
    ...(process.env.NEXT_PUBLIC_FINANCE_EXPENSES_ENABLED==='true'&&process.env.NEXT_PUBLIC_FINANCE_PAYMENT_PLANS_ENABLED==='true'?[{url:'/payment-centre',icon:CreditCard,roles:['landlord'] as UserRole[]}]:[]),
    {url:'/subscription-plans',icon:CreditCard,roles:['landlord']},
  ]},
  {id:'water',label:'navigation.groups.water',items:[
    {url:'/water-workflow',icon:ClipboardList,roles:['super_admin','landlord','employee']},
    {url:'/water-meters',icon:Gauge,roles:managers},
    {url:'/water-data',icon:BarChart3,roles:managers},
  ]},
  {id:'operations',label:'navigation.groups.operations',items:[
    {url:'/maintenance',icon:Wrench,roles:['super_admin','landlord','employee']},
  ]},
  {id:'communication',label:'navigation.groups.communication',items:[
    {url:'/messages',icon:MessageSquare,roles:all},
    {url:'/notifications',icon:Bell,roles:managers},
  ]},
  {id:'reports',label:'navigation.groups.reports',items:[
    {url:'/reports',icon:BarChart3,roles:managers},
  ]},
  {id:'administration',label:'navigation.groups.administration',items:[
    {url:'/admin-portal',icon:ShieldCheck,roles:['super_admin']},
    ...(identityPoolEnabled?[{url:'/identity-management',icon:ShieldCheck,roles:managers}]:[]),
    {url:'/audit-logs',icon:Shield,roles:managers},
    {url:'/notification-logs',icon:History,roles:managers},
  ]},
  {id:'account',label:'navigation.groups.account',items:[
    {url:'/settings',icon:Settings,roles:all},
    {url:'/help',icon:HelpCircle,roles:all},
  ]},
];
function matchesRoute(path:string,url:string){
  return path===url||path.startsWith(url+'/');
}
function loadCollapsedGroups(key:string):string[]{
  try{
    const stored:unknown=JSON.parse(localStorage.getItem(key)??'[]');
    return Array.isArray(stored)?stored.filter((id):id is string=>typeof id==='string'&&navigationGroups.some(group=>group.id===id)):[];
  }catch{return [];}
}

export function AppSidebar() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const features=useSubscriptionFeatures();
  const {allowed}=useEmployeeAccess();
  const avatarSrc = useProtectedMedia(user?.avatarUrl);
  const { state, isMobile, setOpenMobile } = useSidebar();
  const location = useLocation();
  const collapsed = !isMobile && state === 'collapsed';
  const userRole = user?.role || 'tenant';

  // The shared desktop/mobile menu uses the existing role and feature gates.
  const visibleGroups=navigationGroups.map(group=>({
    ...group,
    items:group.items.filter(item=>(!featureForPath(item.url)||features.allowed(featureForPath(item.url)!))&&item.roles.includes(userRole)&&(item.url!=='/maintenance'||allowed('MAINTENANCE_WORK'))&&(!user?.settlementOnly||item.url==='/movements/history')),
  })).filter(group=>group.items.length>0);
  const activeGroup=visibleGroups.find(group=>group.items.some(item=>matchesRoute(location.pathname,item.url)))?.id;
  const storageKey='propmanager.navigation.groups.v1:'+userRole+':'+(user?.id??'anonymous');
  const [preferences,setPreferences]=useState<{key:string;closed:string[]}>({key:'',closed:[]});
  useEffect(()=>{
    // On every navigation, restore group preferences and reveal the current page.
    const closed=loadCollapsedGroups(storageKey).filter(id=>id!==activeGroup);
    setPreferences({key:storageKey,closed});
  },[storageKey,location.pathname,activeGroup]);
  const closed=preferences.key===storageKey?preferences.closed:[];
  function toggleGroup(id:string){
    const next=closed.includes(id)?closed.filter(value=>value!==id):[...closed,id];
    setPreferences({key:storageKey,closed:next});
    try{localStorage.setItem(storageKey,JSON.stringify(next));}catch{/* Storage may be disabled. */}
  }
  const roleName=t('navigation.roles.'+userRole);

  const handleLogout = async () => {
    setOpenMobile(false);
    await logout();
    toast.success(t('auth.logoutSuccess'));
  };

  const getInitials = () => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();
    }
    return user?.email?.[0].toUpperCase() || 'U';
  };

  const getRoleBadgeColor = () => {
    switch (userRole) {
      case 'super_admin':
        return 'bg-destructive/20 text-destructive';
      case 'landlord':
        return 'bg-primary/20 text-primary';
      case 'employee':
        return 'bg-warning/20 text-warning';
      case 'tenant':
        return 'bg-info/20 text-info';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border pr-12 md:pr-2">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
            <Building2 className="h-4 w-4" />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <span className="block truncate font-bold text-lg">{t('common.appName')}</span>
              <span className={`inline-block text-[10px] px-1.5 py-0.5 rounded ${getRoleBadgeColor()}`}>{roleName}</span>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="min-h-0 gap-1 overflow-x-hidden overflow-y-auto overscroll-contain group-data-[collapsible=icon]:overflow-y-auto">
        <nav aria-label={t('navigation.menu')} className="min-w-0 pb-2">
          {visibleGroups.map(group=>{
            const expanded=collapsed||!closed.includes(group.id);
            return (
              <SidebarGroup key={group.id} className="gap-1 px-2 py-1">
                {!collapsed&&(
                  <button type="button" aria-expanded={expanded} aria-controls={'nav-group-'+group.id}
                    onClick={()=>toggleGroup(group.id)}
                    className="flex min-h-11 md:min-h-8 w-full items-center justify-between gap-2 rounded-md px-2 text-left text-xs font-semibold text-sidebar-foreground/75 hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
                    <span className="min-w-0 uppercase tracking-wide">{t(group.label)}</span>
                    <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 transition-transform ${expanded?'':'-rotate-90'}`}/>
                  </button>
                )}
                <SidebarGroupContent id={'nav-group-'+group.id} hidden={!expanded}>
                  <SidebarMenu>
                    {group.items.map(item=>{
                      const label=getRoleModuleLabel(item.url,userRole,item.url.endsWith('/expenses')?'Expenses':item.url.endsWith('/payment-centre')?'Payment Centre':item.url.slice(1));
                      const active=matchesRoute(location.pathname,item.url);
                      return (
                        <SidebarMenuItem key={item.url}>
                          <SidebarMenuButton asChild isActive={active} tooltip={collapsed?label:undefined}
                            className="h-11 md:h-8">
                            <NavLink to={item.url} aria-label={label} aria-current={active?'page':undefined} onClick={()=>setOpenMobile(false)}>
                              <item.icon className="h-4 w-4" aria-hidden="true"/>
                              <span>{label}</span>
                            </NavLink>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            );
          })}
        </nav>
      </SidebarContent>

      <SidebarFooter className="shrink-0 border-t border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                >
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={avatarSrc || undefined} />
                    <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground text-xs">
                      {getInitials()}
                    </AvatarFallback>
                  </Avatar>
                  {!collapsed && (
                    <div className="flex flex-1 flex-col text-left text-sm leading-tight">
                      <span className="truncate font-semibold">
                        {user?.firstName ? `${user.firstName} ${user.lastName}` : user?.email}
                      </span>
                      <span className="truncate text-xs text-sidebar-foreground/70">
                        {user?.role ? roleName : ''}
                      </span>
                    </div>
                  )}
                  {!collapsed && <ChevronUp className="ml-auto h-4 w-4" />}
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                align="start"
                className="w-56"
              >
                <DropdownMenuItem asChild>
                  <NavLink to="/settings" className="cursor-pointer" onClick={() => setOpenMobile(false)}>
                    <Settings className="mr-2 h-4 w-4" />
                    {t('settings.profile')}
                  </NavLink>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => lockSession('manual')} className="cursor-pointer">
                  <LockKeyhole className="mr-2 h-4 w-4" />
                  Lock screen
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleLogout} className="text-destructive cursor-pointer">
                  <LogOut className="mr-2 h-4 w-4" />
                  {t('auth.logout')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
