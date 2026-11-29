'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { SiteDesignTokens } from '@/types/cms';
import { defaultSiteDesignTokens } from '@/lib/cms/defaults';
import { getSiteDesignTokens } from '@/lib/cms/service';

interface ThemeVariableContextValue {
  tokens: SiteDesignTokens;
  updateTokens: (newTokens: SiteDesignTokens) => void;
}

export interface ThemeVariableProviderProps {
  children: React.ReactNode;
  initialTokens?: SiteDesignTokens;
}

const ThemeVariableContext = createContext<ThemeVariableContextValue | null>(null);

export function ThemeVariableProvider({ children, initialTokens }: ThemeVariableProviderProps) {
  const [tokens, setTokens] = useState<SiteDesignTokens>(initialTokens || defaultSiteDesignTokens);

  const applyCssVariables = useCallback((t: SiteDesignTokens) => {
    if (typeof document === 'undefined') return;

    const root = document.documentElement;

    // Purge any stale client-side theme overrides left in localStorage by third-party packages
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('theme');
        localStorage.removeItem('next-themes');
        localStorage.removeItem('themeMode');
      } catch {}
    }

    // 0. Theme Mode Enforcement (Strictly Admin-Controlled; ignores visitor device OS theme unless explicitly set to 'system')
    const themeMode = t.themeMode || 'light';
    const isDark =
      themeMode === 'dark' ||
      (themeMode === 'system' &&
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);

    if (isDark) {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
      root.style.colorScheme = 'dark';
    } else {
      // Strict Light Mode (Default) - Visitor phone/desktop dark mode is 100% ignored
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'light');
      root.style.colorScheme = 'light';
    }

    // Apply Global Typography Tokens
    const headingFontVal = t.headingFont || t.primaryFont || "'Clash Display', 'Helvetica Now Display', sans-serif";
    const bodyFontVal = t.paragraphFont || t.primaryFont || "'Helvetica Now Display', 'Plus Jakarta Sans', sans-serif";
    const accentFontVal = t.accentFont || "'Cinzel', serif";
    const monoFontVal = t.monoFont || "'JetBrains Mono', monospace";

    root.style.setProperty('--font-heading', headingFontVal);
    root.style.setProperty('--heading-font', headingFontVal);
    root.style.setProperty('--primary-font', headingFontVal);

    root.style.setProperty('--font-body', bodyFontVal);
    root.style.setProperty('--font-sans', bodyFontVal);
    root.style.setProperty('--font-para', bodyFontVal);
    root.style.setProperty('--paragraph-font', bodyFontVal);

    root.style.setProperty('--font-accent', accentFontVal);
    root.style.setProperty('--accent-font', accentFontVal);

    root.style.setProperty('--font-mono', monoFontVal);
    root.style.setProperty('--mono-font', monoFontVal);

    if (document.body) {
      document.body.style.fontFamily = bodyFontVal;
      if (isDark) {
        document.body.style.backgroundColor = t.backgroundColor && t.backgroundColor !== '#ffffff' ? t.backgroundColor : '#09090b';
        document.body.style.color = t.textColor && t.textColor !== '#000000' ? t.textColor : '#ffffff';
      } else {
        document.body.style.backgroundColor = t.backgroundColor || '#ffffff';
        document.body.style.color = t.textColor || '#09090b';
      }
    }
    const trackingMap: Record<string, string> = {
      tighter: '-0.05em',
      tight: '-0.025em',
      normal: '0em',
      wide: '0.05em',
      widest: '0.1em',
    };
    root.style.setProperty('--heading-tracking', trackingMap[t.headingTracking || 'tighter'] || '-0.04em');
    root.style.setProperty('--heading-transform', t.headingTransform || 'uppercase');
    root.style.setProperty('--heading-weight', t.headingWeight || '800');

    const scaleMap: Record<string, string> = {
      compact: '0.9',
      normal: '1.0',
      editorial: '1.1',
      grand: '1.25',
    };
    const scaleVal = scaleMap[t.typographyScale || 'normal'] || '1.0';
    root.style.setProperty('--typography-scale', scaleVal);
    root.setAttribute('data-typography-scale', t.typographyScale || 'normal');

    // Apply Root Color Variables (Mutates Tailwind Semantic Theme Tokens globally)
    if (t.primaryColor) {
      root.style.setProperty('--primary', t.primaryColor);
      root.style.setProperty('--ring', t.primaryColor);
      root.style.setProperty('--cms-primary', t.primaryColor);
    }
    if (t.secondaryColor) {
      root.style.setProperty('--secondary', t.secondaryColor);
      root.style.setProperty('--cms-secondary', t.secondaryColor);
    }
    if (t.accentColor) {
      root.style.setProperty('--accent', t.accentColor);
      root.style.setProperty('--cms-accent', t.accentColor);
    }
    if (isDark) {
      root.style.setProperty('--background', '#09090b');
      root.style.setProperty('--cms-bg', '#09090b');
      root.style.setProperty('--foreground', '#ffffff');
      root.style.setProperty('--card-foreground', '#ffffff');
      root.style.setProperty('--popover-foreground', '#ffffff');
      root.style.setProperty('--cms-text', '#ffffff');
      root.style.setProperty('--price', '#ffffff');
      root.style.setProperty('--muted-foreground', '#a1a1aa');
      root.style.setProperty('--cms-muted-text', '#a1a1aa');
      root.style.setProperty('--card', '#18181b');
      root.style.setProperty('--popover', '#18181b');
      root.style.setProperty('--cms-surface', '#18181b');
      root.style.setProperty('--border', '#27272a');
      root.style.setProperty('--input', '#27272a');
    } else {
      root.style.setProperty('--background', t.backgroundColor || '#ffffff');
      root.style.setProperty('--cms-bg', t.backgroundColor || '#ffffff');
      root.style.setProperty('--foreground', t.textColor || '#09090b');
      root.style.setProperty('--card-foreground', t.textColor || '#09090b');
      root.style.setProperty('--popover-foreground', t.textColor || '#09090b');
      root.style.setProperty('--cms-text', t.textColor || '#09090b');
      root.style.setProperty('--price', t.textColor || '#09090b');
      root.style.setProperty('--muted-foreground', t.mutedTextColor || '#71717a');
      root.style.setProperty('--cms-muted-text', t.mutedTextColor || '#71717a');
      root.style.setProperty('--card', t.surfaceColor || '#ffffff');
      root.style.setProperty('--popover', t.surfaceColor || '#ffffff');
      root.style.setProperty('--cms-surface', t.surfaceColor || '#ffffff');
      root.style.setProperty('--border', t.borderColor || '#e4e4e7');
      root.style.setProperty('--input', t.borderColor || '#e4e4e7');
    }
    // Apply Global Border Line Tokens
    const borderWidthMap: Record<string, string> = {
      none: '0px',
      thin: '1px',
      medium: '2px',
      thick: '3px',
    };
    const bWidth = borderWidthMap[t.borderWidth || 'thin'] || '1px';
    const bColor = t.borderWidth === 'none' ? 'transparent' : (t.borderColor || '#e2e8f0');
    const bStyle = t.borderStyle || 'solid';

    root.style.setProperty('--border-width', bWidth);
    root.style.setProperty('--border-style', bStyle);
    root.style.setProperty('--border', bColor);
    root.style.setProperty('--input', bColor);
    root.style.setProperty('--cms-border', bColor);

    // Apply document attributes for site-wide borders, dividers & cards
    root.setAttribute('data-border-width', t.borderWidth || 'thin');
    root.setAttribute('data-section-dividers', t.sectionDividers || 'none');
    root.setAttribute('data-card-borders', t.cardBorders || 'bordered');

    if (t.destructiveColor) {
      root.style.setProperty('--destructive', t.destructiveColor);
      root.style.setProperty('--cms-destructive', t.destructiveColor);
    }

    // Apply Global Border Radius Tokens (Overriding Tailwind's --radius-* scale)
    const radiusScales: Record<string, Record<string, string>> = {
      none: {
        xs: '0px',
        sm: '0px',
        md: '0px',
        lg: '0px',
        xl: '0px',
        xxl: '0px',
        full: '0px',
        base: '0px',
      },
      sm: {
        xs: '1px',
        sm: '2px',
        md: '3px',
        lg: '4px',
        xl: '6px',
        xxl: '8px',
        full: '9999px',
        base: '4px',
      },
      md: {
        xs: '2px',
        sm: '4px',
        md: '6px',
        lg: '8px',
        xl: '12px',
        xxl: '16px',
        full: '9999px',
        base: '8px',
      },
      lg: {
        xs: '3px',
        sm: '6px',
        md: '8px',
        lg: '12px',
        xl: '16px',
        xxl: '24px',
        full: '9999px',
        base: '12px',
      },
      xl: {
        xs: '4px',
        sm: '8px',
        md: '12px',
        lg: '20px',
        xl: '28px',
        xxl: '36px',
        full: '9999px',
        base: '20px',
      },
      full: {
        xs: '9999px',
        sm: '9999px',
        md: '9999px',
        lg: '9999px',
        xl: '9999px',
        xxl: '9999px',
        full: '9999px',
        base: '9999px',
      },
    };

    const selectedRadius = radiusScales[t.borderRadius] || radiusScales.lg;
    root.style.setProperty('--radius-xs', selectedRadius.xs);
    root.style.setProperty('--radius-sm', selectedRadius.sm);
    root.style.setProperty('--radius-md', selectedRadius.md);
    root.style.setProperty('--radius-lg', selectedRadius.lg);
    root.style.setProperty('--radius-xl', selectedRadius.xl);
    root.style.setProperty('--radius-xxl', selectedRadius.xxl);
    root.style.setProperty('--radius-full', selectedRadius.full);
    root.style.setProperty('--radius', selectedRadius.base);
    root.style.setProperty('--cms-radius', selectedRadius.base);

    // Apply Elevation / Shadow Styles (Overriding Tailwind's --shadow-* scale)
    const shadowScales: Record<string, Record<string, string>> = {
      none: {
        xs: 'none',
        sm: 'none',
        md: 'none',
        lg: 'none',
        xl: 'none',
        base: 'none',
      },
      sm: {
        xs: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        sm: '0 1px 3px 0 rgb(0 0 0 / 0.08)',
        md: '0 2px 4px -1px rgb(0 0 0 / 0.06)',
        lg: '0 4px 6px -2px rgb(0 0 0 / 0.05)',
        xl: '0 8px 10px -3px rgb(0 0 0 / 0.05)',
        base: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
      },
      md: {
        xs: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        sm: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
        md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
        lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
        xl: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
        base: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
      },
      lg: {
        xs: '0 1px 3px 0 rgb(0 0 0 / 0.08)',
        sm: '0 2px 5px 0 rgb(0 0 0 / 0.1)',
        md: '0 8px 12px -2px rgb(0 0 0 / 0.12)',
        lg: '0 16px 24px -4px rgb(0 0 0 / 0.15)',
        xl: '0 28px 36px -8px rgb(0 0 0 / 0.18)',
        base: '0 16px 24px -4px rgb(0 0 0 / 0.15)',
      },
      glass: {
        xs: '0 2px 8px 0 rgba(0, 0, 0, 0.05)',
        sm: '0 4px 16px 0 rgba(0, 0, 0, 0.06)',
        md: '0 8px 24px 0 rgba(0, 0, 0, 0.09)',
        lg: '0 12px 36px 0 rgba(0, 0, 0, 0.12)',
        xl: '0 20px 48px 0 rgba(0, 0, 0, 0.16)',
        base: '0 8px 32px 0 rgba(0, 0, 0, 0.12)',
      },
    };

    const selectedShadow = shadowScales[t.shadowStyle] || shadowScales.md;
    root.style.setProperty('--shadow-xs', selectedShadow.xs);
    root.style.setProperty('--shadow-sm', selectedShadow.sm);
    root.style.setProperty('--shadow-md', selectedShadow.md);
    root.style.setProperty('--shadow-lg', selectedShadow.lg);
    root.style.setProperty('--shadow-xl', selectedShadow.xl);
    root.style.setProperty('--shadow', selectedShadow.base);
    root.style.setProperty('--cms-shadow', selectedShadow.base);
  }, []);

  const loadTokens = useCallback(async () => {
    const loaded = await getSiteDesignTokens();
    setTokens(loaded);
    applyCssVariables(loaded);
  }, [applyCssVariables]);

  useEffect(() => {
    if (initialTokens) {
      applyCssVariables(initialTokens);
    } else {
      loadTokens();
    }

    const handleUpdate = () => {
      loadTokens();
    };

    window.addEventListener('cms-tokens-updated', handleUpdate);
    return () => window.removeEventListener('cms-tokens-updated', handleUpdate);
  }, [loadTokens, initialTokens, applyCssVariables]);

  // Listen to OS device theme changes ONLY if admin explicitly enabled 'system' mode
  useEffect(() => {
    if (typeof window === 'undefined' || tokens.themeMode !== 'system') return;

    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
      const root = document.documentElement;
      if (e.matches) {
        root.classList.add('dark');
        root.style.colorScheme = 'dark';
      } else {
        root.classList.remove('dark');
        root.style.colorScheme = 'light';
      }
    };

    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, [tokens.themeMode]);

  const updateTokens = (newTokens: SiteDesignTokens) => {
    setTokens(newTokens);
    applyCssVariables(newTokens);
  };

  return (
    <ThemeVariableContext.Provider value={{ tokens, updateTokens }}>
      {children}
    </ThemeVariableContext.Provider>
  );
}

export function useThemeVariables() {
  const context = useContext(ThemeVariableContext);
  if (!context) {
    throw new Error('useThemeVariables must be used within ThemeVariableProvider');
  }
  return context;
}
