import Image from 'next/image';
import { cn } from '@/lib/format';

export interface LpLogoProps {
  /** 'dark' saat di atas latar navy-900/gelap, 'light' saat di atas latar terang */
  tone?: 'dark' | 'light';
  /** 'header' untuk situs publik, 'dashboard' untuk sidebar mitra/admin */
  size?: 'header' | 'dashboard';
  className?: string;
}

/**
 * Komponen logo resmi LP Tennis (varian A sesuai DESIGN.md bagian 1).
 */
export function LpLogo({ tone = 'dark', size = 'header', className }: LpLogoProps) {
  const isHeader = size === 'header';
  const iconSize = isHeader ? 40 : 36;
  const boxSizeClass = isHeader ? 'h-12 w-12' : 'h-11 w-11';
  const wordmarkGapClass = isHeader ? 'gap-[3px]' : 'gap-[2px]';
  const lpSizeClass = isHeader ? 'text-[26px]' : 'text-[22px]';
  const tennisSizeClass = isHeader ? 'text-[24px]' : 'text-[20px]';

  return (
    <span className={cn('inline-flex items-center gap-3 select-none', className)}>
      {tone === 'dark' ? (
        <span
          className={cn(
            'rounded-logo-box bg-bg inline-flex shrink-0 items-center justify-center',
            boxSizeClass,
          )}
        >
          <Image
            src="/lp-logo.png"
            alt=""
            width={iconSize}
            height={iconSize}
            className="object-contain"
            priority
          />
        </span>
      ) : (
        <Image
          src="/lp-logo.png"
          alt=""
          width={iconSize}
          height={iconSize}
          className="shrink-0 object-contain"
          priority
        />
      )}

      <span className={cn('inline-flex items-baseline leading-none', wordmarkGapClass)}>
        <span
          className={cn(
            'font-display font-extrabold tracking-[-1px]',
            lpSizeClass,
            tone === 'dark' ? 'text-surface' : 'text-navy-900',
          )}
        >
          LP
        </span>
        <span
          className={cn(
            'font-wordmark font-medium italic',
            tennisSizeClass,
            tone === 'dark' ? 'text-sky-300' : 'text-blue-500',
          )}
        >
          Tennis
        </span>
      </span>
    </span>
  );
}
