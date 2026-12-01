import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getDictionary,
  getLanguageOption,
  INDIAN_LANGUAGES,
  type IndianLanguageCode,
  type LanguageOption,
  type UiDictionary,
} from '../i18n/indianLanguages';

export type AudienceMode = 'citizen' | 'officer';

interface LanguageContextValue {
  languageCode: IndianLanguageCode;
  language: LanguageOption;
  setLanguageCode: (code: IndianLanguageCode) => void;
  t: UiDictionary;
  audienceMode: AudienceMode;
  setAudienceMode: (mode: AudienceMode) => void;
  translateDynamicText: (text: string) => Promise<string>;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [languageCode, setLanguageCode] = useState<IndianLanguageCode>(() => {
    const saved =
      typeof window !== 'undefined'
        ? (window.localStorage.getItem('jansetu_lang') as IndianLanguageCode | null)
        : null;
    if (saved && INDIAN_LANGUAGES.some((l) => l.code === saved)) {
      return saved;
    }
    return 'en';
  });

  const [audienceMode, setAudienceMode] = useState<AudienceMode>(() => {
    const saved =
      typeof window !== 'undefined' ? window.localStorage.getItem('jansetu_audience_mode') : null;
    return saved === 'citizen' ? 'citizen' : 'officer';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('jansetu_lang', languageCode);
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = languageCode;
    }
  }, [languageCode]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('jansetu_audience_mode', audienceMode);
    }
  }, [audienceMode]);

  const language = getLanguageOption(languageCode);
  const t = getDictionary(languageCode);

  const translateDynamicText = useCallback(
    async (text: string): Promise<string> => {
      if (!text.trim() || languageCode === 'en') {
        return text;
      }
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          targetLanguage: `${language.englishName} (${language.nativeName})`,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        translatedText?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Translation service unavailable.');
      }
      return data.translatedText || text;
    },
    [language.englishName, language.nativeName, languageCode]
  );

  return (
    <LanguageContext.Provider
      value={{
        languageCode,
        language,
        setLanguageCode,
        t,
        audienceMode,
        setAudienceMode,
        translateDynamicText,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
