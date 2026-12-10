import path from 'node:path';
import { expect, type Page } from '@playwright/test';

const axePath = path.join(process.cwd(), 'node_modules', 'axe-core', 'axe.min.js');

export interface AxeViolation {
  id: string;
  impact?: string;
  description: string;
  nodes: Array<{ html: string; target: string[] }>;
}

/** Jalankan axe-core (WCAG 2.0 A/AA + 2.1 AA) di halaman yang sedang terbuka. */
export async function runAxeOnCurrentPage(page: Page): Promise<AxeViolation[]> {
  await page.addScriptTag({ path: axePath });
  const results = await page.evaluate(async () => {
    const axe = (
      window as unknown as {
        axe: { run: (ctx: Document, opts?: object) => Promise<{ violations: AxeViolation[] }> };
      }
    ).axe;
    return axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] },
    });
  });
  return results.violations;
}

/** Gagal bila ada pelanggaran berdampak serius atau kritis; pesan menyebut halamannya. */
export async function harusLolosAxe(page: Page, label: string) {
  const violations = await runAxeOnCurrentPage(page);
  const berat = violations
    .filter((v) => v.impact === 'critical' || v.impact === 'serious')
    .map((v) => ({ id: v.id, description: v.description, nodes: v.nodes.slice(0, 3) }));
  expect(berat, `Pelanggaran axe pada ${label}: ${JSON.stringify(berat, null, 2)}`).toEqual([]);
}
