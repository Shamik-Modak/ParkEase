import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AssistedModeContext = createContext(null);

export const AssistedModeProvider = ({ children }) => {
  const [assistedMode, setAssistedModeState] = useState(() => {
    try {
      return localStorage.getItem('parkease_assisted_mode') === 'true';
    } catch {
      return false;
    }
  });

  // Track which drop-off IDs have already triggered a proximity alert in this session
  const [alertedDropOffIds, setAlertedDropOffIds] = useState(() => new Set());

  useEffect(() => {
    try {
      localStorage.setItem('parkease_assisted_mode', assistedMode ? 'true' : 'false');
    } catch {
      // Ignore storage quota errors
    }
  }, [assistedMode]);

  const setAssistedMode = useCallback((val) => {
    setAssistedModeState(Boolean(val));
  }, []);

  const toggleAssistedMode = useCallback(() => {
    setAssistedModeState((prev) => !prev);
  }, []);

  const markDropOffAlerted = useCallback((id) => {
    setAlertedDropOffIds((prev) => {
      const next = new Set(prev);
      next.add(String(id));
      return next;
    });
  }, []);

  const hasAlertedDropOff = useCallback(
    (id) => alertedDropOffIds.has(String(id)),
    [alertedDropOffIds]
  );

  return (
    <AssistedModeContext.Provider
      value={{
        assistedMode,
        setAssistedMode,
        toggleAssistedMode,
        markDropOffAlerted,
        hasAlertedDropOff,
      }}
    >
      {children}
    </AssistedModeContext.Provider>
  );
};

export const useAssistedMode = () => {
  const ctx = useContext(AssistedModeContext);
  if (!ctx) throw new Error('useAssistedMode must be used within AssistedModeProvider');
  return ctx;
};
