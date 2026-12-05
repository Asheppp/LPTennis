import { existsSync } from 'node:fs';
import path from 'node:path';
import { HomeView } from '@/components/home/home-view';
import { SiteFooter } from '@/components/layout/site-footer';

export default function HomePage() {
  // Dicek saat build: kalau public/hero/default.jpg ada, dipakai sebagai latar hero cadangan.
  const defaultHeroImageUrl = existsSync(path.join(process.cwd(), 'public', 'hero', 'default.jpg'))
    ? '/hero/default.jpg'
    : null;

  return (
    <>
      <HomeView defaultHeroImageUrl={defaultHeroImageUrl} />
      <SiteFooter />
    </>
  );
}
