import React, { createContext, useState, useCallback } from 'react';
import { fr } from '../translations/fr';
import { en } from '../translations/en';

export const LanguageContext = createContext(null);

const dictionaries = { fr, en };
const STORAGE_KEY = 'trackmail_language_v2';

export const LanguageProvider = ({ children }) => {
  const [language, setLanguageState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'fr' ? 'fr' : 'en';
    } catch (e) {
      return 'en';
    }
  });

  const setLanguage = useCallback((lang) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch (e) {
      console.warn('[LanguageContext] Impossible de sauvegarder le choix de langue :', e);
    }
  }, []);

  // t('cle') renvoie la traduction dans la langue active.
  // Si la clé n'existe pas dans la langue active, on retombe sur le français,
  // puis sur la clé elle-même en dernier recours (jamais un écran vide).
  const t = useCallback((key) => {
    const dict = dictionaries[language] || dictionaries.fr;
    if (dict[key] !== undefined) return dict[key];
    if (dictionaries.fr[key] !== undefined) return dictionaries.fr[key];
    return key;
  }, [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};
