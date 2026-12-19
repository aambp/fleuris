import type { Species } from './types';

export function displayName(s: Species): string {
  return s.commonNames[0] || s.scientificName;
}

export function percent(score: number): string {
  return `${Math.round(Math.max(0, Math.min(1, score)) * 100)} %`;
}

export function confidenceLabel(score: number): string {
  if (score >= 0.6) return 'Très probable';
  if (score >= 0.25) return 'Possible';
  return 'Peu probable';
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function wikipediaUrl(s: Species): string {
  return `https://fr.wikipedia.org/w/index.php?search=${encodeURIComponent(s.scientificName)}`;
}
