import * as React from 'react';
import { Header } from '@/components/navigation/Header/header';
import { Footer } from '@/components/navigation/Footer/footer';
import { WebVitalsReporter } from '@/components/monitoring/web-vitals';
import { getOrganizationSchema, getWebsiteSchema } from '@/core/seo/jsonld';
import { getNavAppearanceConfigServer, getFooterConfigServer } from '@/lib/cms/cms-server';
import { getStorefrontNavLinksAction } from '@/app/actions/navigation-actions';
import { BrandAlphabetLoader } from '@/components/common/brand-alphabet-loader';

export const revalidate = 60;

export interface StorefrontLayoutProps {
  children: React.ReactNode;
}

/**
 * Public storefront route group layout.
 * Cached at Edge CDN with 60s background revalidation (ISR).
 */
export default async function StorefrontLayout({ children }: StorefrontLayoutProps) {
  const orgJsonLd = getOrganizationSchema();
  const websiteJsonLd = getWebsiteSchema();

  const [navConfig, footerConfig, navLinks] = await Promise.all([
    getNavAppearanceConfigServer(),
    getFooterConfigServer(),
    getStorefrontNavLinksAction().catch(() => []),
  ]);

  return (
    <>
      {/* Telemetry metrics monitor */}
      <WebVitalsReporter />

      {/* Global JSON-LD Schema markups */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />

      <div className="min-h-screen flex flex-col w-full bg-background">
        <Header initialConfig={navConfig} initialNavLinks={navLinks} />
        <main className="flex-1 w-full flex flex-col bg-background">
          <React.Suspense fallback={<BrandAlphabetLoader fullScreen={false} loop={true} />}>
            {children}
          </React.Suspense>
        </main>
        <Footer initialConfig={footerConfig} />
      </div>
    </>
  );
}
