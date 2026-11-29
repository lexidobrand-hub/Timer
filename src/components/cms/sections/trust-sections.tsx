'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { BaseSectionConfig, EditorialBannerConfig } from '@/types/cms';
import { SectionShell } from '../primitives/section-shell';
import { SectionHeading } from '../primitives/heading';
import { ThemeButton } from '../primitives/button';
import { Star, ShieldCheck, Truck, RefreshCw, Headset, ChevronDown, Camera, CheckCircle, ArrowRight } from 'lucide-react';
import { getNineAlignmentClasses } from '@/components/ui/nine-alignment-matrix';

function InstagramIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
    </svg>
  );
}

export function TestimonialsSection({ config }: { config: BaseSectionConfig & any }) {
  const radiusMap: Record<string, string> = {
    none: 'rounded-none',
    small: 'rounded-lg',
    medium: 'rounded-2xl',
    large: 'rounded-3xl',
    xlarge: 'rounded-[32px]',
    full: 'rounded-full',
  };
  const cardRadiusClass = radiusMap[String(config.cardRadius || '')] || (config.cardRadiusPx !== undefined ? '' : 'rounded-2xl');
  const cardRadiusStyle = config.cardRadiusPx !== undefined ? { borderRadius: `${config.cardRadiusPx}px` } : {};

  const shadowMap: Record<string, string> = {
    none: 'shadow-none',
    sm: 'shadow-sm',
    md: 'shadow-md',
    lg: 'shadow-lg',
    xl: 'shadow-xl',
    '2xl': 'shadow-2xl',
  };
  const shadowClass = shadowMap[String(config.cardShadow || '')] || 'shadow-sm';

  const defaultTestimonials = [
    { name: 'Elena Rostova', city: 'Milan, Italy', review: 'The cashmere quality is unbelievable. Fits like bespoke Italian tailoring.', rating: 5 },
    { name: 'Marcus Vance', city: 'London, UK', review: 'Remarkable craftsmanship. Fast express delivery and beautiful packaging.', rating: 5 },
    { name: 'Sophie Chen', city: 'New York, USA', review: 'Subtle elegance and zero compromise on sustainability. I ordered 3 coats!', rating: 5 },
  ];

  const testimonialsList = (Array.isArray(config.items) && config.items.length > 0)
    ? config.items.map((item: any) => ({
        name: item.title || item.name || 'Verified Customer',
        city: item.subtitle || item.city || 'Verified Buyer',
        review: item.description || item.review || item.text || 'Exceptional craftsmanship and luxury fit.',
        rating: item.rating || 5,
      }))
    : defaultTestimonials;

  const colsDesktop = config.columnsDesktop || 3;
  const desktopColsClass = colsDesktop === 1 ? 'lg:grid-cols-1' : colsDesktop === 2 ? 'lg:grid-cols-2' : colsDesktop === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3';

  return (
    <SectionShell config={config}>
      <SectionHeading eyebrow={config.eyebrow || 'VERIFIED BUYERS'} heading={config.heading || 'WHAT OUR CUSTOMERS SAY'} alignment={config.headingAlignment || 'center'} />
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${desktopColsClass} gap-6`}>
        {testimonialsList.map((t: any, i: number) => (
          <div
            key={i}
            className={`bg-white p-6 border border-[var(--border,#e2e8f0)] ${cardRadiusClass} ${shadowClass} flex flex-col justify-between`}
            style={cardRadiusStyle}
          >
            <div>
              <div className="flex text-amber-400 mb-3">
                {[...Array(t.rating || 5)].map((_, r) => (
                  <Star key={r} className="w-4 h-4 fill-amber-400" />
                ))}
              </div>
              <p className="text-sm text-[var(--foreground,#0f172a)] font-medium leading-relaxed mb-4">"{t.review}"</p>
            </div>
            <div className="flex items-center gap-2 border-t pt-3 border-slate-100">
              <CheckCircle className="w-4 h-4 text-emerald-500" />
              <div>
                <h4 className="text-xs font-bold text-[var(--foreground,#0f172a)]">{t.name}</h4>
                <span className="text-[10px] text-[var(--muted-foreground,#64748b)]">{t.city} • Verified Buyer</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </SectionShell>
  );
}

export function FeatureHighlightsSection({ config }: { config: BaseSectionConfig & any }) {
  const radiusMap: Record<string, string> = {
    none: 'rounded-none',
    small: 'rounded-lg',
    medium: 'rounded-2xl',
    large: 'rounded-3xl',
    xlarge: 'rounded-[32px]',
    full: 'rounded-full',
  };
  const cardRadiusClass = radiusMap[String(config.cardRadius || '')] || (config.cardRadiusPx !== undefined ? '' : 'rounded-xl');
  const cardRadiusStyle = config.cardRadiusPx !== undefined ? { borderRadius: `${config.cardRadiusPx}px` } : {};

  const items = [
    { icon: Truck, title: 'FREE EXPRESS SHIPPING', text: 'On all orders over ₹4,999' },
    { icon: RefreshCw, title: '30-DAY EASY RETURNS', text: 'Hassle-free global returns' },
    { icon: ShieldCheck, title: 'SECURE PAYMENTS', text: 'Encrypted RBI-compliant gateway' },
    { icon: Headset, title: '24/7 VIP SUPPORT', text: 'Dedicated personal stylist' },
  ];

  return (
    <SectionShell config={config}>
      {config.heading && (
        <SectionHeading eyebrow={config.eyebrow} heading={config.heading} alignment={config.headingAlignment || 'center'} />
      )}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
        {items.map((item, i) => (
          <div
            key={i}
            className={`flex flex-col items-center text-center p-4 bg-white/60 dark:bg-white/5 border border-border/60 ${cardRadiusClass}`}
            style={cardRadiusStyle}
          >
            <item.icon className="w-8 h-8 text-[var(--accent,#6366f1)] mb-3" />
            <h4 className="text-xs font-extrabold tracking-wider text-[var(--primary,#0f172a)] uppercase mb-1">
              {item.title}
            </h4>
            <span className="text-xs text-[var(--muted-foreground,#64748b)] font-normal">{item.text}</span>
          </div>
        ))}
      </div>
    </SectionShell>
  );
}

export function FaqAccordionSection({ config }: { config: BaseSectionConfig & any }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const radiusMap: Record<string, string> = {
    none: 'rounded-none',
    small: 'rounded-lg',
    medium: 'rounded-2xl',
    large: 'rounded-3xl',
    xlarge: 'rounded-[32px]',
    full: 'rounded-full',
  };
  const cardRadiusClass = radiusMap[String(config.cardRadius || '')] || (config.cardRadiusPx !== undefined ? '' : 'rounded-xl');
  const cardRadiusStyle = config.cardRadiusPx !== undefined ? { borderRadius: `${config.cardRadiusPx}px` } : {};

  const defaultFaqs = [
    { q: 'What materials are used in your outerwear?', a: 'We use 100% certified organic virgin wool and Italian cashmere from sustainable ateliers in Florence.' },
    { q: 'How long does express delivery take in India?', a: 'Standard express orders arrive within 2-4 business days across India via our priority courier partners.' },
    { q: 'What is your return policy?', a: 'We offer 30-day complimentary easy returns with prepaid pickup included in every order.' },
  ];

  const faqsList = (Array.isArray(config.items) && config.items.length > 0)
    ? config.items.map((item: any) => ({
        q: item.title || item.q || item.question || 'FAQ Question',
        a: item.subtitle || item.a || item.answer || item.description || 'FAQ Answer details.',
      }))
    : defaultFaqs;

  return (
    <SectionShell config={config}>
      <SectionHeading eyebrow={config.eyebrow || 'NEED HELP?'} heading={config.heading || 'FREQUENTLY ASKED QUESTIONS'} alignment={config.headingAlignment || 'left'} />
      <div className="max-w-3xl mx-auto space-y-3.5">
        {faqsList.map((faq: any, i: number) => (
          <div
            key={i}
            className={`border border-[var(--border,#e2e8f0)] overflow-hidden bg-white shadow-2xs ${cardRadiusClass}`}
            style={cardRadiusStyle}
          >
            <button
              onClick={() => setOpenIdx(openIdx === i ? null : i)}
              className="w-full p-4 sm:p-5 text-left font-bold text-sm text-[var(--foreground,#0f172a)] flex justify-between items-center hover:bg-[var(--surface,#f8fafc)] transition-colors cursor-pointer"
            >
              <span>{faq.q}</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${openIdx === i ? 'rotate-180' : ''}`} />
            </button>
            {openIdx === i && (
              <div className="p-4 sm:p-5 pt-0 text-xs sm:text-sm text-[var(--muted-foreground,#64748b)] border-t border-[var(--border,#e2e8f0)] leading-relaxed">
                {faq.a}
              </div>
            )}
          </div>
        ))}
      </div>
    </SectionShell>
  );
}

const DEFAULT_TESTING_EMBED_HTML = `<blockquote class="instagram-media" data-instgrm-captioned data-instgrm-permalink="https://www.instagram.com/reel/Df80SN8T-uz/?utm_source=ig_embed&amp;utm_campaign=loading" data-instgrm-version="14" style=" background:#FFF; border:0; border-radius:3px; box-shadow:0 0 1px 0 rgba(0,0,0,0.5),0 1px 10px 0 rgba(0,0,0,0.15); margin: 1px; max-width:540px; min-width:326px; padding:0; width:99.375%; width:-webkit-calc(100% - 2px); width:calc(100% - 2px);"><div style="padding:16px;"> <a href="https://www.instagram.com/reel/Df80SN8T-uz/?utm_source=ig_embed&amp;utm_campaign=loading" style=" background:#FFFFFF; line-height:0; padding:0 0; text-align:center; text-decoration:none; width:100%;" target="_blank"> <div style=" display: flex; flex-direction: row; align-items: center;"> <div style="background-color: #F4F4F4; border-radius: 50%; flex-grow: 0; height: 40px; margin-right: 14px; width: 40px;"></div> <div style="display: flex; flex-direction: column; flex-grow: 1; justify-content: center;"> <div style=" background-color: #F4F4F4; border-radius: 4px; flex-grow: 0; height: 14px; margin-bottom: 6px; width: 100px;"></div> <div style=" background-color: #F4F4F4; border-radius: 4px; flex-grow: 0; height: 14px; width: 60px;"></div></div></div><div style="padding: 19% 0;"></div> <div style="display:block; height:50px; margin:0 auto 12px; width:50px;"><svg width="50px" height="50px" viewBox="0 0 60 60" version="1.1" xmlns="https://www.w3.org/2000/svg" xmlns:xlink="https://www.w3.org/1999/xlink"><g stroke="none" stroke-width="1" fill="none" fill-rule="evenodd"><g transform="translate(-511.000000, -20.000000)" fill="#000000"><g><path d="M556.869,30.41 C554.814,30.41 553.148,32.076 553.148,34.131 C553.148,36.186 554.814,37.852 556.869,37.852 C558.924,37.852 560.59,36.186 560.59,34.131 C560.59,32.076 558.924,30.41 556.869,30.41 M541,60.657 C535.114,60.657 530.342,55.887 530.342,50 C530.342,44.114 535.114,39.342 541,39.342 C546.887,39.342 551.658,44.114 551.658,50 C551.658,55.887 546.887,60.657 541,60.657 M541,33.886 C532.1,33.886 524.886,41.1 524.886,50 C524.886,58.899 532.1,66.113 541,66.113 C549.9,66.113 557.115,58.899 557.115,50 C557.115,41.1 549.9,33.886 541,33.886 M565.378,62.101 C565.244,65.022 564.756,66.606 564.346,67.663 C563.803,69.06 563.154,70.057 562.106,71.106 C561.058,72.155 560.06,72.803 558.662,73.347 C557.607,73.757 556.021,74.244 553.102,74.378 C549.944,74.521 548.997,74.552 541,74.552 C533.003,74.552 532.056,74.521 528.898,74.378 C525.979,74.244 524.393,73.757 523.338,73.347 C521.94,72.803 520.942,72.155 519.894,71.106 C518.846,70.057 518.197,69.06 517.654,67.663 C517.244,66.606 516.755,65.022 516.623,62.101 C516.479,58.943 516.448,57.996 516.448,50 C516.448,42.003 516.479,41.056 516.623,37.899 C516.755,34.978 517.244,33.391 517.654,32.338 C518.197,30.938 518.846,29.942 519.894,28.894 C520.942,27.846 521.94,27.196 523.338,26.654 C524.393,26.244 525.979,25.756 528.898,25.623 C532.057,25.479 533.004,25.448 541,25.448 C548.997,25.448 549.943,25.479 553.102,25.623 C556.021,25.756 557.607,26.244 558.662,26.654 C560.06,27.196 561.058,27.846 562.106,28.894 C563.154,29.942 563.803,30.938 564.346,32.338 C564.756,33.391 565.244,34.978 565.378,37.899 C565.522,41.056 565.552,42.003 565.552,50 C565.552,57.996 565.522,58.943 565.378,62.101 M570.82,37.631 C570.674,34.438 570.167,32.258 569.425,30.349 C568.659,28.377 567.633,26.702 565.965,25.035 C564.297,23.368 562.623,22.342 560.652,21.575 C558.743,20.834 556.562,20.326 553.369,20.18 C550.169,20.033 549.148,20 541,20 C532.853,20 531.831,20.033 528.631,20.18 C525.438,20.326 523.257,20.834 521.349,21.575 C519.376,22.342 517.703,23.368 516.035,25.035 C514.368,26.702 513.342,28.377 512.574,30.349 C511.834,32.258 511.326,34.438 511.181,37.631 C511.035,40.831 511,41.851 511,50 C511,58.147 511.035,59.17 511.181,62.369 C511.326,65.562 511.834,67.743 512.574,69.651 C513.342,71.625 514.368,73.296 516.035,74.965 C517.703,76.634 519.376,77.658 521.349,78.425 C523.257,79.167 525.438,79.673 528.631,79.82 C531.831,79.965 532.853,80.001 541,80.001 C549.148,80.001 550.169,79.965 553.369,79.82 C556.562,79.673 558.743,79.167 560.652,78.425 C562.623,77.658 564.297,76.634 565.965,74.965 C567.633,73.296 568.659,71.625 569.425,69.651 C570.167,67.743 570.674,65.562 570.82,62.369 C570.966,59.17 571,58.147 571,50 C571,41.851 570.966,40.831 570.82,37.631"></path></g></g></g></svg></div><div style="padding-top: 8px;"> <div style=" color:#3897f0; font-family:Arial,sans-serif; font-size:14px; font-style:normal; font-weight:550; line-height:18px;">View this post on Instagram</div></div><div style="padding: 12.5% 0;"></div> <div style="display: flex; flex-direction: row; margin-bottom: 14px; align-items: center;"><div> <div style="background-color: #F4F4F4; border-radius: 50%; height: 12.5px; width: 12.5px; transform: translateX(0px) translateY(7px);"></div> <div style="background-color: #F4F4F4; height: 12.5px; transform: rotate(-45deg) translateX(3px) translateY(1px); width: 12.5px; flex-grow: 0; margin-right: 14px; margin-left: 2px;"></div> <div style="background-color: #F4F4F4; border-radius: 50%; height: 12.5px; width: 12.5px; transform: translateX(9px) translateY(-18px);"></div></div><div style="margin-left: 8px;"> <div style=" background-color: #F4F4F4; border-radius: 50%; flex-grow: 0; height: 20px; width: 20px;"></div> <div style=" width: 0; height: 0; border-top: 2px solid transparent; border-left: 6px solid #f4f4f4; border-bottom: 2px solid transparent; transform: translateX(16px) translateY(-4px) rotate(30deg)"></div></div><div style="margin-left: auto;"> <div style=" width: 0px; border-top: 8px solid #F4F4F4; border-right: 8px solid transparent; transform: translateY(16px);"></div> <div style=" background-color: #F4F4F4; flex-grow: 0; height: 12px; width: 16px; transform: translateY(-4px);"></div> <div style=" width: 0; height: 0; border-top: 8px solid #F4F4F4; border-left: 8px solid transparent; transform: translateY(-4px) translateX(8px);"></div></div></div> <div style="display: flex; flex-direction: column; flex-grow: 1; justify-content: center; margin-bottom: 24px;"> <div style=" background-color: #F4F4F4; border-radius: 4px; flex-grow: 0; height: 14px; margin-bottom: 6px; width: 224px;"></div> <div style=" background-color: #F4F4F4; border-radius: 4px; flex-grow: 0; height: 14px; width: 144px;"></div></div></a><p style=" color:#c9c8cd; font-family:Arial,sans-serif; font-size:14px; line-height:17px; margin-bottom:0; margin-top:8px; overflow:hidden; padding:8px 0 7px; text-align:center; text-overflow:ellipsis; white-space:nowrap;"><a href="https://www.instagram.com/reel/Df80SN8T-uz/?utm_source=ig_embed&amp;utm_campaign=loading" style=" color:#c9c8cd; font-family:Arial,sans-serif; font-size:14px; font-style:normal; font-weight:normal; line-height:17px; text-decoration:none;" target="_blank">A post shared by LEXIDO™ (@lexido.in)</a></p></div></blockquote>`;

export function InstagramFeedSection({ config }: { config: BaseSectionConfig & any }) {
  const [liveSettings, setLiveSettings] = React.useState<any>(null);
  const [activeTab, setActiveTab] = React.useState<'grid' | 'embed'>('grid');
  const [showEmbedModal, setShowEmbedModal] = React.useState(false);

  React.useEffect(() => {
    let isMounted = true;

    async function loadSettings() {
      try {
        const { getInstagramSettings } = await import('@/lib/cms/service');
        const settings = await getInstagramSettings();
        if (isMounted) {
          setLiveSettings(settings);
        }
      } catch (e) {
        console.warn('Failed to fetch Instagram settings in section:', e);
      }
    }

    loadSettings();

    const handleUpdate = () => {
      loadSettings();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('cms-instagram-updated', handleUpdate);
    }

    return () => {
      isMounted = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('cms-instagram-updated', handleUpdate);
      }
    };
  }, []);

  // Dynamically load Instagram embed script and process embeds on client
  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    const processEmbeds = () => {
      if ((window as any).instgrm?.Embeds) {
        (window as any).instgrm.Embeds.process();
      } else {
        const existingScript = document.querySelector('script[src*="instagram.com/embed.js"]');
        if (!existingScript) {
          const script = document.createElement('script');
          script.async = true;
          script.src = '//www.instagram.com/embed.js';
          script.onload = () => {
            (window as any).instgrm?.Embeds?.process();
          };
          document.body.appendChild(script);
        }
      }
    };

    processEmbeds();
    const timer = setTimeout(processEmbeds, 400);
    return () => clearTimeout(timer);
  }, [activeTab, showEmbedModal]);

  const handle = config?.handle || liveSettings?.handle || '@lexido.in';
  const eyebrow = config?.eyebrow || 'COMMUNITY & LOOKBOOK';
  const followUrl =
    config?.followUrl ||
    liveSettings?.followUrl ||
    'https://www.instagram.com/reel/Df80SN8T-uz/?utm_source=ig_embed&utm_campaign=loading';

  const testingReelUrl = 'https://www.instagram.com/reel/Df80SN8T-uz/?utm_source=ig_embed&utm_campaign=loading';

  const posts =
    config?.posts && config.posts.length > 0
      ? config.posts
      : liveSettings?.posts && liveSettings.posts.length > 0
      ? liveSettings.posts
      : [
          {
            id: 'ig-1',
            imageUrl: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=800&auto=format&fit=crop',
            postUrl: testingReelUrl,
            caption: 'LEXIDO™ Editorial Lookbook 2026',
          },
          {
            id: 'ig-2',
            imageUrl: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?q=80&w=800&auto=format&fit=crop',
            postUrl: testingReelUrl,
            caption: 'Minimalist Sartorial Essentials - @lexido.in',
          },
          {
            id: 'ig-3',
            imageUrl: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?q=80&w=800&auto=format&fit=crop',
            postUrl: testingReelUrl,
            caption: 'Contemporary Streetwear Capsule - @lexido.in',
          },
          {
            id: 'ig-4',
            imageUrl: 'https://images.unsplash.com/photo-1523293182086-7651a899d37f?q=80&w=800&auto=format&fit=crop',
            postUrl: testingReelUrl,
            caption: 'Handcrafted Atelier Leather Goods',
          },
          {
            id: 'ig-5',
            imageUrl: 'https://images.unsplash.com/photo-1544441893-675973e31985?q=80&w=800&auto=format&fit=crop',
            postUrl: testingReelUrl,
            caption: 'Winter Outerwear & Wool Trench',
          },
          {
            id: 'ig-6',
            imageUrl: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=800&auto=format&fit=crop',
            postUrl: testingReelUrl,
            caption: 'Zero-Emission Sustainable Craft - @lexido.in',
          },
        ];

  if (config?.enabled === false) {
    return null;
  }

  if (liveSettings?.enabled === false && config?.enabled === undefined && !config?.overrideEnabled) {
    return null;
  }

  const radiusMap: Record<string, string> = {
    none: 'rounded-none',
    small: 'rounded-lg',
    medium: 'rounded-xl',
    large: 'rounded-2xl',
    xlarge: 'rounded-3xl',
    full: 'rounded-full',
  };
  const igRadiusClass =
    radiusMap[String(config.cardRadius || '')] ||
    (config.cardRadiusPx !== undefined ? '' : 'rounded-none sm:rounded-xl');
  const igRadiusStyle = config.cardRadiusPx !== undefined ? { borderRadius: `${config.cardRadiusPx}px` } : {};

  return (
    <SectionShell config={config} className="py-12 sm:py-16">
      <div className="w-full">
        {/* Header Layout adhering to dynamic Theme typography & palette */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <span className="text-[11px] font-mono font-bold tracking-[0.25em] uppercase text-[var(--muted-foreground,#64748b)] mb-1 block">
              {eyebrow}
            </span>
            <h2 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight font-heading text-[var(--foreground,#0f172a)] uppercase">
              {handle}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {/* View Mode Toggle: Grid vs Embedded Reel */}
            <div
              suppressHydrationWarning
              className="inline-flex rounded-lg border border-[var(--border,#e2e8f0)] p-1 bg-[var(--surface,#f8fafc)] dark:bg-[var(--card,#09090b)]"
            >
              <button
                type="button"
                suppressHydrationWarning
                onClick={() => setActiveTab('grid')}
                className={`px-3 py-1 text-xs font-bold uppercase tracking-wider rounded-md transition-colors cursor-pointer ${
                  activeTab === 'grid'
                    ? 'bg-black text-white dark:bg-white dark:text-black shadow-xs'
                    : 'text-[var(--muted-foreground,#64748b)] hover:text-[var(--foreground,#0f172a)]'
                }`}
              >
                Lookbook Grid
              </button>
              <button
                type="button"
                suppressHydrationWarning
                onClick={() => setActiveTab('embed')}
                className={`px-3 py-1 text-xs font-bold uppercase tracking-wider rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'embed'
                    ? 'bg-black text-white dark:bg-white dark:text-black shadow-xs'
                    : 'text-[var(--muted-foreground,#64748b)] hover:text-[var(--foreground,#0f172a)]'
                }`}
              >
                <span>Reel Embed</span>
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
              </button>
            </div>

            <a
              href={followUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs sm:text-sm font-extrabold uppercase tracking-widest text-[var(--muted-foreground,#64748b)] hover:text-[var(--foreground,#0f172a)] transition-colors flex items-center gap-1.5 group border-b border-transparent hover:border-[var(--foreground,#0f172a)] pb-0.5 shrink-0"
            >
              <InstagramIcon className="w-4 h-4 text-[var(--primary,#4f46e5)]" />
              <span>FOLLOW US</span>
              <span className="group-hover:translate-x-1 transition-transform">→</span>
            </a>
          </div>
        </div>

        {/* View Mode 1: Live Interactive Instagram Reel Embed */}
        {activeTab === 'embed' && (
          <div className="w-full flex flex-col items-center justify-center py-6 sm:py-8 animate-in fade-in duration-200">
            <div className="w-full max-w-[540px] flex flex-col items-center justify-center min-h-[480px] bg-neutral-50 dark:bg-neutral-900/40 p-2 sm:p-4 rounded-2xl border border-[var(--border,#e2e8f0)] shadow-sm">
              <div
                className="w-full flex justify-center"
                dangerouslySetInnerHTML={{ __html: DEFAULT_TESTING_EMBED_HTML }}
              />
            </div>
            <p className="text-xs text-[var(--muted-foreground,#64748b)] font-mono mt-3 text-center">
              Embedded Reel: @lexido.in (Interactive Instagram player via embed.js)
            </p>
          </div>
        )}

        {/* View Mode 2: 6-Column High Contrast Post Grid */}
        {activeTab === 'grid' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-4 animate-in fade-in duration-200">
            {posts.map((post: any, i: number) => {
              const currentPostUrl = post.postUrl || testingReelUrl;

              return (
                <div
                  key={post.id || i}
                  className={`group relative aspect-square ${igRadiusClass} overflow-hidden bg-[var(--surface,#f8fafc)] dark:bg-[var(--card,#09090b)] block border border-[var(--border,#e2e8f0)] shadow-xs hover:shadow-lg transition-all`}
                  style={igRadiusStyle}
                >
                  <img
                    src={post.imageUrl}
                    alt={post.caption || `Instagram post ${i + 1}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-black/65 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center text-white p-3 text-center backdrop-blur-[2px]">
                    <InstagramIcon className="w-6 h-6 mb-2 drop-shadow-md text-white" />
                    {post.caption && (
                      <span className="text-xs font-semibold line-clamp-2 leading-tight tracking-tight drop-shadow-md mb-2">
                        {post.caption}
                      </span>
                    )}

                    <div className="flex flex-col gap-1.5 w-full max-w-[140px]">
                      <button
                        type="button"
                        suppressHydrationWarning
                        onClick={(e) => {
                          e.preventDefault();
                          setShowEmbedModal(true);
                        }}
                        className="text-[10px] font-bold uppercase tracking-wider py-1 px-2.5 rounded bg-white text-black hover:bg-neutral-200 transition-colors cursor-pointer shadow-xs"
                      >
                        Watch Reel
                      </button>
                      <a
                        href={currentPostUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] font-bold uppercase tracking-wider text-white/90 hover:text-white transition-colors flex items-center justify-center gap-1 font-mono"
                      >
                        Open on IG ↗
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Modal Lightbox for Instant Reel Embed Playback */}
        {showEmbedModal && (
          <div
            className="fixed inset-0 z-[99999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
            onClick={() => setShowEmbedModal(false)}
          >
            <div
              className="relative w-full max-w-[540px] max-h-[90vh] bg-white dark:bg-neutral-950 rounded-2xl shadow-2xl p-4 overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-neutral-100 dark:border-neutral-800">
                <span className="text-xs font-bold font-mono tracking-wider uppercase text-neutral-500">
                  Instagram Reel Embed • @lexido.in
                </span>
                <button
                  type="button"
                  suppressHydrationWarning
                  onClick={() => setShowEmbedModal(false)}
                  className="p-1 rounded-full text-neutral-500 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div
                className="w-full flex justify-center"
                dangerouslySetInnerHTML={{ __html: DEFAULT_TESTING_EMBED_HTML }}
              />
            </div>
          </div>
        )}
      </div>
    </SectionShell>
  );
}

export function BrandStorySection({ config }: { config: BaseSectionConfig & any }) {
  return (
    <SectionShell config={config} className="bg-[var(--surface,#f8fafc)]">
      <div className="max-w-4xl mx-auto text-center py-8">
        <span className="text-xs font-bold tracking-widest text-[var(--accent,#6366f1)] uppercase mb-2 block">OUR PHILOSOPHY</span>
        <h2 className="text-3xl font-extrabold text-[var(--foreground,#0f172a)] font-heading mb-4">SUSTAINABLE LUXURY WITHOUT COMPROMISE</h2>
        <p className="text-base text-[var(--muted-foreground,#64748b)] leading-relaxed mb-6 max-w-2xl mx-auto">
          Founded in 2022, our atelier works exclusively with certified zero-emission fabric mills in Northern Italy to create wardrobe staples that last generations.
        </p>
        <span className="font-serif italic text-lg text-[var(--primary,#0f172a)] font-bold">— Mateo Rossi, Founder</span>
      </div>
    </SectionShell>
  );
}

export function EditorialBannerSection({ config }: { config: EditorialBannerConfig & any }) {
  const layout = config.layout || 'manifesto-card';

  const radiusMap: Record<string, string> = {
    none: 'rounded-none',
    small: 'rounded-lg',
    medium: 'rounded-2xl',
    large: 'rounded-3xl',
    xlarge: 'rounded-[32px]',
    full: 'rounded-full',
  };
  const radiusClass = radiusMap[String(config.cardRadius || '')] || (config.cardRadiusPx !== undefined ? '' : 'rounded-2xl');
  const radiusStyle = config.cardRadiusPx !== undefined ? { borderRadius: `${config.cardRadiusPx}px` } : {};

  const shadowMap: Record<string, string> = {
    none: 'shadow-none',
    sm: 'shadow-sm',
    md: 'shadow-md',
    lg: 'shadow-lg',
    xl: 'shadow-xl',
    '2xl': 'shadow-2xl',
  };
  const shadowClass = shadowMap[String(config.cardShadow || '')] || (config.containerWidth !== 'full' ? 'shadow-md' : '');

  // Extract checklist items if provided as array or newline text string
  const checklist: string[] = Array.isArray(config.checklistItems) && config.checklistItems.length > 0
    ? config.checklistItems
    : typeof config.checklistText === 'string' && config.checklistText.trim()
    ? config.checklistText.split('\n').map((s: string) => s.trim()).filter(Boolean)
    : ['LUXURY MAGNETIC BOX', 'EMBOSSED BRAND TAGS', 'HAND-SIGNED THANK-YOU CARD'];

  const alignClass = getNineAlignmentClasses(config.contentAlignment || config.headingAlignment || 'middle-left').all;

  // Variation 1: Manifesto Card (Dark Box Split - Screenshot 1)
  if (layout === 'manifesto-card' || layout === 'dark-split') {
    return (
      <SectionShell config={config}>
        <div
          className={`grid grid-cols-1 lg:grid-cols-2 overflow-hidden border border-zinc-200 dark:border-zinc-800 ${radiusClass} ${shadowClass}`}
          style={radiusStyle}
        >
          {/* Black Manifesto Card */}
          <div className={`bg-black text-white p-8 sm:p-12 lg:p-16 flex flex-col ${alignClass}`}>
            {config.eyebrow && (
              <span className="text-xs font-semibold tracking-[0.25em] uppercase text-zinc-400 mb-4 block">
                {config.eyebrow}
              </span>
            )}
            <h2 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight font-heading leading-tight uppercase mb-6 text-white">
              {config.heading || 'Not a brand. A way of moving.'}
            </h2>
            <p className="text-sm sm:text-base text-zinc-300 font-normal leading-relaxed mb-8 max-w-xl">
              {config.description ||
                'LEXIDO is a study in restraint. We obsess over weight, drape, and the way a garment lives on the body. Every piece is cut to outlast trend — built in India, designed for the rest of the world.'}
            </p>
            {config.primaryCtaText && (
              <div>
                <Link
                  href={config.primaryCtaUrl || '/about'}
                  className="inline-flex items-center gap-2 border border-white bg-black text-white hover:bg-white hover:text-black transition-all px-6 py-3.5 text-xs font-bold uppercase tracking-widest cursor-pointer"
                >
                  {config.primaryCtaText} <ArrowRight className="w-4 h-4 ml-1" />
                </Link>
              </div>
            )}
          </div>

          {/* Right Media Image */}
          <div className="relative min-h-[350px] lg:min-h-[500px] bg-zinc-900">
            <img
              src={
                config.image ||
                'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1200&auto=format&fit=crop'
              }
              alt={config.heading || 'Editorial Campaign'}
              className="w-full h-full object-cover object-center"
            />
          </div>
        </div>
      </SectionShell>
    );
  }

  // Variation 2: Ritual Checklist (Image + Bullet Points - Screenshot 2)
  if (layout === 'ritual-checklist' || layout === 'checklist-split') {
    return (
      <SectionShell config={config} className="p-0">
        <div
          className={`grid grid-cols-1 lg:grid-cols-2 overflow-hidden border border-zinc-200 dark:border-zinc-800 ${radiusClass}`}
          style={radiusStyle}
        >
          {/* Left Media Image */}
          <div className="relative min-h-[350px] lg:min-h-[500px] order-2 lg:order-1">
            <img
              src={
                config.image ||
                'https://images.unsplash.com/photo-1544441893-675973e31985?q=80&w=1200&auto=format&fit=crop'
              }
              alt={config.heading || 'The Ritual'}
              className="w-full h-full object-cover"
            />
          </div>

          {/* Right White Content Box */}
          <div className={`bg-white text-black p-8 sm:p-12 lg:p-16 flex flex-col ${alignClass} order-1 lg:order-2`}>
            {config.eyebrow && (
              <span className="text-xs font-semibold tracking-[0.25em] uppercase text-zinc-500 mb-4 block">
                {config.eyebrow}
              </span>
            )}
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight font-heading leading-tight uppercase mb-6 text-black">
              {config.heading || 'THE RITUAL'}
            </h2>
            <p className="text-sm sm:text-base text-zinc-600 font-normal leading-relaxed mb-8 max-w-xl">
              {config.description ||
                'A LEXIDO box arrives sealed in matte black, monogrammed with embossed silver. Inside — your piece, wrapped in archival tissue, a hand-numbered tag, and a thank-you card signed by our design team.'}
            </p>

            {/* Square Bullet Points List */}
            <div className="space-y-3.5 pt-2">
              {checklist.map((item, idx) => (
                <div key={idx} className="flex items-center gap-3 text-xs sm:text-sm font-bold uppercase tracking-wider text-black">
                  <span className="w-2 h-2 bg-black flex-shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>

            {config.primaryCtaText && (
              <div className="pt-8">
                <Link
                  href={config.primaryCtaUrl || '/about'}
                  className="inline-flex items-center gap-2 border border-black bg-black text-white hover:bg-zinc-800 transition-all px-6 py-3 text-xs font-bold uppercase tracking-widest"
                >
                  {config.primaryCtaText} <ArrowRight className="w-4 h-4 ml-1" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </SectionShell>
    );
  }

  // Standard Image Left / Image Right Fallback
  const isImageRight = layout === 'image-right';

  return (
    <SectionShell config={config}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div
          className={`overflow-hidden border border-zinc-200 shadow-md aspect-[4/3] ${isImageRight ? 'order-1 lg:order-2' : ''} ${radiusClass}`}
          style={radiusStyle}
        >
          <img
            src={config.image || 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=1200&auto=format&fit=crop'}
            alt=""
            className="w-full h-full object-cover"
          />
        </div>
        <div className={isImageRight ? 'order-2 lg:order-1' : ''}>
          {config.badgeText && (
            <span className="bg-black text-white text-xs font-bold px-3 py-1 uppercase tracking-wider mb-3 inline-block">
              {config.badgeText}
            </span>
          )}
          {config.eyebrow && (
            <span className="text-xs font-semibold tracking-[0.25em] uppercase text-zinc-500 mb-2 block">
              {config.eyebrow}
            </span>
          )}
          <h2 className="text-3xl sm:text-5xl font-black tracking-tight font-heading uppercase mb-4 text-black">
            {config.heading || 'CRAFTED WITH INTENTION & PURPOSE'}
          </h2>
          <p className="text-base text-zinc-600 mb-8 leading-relaxed">
            {config.description || 'Every garment is ethically sourced from organic cotton farms and crafted in zero-emission ateliers.'}
          </p>
          <ThemeButton href={config.primaryCtaUrl || '/about'} variant="primary" size="lg">
            {config.primaryCtaText || 'READ OUR MANIFESTO'}
          </ThemeButton>
        </div>
      </div>
    </SectionShell>
  );
}

export function PressMentionsSection({ config }: { config: BaseSectionConfig & any }) {
  return (
    <SectionShell config={config} className="bg-[var(--primary,#0f172a)] text-white">
      <div className="max-w-3xl mx-auto text-center py-6">
        <p className="text-xl sm:text-2xl font-serif italic text-slate-200 mb-4">
          "Redefining modern luxury tailoring with unrivaled European craftsmanship and sustainable textiles."
        </p>
        <span className="text-xs font-extrabold tracking-widest text-[var(--accent,#6366f1)] uppercase">VOGUE EDITORIAL 2026</span>
      </div>
    </SectionShell>
  );
}
