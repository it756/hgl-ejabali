export type ColorMode = 'light' | 'dark';

export const COLOR_MODE_STORAGE_KEY = 'ejabali-color-mode';

// Runs inline in <head> so the saved (or system) mode is on <html> before first paint.
export const COLOR_MODE_SCRIPT = `(function(){try{var s=localStorage.getItem("${COLOR_MODE_STORAGE_KEY}");var d=s?s==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;
