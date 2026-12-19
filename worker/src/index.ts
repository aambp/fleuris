// Relais Fleuris : reçoit une photo de l'appli, interroge Pl@ntNet avec la clé
// gardée côté serveur, et renvoie une réponse simplifiée en français.

export interface Env {
  PLANTNET_API_KEY: string;
  APP_TOKEN?: string;
}

export interface Species {
  scientificName: string;
  commonNames: string[];
  family: string;
  genus: string;
  score: number;
  gbifId: string | null;
}

export interface IdentifyResponse {
  results: Species[];
  remaining: number | null;
}

const PLANTNET_URL = 'https://my-api.plantnet.org/v2/identify/all';
const ORGANS = new Set(['auto', 'leaf', 'flower', 'fruit', 'bark']);
const MAX_BYTES = 10 * 1024 * 1024;
const NB_RESULTS = 3;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

function error(status: number, code: string, message: string): Response {
  return json({ error: code, message }, status);
}

// Transforme la réponse brute de Pl@ntNet en liste simple.
export function simplify(raw: any): IdentifyResponse {
  const results: Species[] = (Array.isArray(raw?.results) ? raw.results : [])
    .slice(0, NB_RESULTS)
    .map((r: any) => ({
      scientificName: String(r?.species?.scientificNameWithoutAuthor ?? r?.species?.scientificName ?? ''),
      commonNames: Array.isArray(r?.species?.commonNames) ? r.species.commonNames.map(String) : [],
      family: String(r?.species?.family?.scientificNameWithoutAuthor ?? r?.species?.family?.scientificName ?? ''),
      genus: String(r?.species?.genus?.scientificNameWithoutAuthor ?? r?.species?.genus?.scientificName ?? ''),
      score: typeof r?.score === 'number' ? r.score : 0,
      gbifId: r?.gbif?.id != null ? String(r.gbif.id) : null,
    }))
    .filter((s: Species) => s.scientificName !== '');
  const remaining = typeof raw?.remainingIdentificationRequests === 'number' ? raw.remainingIdentificationRequests : null;
  return { results, remaining };
}

export async function handle(request: Request, env: Env, fetchImpl: typeof fetch = fetch): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === '/health') return json({ ok: true });
  if (url.pathname !== '/identify') return error(404, 'not_found', 'Route inconnue.');
  if (request.method !== 'POST') return error(405, 'method_not_allowed', 'Utiliser POST.');

  if (env.APP_TOKEN && request.headers.get('x-fleuris-token') !== env.APP_TOKEN) {
    return error(401, 'unauthorized', 'Jeton de l\'appli invalide.');
  }
  if (!env.PLANTNET_API_KEY) return error(500, 'not_configured', 'Clé Pl@ntNet absente côté serveur.');

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return error(400, 'bad_request', 'Envoyer la photo en multipart/form-data (champ « image »).');
  }
  const image = form.get('image');
  if (!image || typeof image === 'string') return error(400, 'no_image', 'Aucune photo reçue.');
  const file = image as File;
  if (file.size > MAX_BYTES) return error(413, 'too_large', 'Photo trop lourde (10 Mo maximum).');
  const type = file.type || 'image/jpeg';
  if (type !== 'image/jpeg' && type !== 'image/png') return error(415, 'bad_type', 'Photo JPEG ou PNG uniquement.');

  const organField = form.get('organ');
  const organ = typeof organField === 'string' && ORGANS.has(organField) ? organField : 'auto';

  const upstream = new FormData();
  upstream.append('images', new Blob([await file.arrayBuffer()], { type }), 'photo.jpg');
  upstream.append('organs', organ);

  const target = new URL(PLANTNET_URL);
  target.searchParams.set('api-key', env.PLANTNET_API_KEY);
  target.searchParams.set('lang', 'fr');
  target.searchParams.set('nb-results', String(NB_RESULTS));
  target.searchParams.set('include-related-images', 'false');

  let res: Response;
  try {
    res = await fetchImpl(target.toString(), { method: 'POST', body: upstream });
  } catch {
    return error(502, 'upstream_unreachable', 'Le service de reconnaissance ne répond pas.');
  }

  if (res.status === 404) return json({ results: [], remaining: null } satisfies IdentifyResponse);
  if (res.status === 429) return error(429, 'quota', 'Quota du jour atteint, réessaie demain.');
  if (res.status === 401 || res.status === 403) return error(502, 'upstream_auth', 'Clé Pl@ntNet refusée.');
  if (!res.ok) return error(502, 'upstream_error', `Erreur du service de reconnaissance (${res.status}).`);

  return json(simplify(await res.json()));
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, env);
  },
};
