import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { translations } from '../translations';

const LanguageContext = createContext(null);

export const LanguageProvider = ({ children }) => {
  const [language, setLanguageState] = useState(() => {
    const saved = localStorage.getItem('parkease_lang');
    return ['en', 'hi', 'mr'].includes(saved) ? saved : 'en';
  });

  useEffect(() => {
    localStorage.setItem('parkease_lang', language);
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((lang) => {
    if (['en', 'hi', 'mr'].includes(lang)) {
      setLanguageState(lang);
    }
  }, []);

  const t = useCallback(
    (path) => {
      const parts = path.split('.');
      let current = translations[language] || translations.en;
      for (const part of parts) {
        if (current && Object.prototype.hasOwnProperty.call(current, part)) {
          current = current[part];
        } else {
          // Fallback to English
          let fb = translations.en;
          for (const p of parts) {
            fb = fb?.[p];
          }
          return fb ?? path;
        }
      }
      return current;
    },
    [language]
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
};
