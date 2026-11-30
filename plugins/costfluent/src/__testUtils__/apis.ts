import type {
  AppLanguageApi,
  TranslationApi,
} from '@backstage/frontend-plugin-api';

import de from '../translations/de';

/** The app's language, as an app whose language picker is set to `language` answers it. */
export function appLanguage(language: string): AppLanguageApi {
  return {
    getAvailableLanguages: () => ({ languages: ['en', 'de'] }),
    getLanguage: () => ({ language }),
    setLanguage: () => undefined,
    language$: () => ({
      subscribe: () => ({ unsubscribe: () => undefined, closed: false }),
      [Symbol.observable]() {
        return this;
      },
    }),
  };
}

/**
 * A translation API that answers in German from the card's own German messages, filling each
 * `{{placeholder}}` from the options as i18next does.
 */
export function germanTranslationApi(): TranslationApi {
  const messages: Record<string, string> = de;
  const t = (key: string, options?: Record<string, string>) =>
    (messages[key] ?? key).replace(
      /\{\{(\w+)\}\}/g,
      (_, name: string) => options?.[name] ?? '',
    );
  return {
    // The API's translation function is typed per message ref; this one serves the card's alone.
    getTranslation: () => ({ ready: true, t }) as never,
    translation$: () => ({
      subscribe: () => ({ unsubscribe: () => undefined, closed: false }),
      [Symbol.observable]() {
        return this;
      },
    }),
  };
}
