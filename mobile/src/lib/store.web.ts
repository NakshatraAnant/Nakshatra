/** Browser preview for development only. */
export const readText = () => localStorage.getItem('nk.prefs');
export const writeText = (text: string) => localStorage.setItem('nk.prefs', text);
