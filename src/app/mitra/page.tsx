'use client';

import { DashboardPending } from '@/components/auth/dashboard-pending';
import { RoleGuard } from '@/components/auth/role-guard';

export default function MitraDashboardPage() {
  return (
    <RoleGuard role="mitra">
      {(user) => <DashboardPending title="Dashboard Mitra" userName={user.nama} />}
    </RoleGuard>
  );
}
