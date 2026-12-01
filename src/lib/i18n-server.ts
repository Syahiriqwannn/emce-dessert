import 'server-only';
import { cookies } from 'next/headers';
import { DICTS, LANG_COOKIE, toLang, type Lang } from './i18n';

/** Language chosen by the visitor (cookie), default Bahasa Melayu. */
export async function getLang(): Promise<Lang> {
  return toLang((await cookies()).get(LANG_COOKIE)?.value);
}

export async function getT() {
  const lang = await getLang();
  return { lang, t: DICTS[lang] };
}
