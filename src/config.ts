// Adresse du relais Cloudflare (le Worker du dossier worker/).
// Surchargeable au moment du build avec EXPO_PUBLIC_API_URL.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://fleuris.abdenour-amroun.workers.dev').replace(/\/$/, '');

// Jeton optionnel partagé avec le relais (secret APP_TOKEN côté Worker).
export const APP_TOKEN = process.env.EXPO_PUBLIC_APP_TOKEN || '';
