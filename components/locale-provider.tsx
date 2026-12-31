'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import translations from './storefront-bn.json';

type Language = 'en' | 'bn';
type Label = keyof typeof translations;
const storageKey = 'spraxe.language';
const LocaleContext = createContext<{
  language: Language;
  switchLanguage: () => void;
  t: (label: Label) => string;
} | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>('en');

  useEffect(() => {
    try {
      if (localStorage.getItem(storageKey) === 'bn') setLanguage('bn');
    } catch { /* Preferences still work in memory. */ }
    const sync = (event: StorageEvent) => {
      if (event.key === storageKey) setLanguage(event.newValue === 'bn' ? 'bn' : 'en');
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language === 'bn' ? 'bn-BD' : 'en-BD';
  }, [language]);

  const value = useMemo(() => ({
    language,
    t: (label: Label) => language === 'bn' ? translations[label] : label,
    switchLanguage: () => {
      const next = language === 'bn' ? 'en' : 'bn';
      setLanguage(next);
      try { localStorage.setItem(storageKey, next); } catch { /* Private browsing */ }
    },
  }), [language]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) throw new Error('LocaleProvider is required');
  return context;
}
