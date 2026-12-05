'use client';

import { DashboardPending } from '@/components/auth/dashboard-pending';
import { RoleGuard } from '@/components/auth/role-guard';

export default function AdminDashboardPage() {
  return (
    <RoleGuard role="admin">
      {(user) => <DashboardPending title="Dashboard Admin" userName={user.nama} />}
    </RoleGuard>
  );
}
