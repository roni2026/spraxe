'use client';

import { useLocale } from '@/components/locale-provider';

export default function LocaleToggle() {
  const { language, switchLanguage } = useLocale();
  const bangla = language === 'bn';
  return (
    <button
      type="button"
      onClick={switchLanguage}
      lang={bangla ? 'en' : 'bn'}
      aria-label={bangla ? 'English' : 'বাংলা'}
      className="min-h-9 min-w-10 rounded-lg border border-white/50 px-1.5 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2"
    >
      {bangla ? 'EN' : 'বাংলা'}
    </button>
  );
}
