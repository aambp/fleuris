export type Organ = 'auto' | 'leaf' | 'flower' | 'fruit' | 'bark';

export interface Species {
  scientificName: string;
  commonNames: string[];
  family: string;
  genus: string;
  score: number;
  gbifId: string | null;
}

export interface Identification {
  id: string;
  date: string; // ISO
  organ: Organ;
  thumbnail: string | null; // data URI JPEG
  results: Species[];
}
