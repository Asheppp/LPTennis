'use client';

import { RoleGuard } from '@/components/auth/role-guard';
import { MitraDashboardShell } from '@/components/mitra/mitra-dashboard-shell';

export default function MitraDashboardPage() {
  return <RoleGuard role="mitra">{(user) => <MitraDashboardShell user={user} />}</RoleGuard>;
}
