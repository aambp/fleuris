import { API_URL, APP_TOKEN } from './config';
import type { Organ, Species } from './types';

export class IdentifyError extends Error {}

export async function identify(photoUri: string, organ: Organ): Promise<Species[]> {
  const form = new FormData();
  // React Native accepte un objet { uri, name, type } comme fichier.
  form.append('image', { uri: photoUri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
  form.append('organ', organ);

  const headers: Record<string, string> = {};
  if (APP_TOKEN) headers['x-fleuris-token'] = APP_TOKEN;

  let res: Response;
  try {
    res = await fetch(`${API_URL}/identify`, { method: 'POST', body: form, headers });
  } catch {
    throw new IdentifyError('Pas de connexion. Vérifie ton réseau et réessaie.');
  }

  let body: any = null;
  try {
    body = await res.json();
  } catch {
    // réponse non JSON
  }
  if (!res.ok) {
    throw new IdentifyError(body?.message || `Le service a répondu ${res.status}. Réessaie plus tard.`);
  }
  return Array.isArray(body?.results) ? body.results : [];
}
