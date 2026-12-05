'use client';

import { RoleGuard } from '@/components/auth/role-guard';
import { MyBookings } from '@/components/booking/my-bookings';

export default function MyBookingsPage() {
  return <RoleGuard role="pemain">{(user) => <MyBookings user={user} />}</RoleGuard>;
}
