 import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTERS, exportCsv, exportKml, filterRecords, isMappable, normalizeSheetRecord, summarize, type Campus } from './model';

const sample: Campus[] = [
  { id: 'A', name: 'Institut public informatique', campus: 'Gbégamey', type: 'École publique', status: 'Public', quartier: 'Gbégamey', address: 'Rue 1', lat: 6.37, lon: 2.41, domains: 'Informatique; Gestion', fields: 'Réseaux; Développement', aiesec: { status: 'Non documenté', note: '' } },
  { id: 'B', name: 'Université privée de santé', campus: 'Akpakpa', type: 'Université privée', status: 'Privé', quartier: 'Akpakpa', address: 'Rue 2', lat: null, lon: null, domains: 'Santé; Sciences', fields: 'Soins infirmiers', aiesec: { status: 'Non documenté', note: '' } },
  { id: 'C', name: 'Institut privé de gestion', campus: 'Gbégamey', type: 'École privée', status: 'Privé', quartier: 'Gbégamey', address: 'Rue 3', domains: 'Gestion', fields: 'Finance', aiesec: { status: 'Non documenté', note: '' } },
];

describe('filtres combinables', () => {
  it('filtre le statut', () => expect(filterRecords(sample, { ...DEFAULT_FILTERS, status: ['Privé'] }).map((x) => x.id)).toEqual(['B', 'C']));
  it('filtre le domaine', () => expect(filterRecords(sample, { ...DEFAULT_FILTERS, domain: ['Informatique'] }).map((x) => x.id)).toEqual(['A']));
  it('filtre la zone', () => expect(filterRecords(sample, { ...DEFAULT_FILTERS, zone: ['Gbégamey'] }).map((x) => x.id)).toEqual(['A', 'C']));
  it('recherche aussi dans les filières', () => expect(filterRecords(sample, { ...DEFAULT_FILTERS, query: 'infirmiers' }).map((x) => x.id)).toEqual(['B']));
  it('combine statut, domaine et zone simultanément', () => expect(filterRecords(sample, { query: '', status: ['Privé'], type: [], domain: ['Gestion'], zone: ['Gbégamey'] }).map((x) => x.id)).toEqual(['C']));
  it('réinitialise à la liste complète', () => expect(filterRecords(sample, DEFAULT_FILTERS)).toHaveLength(3));
});

describe('données cartographiques et export', () => {
  it('refuse les coordonnées absentes ou hors bornes', () => {
    expect(sample.filter(isMappable).map((x) => x.id)).toEqual(['A']);
    expect(isMappable({ ...sample[0], lat: 99 })).toBe(false);
  });
  it('calcule les indicateurs à partir des seules lignes filtrées', () => {
    expect(summarize(sample)).toMatchObject({ total: 3, publicCount: 1, privateCount: 2, mappableCount: 1 });
  });
  it('exporte les adresses en CSV et uniquement les points géolocalisés en KML', () => {
    expect(exportCsv(sample)).toContain('Rue 2');
    const kml = exportKml(sample);
    expect(kml).toContain('<name>Institut public informatique — Gbégamey</name>');
    expect(kml).not.toContain('Université privée de santé');
  });
  it('lit les coordonnées décimales au format français depuis Sheets', () => {
    const record = normalizeSheetRecord({ ID: 'X', Nom_etablissement: 'École', Latitude: '6,35527', Longitude: '2,40805' }, 0);
    expect(record).toMatchObject({ lat: 6.35527, lon: 2.40805 });
    expect(isMappable(record)).toBe(true);
  });
});
