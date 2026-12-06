import { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
    // CollectiQ uses a dark festive theme by default — always dark
    const [theme, setTheme] = useState('dark');

    useEffect(() => {
        // Always apply dark — the entire app uses the dark festive palette
        document.documentElement.classList.add('dark');
        localStorage.setItem('theme', 'dark');
    }, [theme]);

    return (
        <ThemeContext.Provider value={{ theme, setTheme }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    return useContext(ThemeContext);
}
