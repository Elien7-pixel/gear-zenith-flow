import { Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

type AccountManagerRow = {
  user_id: string;
  first_name: string | null;
  full_name: string | null;
};

export default function RoleDebug() {
  const { user, role, loading } = useAuth();

  const profilesCount = useQuery({
    queryKey: ['role-debug', 'profiles-count'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true });
      if (error) throw error;
      return count ?? 0;
    },
    enabled: !!user && role === 'admin',
  });

  const rolesCount = useQuery({
    queryKey: ['role-debug', 'roles-count'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('user_roles')
        .select('id', { count: 'exact', head: true });
      if (error) throw error;
      return count ?? 0;
    },
    enabled: !!user && role === 'admin',
  });

  const accountManagerUserIds = useQuery({
    queryKey: ['role-debug', 'am-user-ids'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'account_manager');
      if (error) throw error;
      return (data ?? []).map((r) => r.user_id as string);
    },
    enabled: !!user && role === 'admin',
  });

  const profilesForAccountManagers = useQuery({
    queryKey: ['role-debug', 'am-profiles', accountManagerUserIds.data?.join(',')],
    queryFn: async () => {
      const ids = accountManagerUserIds.data ?? [];
      if (ids.length === 0) return [] as AccountManagerRow[];

      const { data, error } = await supabase
        .from('profiles')
        .select('user_id, first_name, full_name')
        .in('user_id', ids);

      if (error) throw error;
      return (data ?? []) as AccountManagerRow[];
    },
    enabled: !!user && role === 'admin' && accountManagerUserIds.isSuccess,
  });

  const viewOutput = useQuery({
    queryKey: ['role-debug', 'am-view'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('account_managers_public')
        .select('user_id, first_name, full_name');
      if (error) throw error;
      return (data ?? []) as AccountManagerRow[];
    },
    enabled: !!user && role === 'admin',
  });

  if (loading) return null;
  if (!user) return <Navigate to="/auth" replace />;
  if (role !== 'admin') return <Navigate to="/" replace />;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-bold">Role Debug</h1>
          <p className="text-muted-foreground">
            Temporary diagnostics to verify Account Manager provisioning, view output, and permissions.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Profiles</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-semibold">
                {profilesCount.data ?? '—'}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>User Roles</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-semibold">{rolesCount.data ?? '—'}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>1) user_roles where role = account_manager</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-muted-foreground">
              Count: {accountManagerUserIds.data?.length ?? 0}
            </div>
            <div className="mt-3 max-h-[280px] overflow-auto rounded-md border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User ID</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(accountManagerUserIds.data ?? []).map((id) => (
                    <TableRow key={id}>
                      <TableCell className="font-mono text-xs">{id}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2) profiles where user_id in that list</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mt-3 max-h-[280px] overflow-auto rounded-md border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User ID</TableHead>
                    <TableHead>First name</TableHead>
                    <TableHead>Full name</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(profilesForAccountManagers.data ?? []).map((row) => (
                    <TableRow key={row.user_id}>
                      <TableCell className="font-mono text-xs">{row.user_id}</TableCell>
                      <TableCell>{row.first_name ?? '—'}</TableCell>
                      <TableCell>{row.full_name ?? '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>3) account_managers_public view output</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mt-3 max-h-[280px] overflow-auto rounded-md border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User ID</TableHead>
                    <TableHead>First name</TableHead>
                    <TableHead>Full name</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(viewOutput.data ?? []).map((row) => (
                    <TableRow key={row.user_id}>
                      <TableCell className="font-mono text-xs">{row.user_id}</TableCell>
                      <TableCell>{row.first_name ?? '—'}</TableCell>
                      <TableCell>{row.full_name ?? '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
