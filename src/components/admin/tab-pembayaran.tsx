import Link from 'next/link';
import { cn } from '@/lib/format';

/** Tab "Pembayaran & refund" | "Pencairan dana" di bawah menu Pembayaran & refund. */
export function TabPembayaran({ aktif }: { aktif: 'pembayaran' | 'pencairan' }) {
  const tab = [
    { id: 'pembayaran', href: '/admin/pembayaran', label: 'Pembayaran & refund' },
    { id: 'pencairan', href: '/admin/pembayaran/pencairan', label: 'Pencairan dana' },
  ] as const;
  return (
    <nav aria-label="Bagian pembayaran" className="border-border flex gap-1 border-b">
      {tab.map((t) => (
        <Link
          key={t.id}
          href={t.href}
          aria-current={aktif === t.id ? 'page' : undefined}
          className={cn(
            '-mb-px inline-flex min-h-[44px] items-center border-b-2 px-3 text-[14px] font-semibold',
            aktif === t.id
              ? 'border-navy-900 text-ink'
              : 'text-muted hover:text-ink border-transparent',
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
