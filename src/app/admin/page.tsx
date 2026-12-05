'use client';

import { AdminDashboardShell } from '@/components/admin/admin-dashboard-shell';
import { RoleGuard } from '@/components/auth/role-guard';

export default function AdminDashboardPage() {
  return <RoleGuard role="admin">{(user) => <AdminDashboardShell user={user} />}</RoleGuard>;
}
