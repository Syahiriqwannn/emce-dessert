'use client';
import { createContext, useContext } from 'react';
import { useRouter } from 'next/navigation';
import { DICTS, LANG_COOKIE, type Lang } from '@/lib/i18n';

const LangContext = createContext<Lang>('ms');

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

/** Current language + its dictionary, for client components. */
export function useT() {
  const lang = useContext(LangContext);
  return { lang, t: DICTS[lang] };
}

/** BM | EN switch (saves the choice in a cookie for a year). */
export function LangToggle() {
  const { lang, t } = useT();
  const router = useRouter();
  const set = (l: Lang) => {
    if (l === lang) return;
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };
  return (
    <div className="lang-toggle" role="group" aria-label={t.nav.language}>
      <button type="button" className={lang === 'ms' ? 'on' : ''} aria-pressed={lang === 'ms'} onClick={() => set('ms')}>BM</button>
      <button type="button" className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} onClick={() => set('en')}>EN</button>
    </div>
  );
}
