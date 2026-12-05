// Tema de la app: Sistema, Claro u Oscuro (Perfil › Apariencia, `segm('tema')` de
// ap.js). «Sistema» sigue el claro u oscuro del teléfono y cambia con él
// (decisión del dueño, 6-dic-2026). Quien ya había elegido Claro u Oscuro lo
// conserva; quien nunca eligió queda en Sistema.
import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'analistas-dark-mode';

export type ThemeMode = 'system' | 'light' | 'dark';

interface DarkModeContextType {
  isDark: boolean;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  toggleDark: () => void;
}

const DarkModeContext = createContext<DarkModeContextType>({
  isDark: true,
  mode: 'system',
  setMode: () => {},
  toggleDark: () => {},
});

/** Lo guardado: 'true' / 'false' (Oscuro / Claro, como antes) o 'system'. */
const fromStored = (v: string | null): ThemeMode => (v === 'true' ? 'dark' : v === 'false' ? 'light' : 'system');
const toStored = (m: ThemeMode) => (m === 'dark' ? 'true' : m === 'light' ? 'false' : 'system');

export function DarkModeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(v => setModeState(fromStored(v))).catch(() => {});
  }, []);

  // La barra inferior, las hojas y los avisos los dibuja el sistema: hay que
  // decirle qué tema eligió la persona en la app, o los pintaría con el tema
  // del teléfono (barra clara sobre app oscura). En «Sistema» se le devuelve
  // el control al teléfono, y `useColorScheme` avisa cuando cambia.
  useEffect(() => {
    Appearance.setColorScheme(mode === 'system' ? null : mode);
  }, [mode]);

  const isDark = mode === 'system' ? scheme !== 'light' : mode === 'dark';

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    AsyncStorage.setItem(STORAGE_KEY, toStored(m)).catch(() => {});
  }, []);

  const toggleDark = useCallback(() => setMode(isDark ? 'light' : 'dark'), [isDark, setMode]);

  return (
    <DarkModeContext.Provider value={{ isDark, mode, setMode, toggleDark }}>
      {children}
    </DarkModeContext.Provider>
  );
}

export function useDarkMode() {
  return useContext(DarkModeContext);
}
