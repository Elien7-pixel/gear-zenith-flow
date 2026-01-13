import { useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';

type ListUser = {
  user_id: string;
  email: string | null;
  role: 'content_creator' | 'account_manager' | 'admin' | null;
  full_name: string | null;
  first_name: string | null;
  has_profile: boolean;
};

export default function Users() {
  const { user, role, loading } = useAuth();
  const queryClient = useQueryClient();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const canAccess = !loading && !!user && role === 'admin';

  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('admin-user-maintenance', {
        body: { action: 'list_users' },
      });
      if (error) throw error;
      return (data?.users ?? []) as ListUser[];
    },
    enabled: canAccess,
  });

  const rows = useMemo(() => (usersQuery.data ?? []).slice().sort((a, b) => {
    const ea = (a.email ?? '').toLowerCase();
    const eb = (b.email ?? '').toLowerCase();
    return ea.localeCompare(eb);
  }), [usersQuery.data]);

  if (loading) return null;
  if (!user) return <Navigate to="/auth" replace />;
  if (role !== 'admin') return <Navigate to="/" replace />;

  const handleDelete = async (targetUserId: string) => {
    setDeletingId(targetUserId);
    try {
      const { error } = await supabase.functions.invoke('admin-user-maintenance', {
        body: { action: 'delete_user', user_id: targetUserId },
      });
      if (error) throw error;
      toast.success('User deleted');
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    } catch (e: any) {
      toast.error(e?.message ?? 'Failed to delete user');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-bold">Users</h1>
          <p className="text-muted-foreground">Admin-only user list and full-delete.</p>
        </header>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>User Accounts</CardTitle>
            <Button
              variant="outline"
              onClick={() => usersQuery.refetch()}
              disabled={usersQuery.isFetching}
            >
              Refresh
            </Button>
          </CardHeader>
          <CardContent>
            {usersQuery.isError ? (
              <p className="text-sm text-destructive">Failed to load users.</p>
            ) : (
              <div className="overflow-auto rounded-md border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Profile</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((u) => (
                      <TableRow key={u.user_id}>
                        <TableCell>{u.email ?? '—'}</TableCell>
                        <TableCell>{u.role ?? '—'}</TableCell>
                        <TableCell>{u.first_name || u.full_name || '—'}</TableCell>
                        <TableCell>{u.has_profile ? 'Yes' : 'No'}</TableCell>
                        <TableCell className="text-right">
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="destructive"
                                size="sm"
                                disabled={deletingId === u.user_id || u.user_id === user.id}
                              >
                                Delete
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete user?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will permanently delete the user from authentication and all related app data.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDelete(u.user_id)}>
                                  Confirm delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
