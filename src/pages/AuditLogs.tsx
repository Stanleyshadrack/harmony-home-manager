import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ViewModeToggle, useViewMode } from '@/components/ui/view-mode-toggle';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ResponsiveTableView } from '@/components/ui/responsive-table-view';
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import {MoreHorizontal} from 'lucide-react';
import { Download, RefreshCw, Shield } from 'lucide-react';
import { apiRequest } from '@/api/https';
import { useAuth } from '@/contexts/AuthContext';

import { type AuditRecord as LogEntry, actorLabel, actionLabel } from '@/lib/auditRecords';
import './audit-register.css';

export default function AuditLogs() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [mode, setMode] = useViewMode('auditlogs', 'list');
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const load = async (nextPage = 0) => {
    setLoading(true);
    try {
      const response = await apiRequest<null, {
        content: LogEntry[]; number: number; last: boolean
      }>({path:`/api/audit-logs/mine?page=${nextPage}&size=50`, method:'GET'});
      setLogs(prev => nextPage === 0 ? response.content : [...prev, ...response.content]);
      setPage(response.number);
      setHasMore(!response.last);
      setError('');
    } catch(e) {
      if (nextPage === 0) setLogs([]);
      setError(e instanceof Error ? e.message : 'Unable to fetch audit events');
    } finally {setLoading(false);}
  };
  useEffect(() => {if(user?.id) void load();}, [user?.id,user?.role]);

  const filtered = useMemo(() => logs.filter(log => [
    log.action, actionLabel(log.action),log.entityType,log.details ?? '',log.userEmail ?? '',log.username??'',log.displayName??'',log.userRole??'',actorLabel(log),String(log.userId??''),log.ipAddress??''
  ].some(text => text.toLowerCase().includes(search.toLowerCase()))), [logs,search]);

  const exportCsv = () => {
    const escape = (v: unknown) => {
      const raw=String(v??'');
      const safe=/^[\s]*[=+\-@\t\r]/.test(raw)?"'"+raw:raw;
      return '"'+safe.replace(/"/g,'""')+'"';
    };
    const lines = [
      ['Date','Actor type','User ID','Username','Email','Display name','Role','Action','Severity','Entity','Details','IP address'].map(escape).join(','),
      ...filtered.map(l => [l.createdAt,actorLabel(l),l.userId,l.username,l.userEmail,l.displayName,l.userRole,l.action,l.severity,
        l.entityType + (l.entityId == null ? '' : ' #' + l.entityId),l.details,l.ipAddress].map(escape).join(','))
    ];
    const url = URL.createObjectURL(new Blob(['\uFEFF',lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
    const link = document.createElement('a');
    link.href=url;
    link.download='audit-events.csv';
    link.click();
    URL.revokeObjectURL(url);
  };
  return <DashboardLayout title="Audit Logs"
    breadcrumbs={[{label:'Dashboard',href:'/dashboard'}, {label:'Audit Logs'}]}>
    <div className="audit-register min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Recorded system activity</h2>
          <p className="text-sm text-muted-foreground">
            {user?.role === 'super_admin' ? 'Recent persisted events across the system.' : 'Your own recorded events.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void load(0)} disabled={loading}>
            <RefreshCw className="mr-2 h-4 w-4"/>Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={!filtered.length}>
            <Download className="mr-2 h-4 w-4"/>CSV
          </Button>
        </div>
      </div>
      <Card><CardContent className="flex items-center gap-3 p-4">
        <Shield className="h-5 w-5 text-primary"/>
        <span className="text-sm">{loading ? 'Loading audit records…' : `${logs.length} records loaded from the backend`}</span>
      </CardContent></Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input value={search} onChange={e=>setSearch(e.target.value)}
          className="min-w-0 w-full sm:max-w-sm" aria-label="Search audit records" placeholder="Search username, email, action or details…" />
        <ViewModeToggle value={mode} onChange={setMode}/>
      </div>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      {!loading && !error && filtered.length===0 && <p className="text-sm text-muted-foreground">No matching audit events.</p>}
      <Card className="min-w-0"><CardContent className="min-w-0 p-3">
        {mode==='list'&&<p className="mb-2 px-1 text-xs text-muted-foreground">Scroll horizontally to view all audit fields, or switch to Grid view.</p>}
        <ResponsiveTableView mode={mode}>
          <Table>
            <TableHeader><TableRow>
              <TableHead>Date</TableHead><TableHead>Actor</TableHead><TableHead>Username</TableHead><TableHead>Email</TableHead>
              <TableHead>Action</TableHead><TableHead>Severity</TableHead>
              <TableHead>Entity</TableHead><TableHead>Details</TableHead><TableHead>IP address</TableHead><TableHead className="text-right">Actions</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {filtered.map(log=><TableRow key={log.id}>
                <TableCell><div className="audit-value audit-date"><span className="block whitespace-nowrap">{format(new Date(log.createdAt),'MMM d, yyyy')}</span><span className="block text-xs text-muted-foreground whitespace-nowrap">{format(new Date(log.createdAt),'HH:mm')}</span></div></TableCell>
                <TableCell><div className="audit-value space-y-1"><div className="font-medium">{log.displayName||actorLabel(log)}</div>{log.userId!=null&&<span className="audit-meta block text-xs text-muted-foreground">User #{log.userId}</span>}{log.userRole&&<span className="audit-meta block text-xs text-muted-foreground">{log.userRole.replace(/_/g,' ')}</span>}{log.displayName&&<span className="audit-meta block text-xs text-muted-foreground">{actorLabel(log)}</span>}</div></TableCell>
                <TableCell><div className="audit-value">{log.username||'—'}</div></TableCell>
                <TableCell><div className="audit-value">{log.userEmail||'—'}{(!log.actorKind||log.actorKind==='LEGACY_UNVERIFIED')&&log.userEmail&&<p className="mt-1 text-xs text-muted-foreground">Current account email</p>}</div></TableCell>
                <TableCell><div className="audit-value font-medium">{actionLabel(log.action)}</div></TableCell>
                <TableCell><div className="audit-value"><Badge variant={log.severity?.toUpperCase() === 'CRITICAL' ? 'destructive':'secondary'}>
                  {log.severity || 'INFO'}
                </Badge></div></TableCell>
                <TableCell><div className="audit-value">{log.entityType}{log.entityId==null?'':` #${log.entityId}`}</div></TableCell>
                <TableCell><div className="audit-value">{log.details || '—'}</div></TableCell><TableCell><div className="audit-value tabular-nums">{log.ipAddress||'—'}</div></TableCell>
                <TableCell className="text-right"><div className="audit-value">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`Actions for audit event ${log.id}`}>
                        <MoreHorizontal className="h-4 w-4"/>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={()=>void navigator.clipboard.writeText(
                        [log.createdAt,actorLabel(log),log.userId??'',log.username??'',log.userEmail??'',log.displayName??'',log.userRole??'',log.action,log.severity??'',log.entityType,log.entityId??'',log.details||'',log.ipAddress??''].join(' | ')
                      )}>Copy audit entry</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu></div>
                </TableCell>
              </TableRow>)}
            </TableBody>
          </Table>
        </ResponsiveTableView>
      </CardContent></Card>
      {hasMore&&<div className="flex justify-center"><Button variant="outline" disabled={loading} onClick={()=>void load(page+1)}>{loading?'Loading…':'Load more records'}</Button></div>}
      <p className="text-xs text-muted-foreground">New events preserve identity at the time of the action. Older records may lack verified historical identity. Search and CSV apply to loaded records.</p>
    </div>
  </DashboardLayout>;
}
