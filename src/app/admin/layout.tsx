import { Header } from '@/components/navigation/Header/header';
import { Footer } from '@/components/navigation/Footer/footer';
import { AdminTabs } from '@/components/admin/admin-tabs';
import { db } from '@/lib/db';
import { orders } from '@/lib/db/schema/order';
import { returns } from '@/lib/db/schema/support/returns';
import { tickets } from '@/lib/db/schema/support/tickets';
import { sql } from 'drizzle-orm';
import { safeQuery } from '@/lib/db/safe-query';
import { getOrSetCached } from '@/core/performance/cache';
import { redirect } from 'next/navigation';
import { getCurrentUser, getCurrentProfile } from '@/core/auth/session';
import { connection } from 'next/server';
import { getNavAppearanceConfigServer } from '@/lib/cms/cms-server';
import { getStorefrontNavLinksAction } from '@/app/actions/navigation-actions';

export const dynamic = 'force-dynamic';

export interface AdminLayoutProps {
  children: React.ReactNode;
}

/**
 * Administrative Portal Guard & Layout.
 * Full-width control center layout without boxed container constraints or excessive padding.
 */
export default async function AdminLayout({ children }: AdminLayoutProps) {
  await connection();
  const user = await getCurrentUser();

  // Guard routing - in production redirect to login if not authenticated
  if (!user && process.env.NODE_ENV === 'production') {
    redirect('/login');
  }

  const profile = await getCurrentProfile();
  
  // Enforce role authorization in production
  if (process.env.NODE_ENV === 'production') {
    if (!profile || (profile.role !== 'admin' && profile.role !== 'staff')) {
      redirect('/account');
    }
  }

  // Pre-query badge counts, nav appearance, and navigation links in ONE parallel pass with in-memory caching
  const [badgeCounts, navConfig, navLinks] = await Promise.all([
    getOrSetCached(
      'admin_layout_badges',
      20 * 1000,
      ['admin_badges', 'orders', 'returns', 'tickets'],
      async () => {
        const rows = await safeQuery<{ orders: number; returns: number; tickets: number }>(
          async () => {
            const res = await db.execute<{ orders: number; returns: number; tickets: number }>(sql`
              SELECT
                coalesce((SELECT count(*)::int FROM orders WHERE status IN ('pending', 'processing')), 0) AS orders,
                coalesce((SELECT count(*)::int FROM returns WHERE status = 'requested'), 0) AS returns,
                coalesce((SELECT count(*)::int FROM tickets WHERE status IN ('open', 'in-progress')), 0) AS tickets
            `);
            return Array.from(res) as { orders: number; returns: number; tickets: number }[];
          },
          'admin_badge_counts'
        );
        const res = rows[0];
        return {
          orders: Number(res?.orders || 0),
          returns: Number(res?.returns || 0),
          tickets: Number(res?.tickets || 0),
        };
      }
    ),
    getNavAppearanceConfigServer(),
    getStorefrontNavLinksAction().catch(() => []),
  ]);

  return (
    <div className="min-h-screen flex flex-col w-full bg-white text-slate-900 font-sans">
      {/* Storefront Header Navigation bar */}
      <Header initialConfig={navConfig} initialNavLinks={navLinks} />

      {/* Main viewport canvas - Full Width with zero container restrictions */}
      <main className="flex-1 w-full flex flex-col bg-white">
        <div className="w-full flex-1 flex flex-col px-3 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-12">
          {/* Section Breadcrumbs */}
          <span className="text-[10px] tracking-wider uppercase font-semibold text-slate-400 select-none">
            Admin
          </span>

          {/* Large Wide Heading Title */}
          <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-slate-950 uppercase mt-0.5 mb-3 font-heading">
            Control Center
          </h1>

          {/* Horizontal navigation tabs selector */}
          <AdminTabs badgeCounts={badgeCounts} />

          {/* Renders dashboard content viewports full-width */}
          <div className="flex-1 w-full text-slate-900">
            {children}
          </div>
        </div>
      </main>

      {/* Storefront Footer bar */}
      <Footer />
    </div>
  );
}
