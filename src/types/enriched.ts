import type { Bestellpositionen, Bestellungen } from './app';

export type EnrichedBestellungen = Bestellungen & {
  hauptpaketName: string;
  extrasName: string;
};

export type EnrichedBestellpositionen = Bestellpositionen & {
  leihgeschirrName: string;
  bestellungName: string;
  allergeneName: string;
};
