 export interface Source {
  id: string;
  title: string;
  url: string;
  type: string;
  details: string;
  reliability: string;
}

export interface AiesecFields {
  status: 'Non documenté' | 'Potentiel identifié' | 'Contact envisagé' | 'Discussion en cours' | 'Partenariat confirmé';
  note: string;
}

export interface Campus {
  id: string;
  name: string;
  campus: string;
  type: string;
  status: 'Public' | 'Privé' | 'À vérifier' | string;
  arr?: string;
  quartier?: string;
  address?: string;
  lat?: number | null;
  lon?: number | null;
  domains?: string;
  fields?: string;
  site?: string;
  email?: string;
  phone?: string;
  src?: string;
  verify?: string;
  comments?: string;
  mapQuery?: string;
  sources?: Source[];
  aiesec: AiesecFields;
}

export interface UnresolvedRecord {
  id: string;
  name: string;
  address: string;
  sourceIds: string[];
  reason: string;
  searchNotes: string;
  nextStep: string;
  status: string;
}

export interface Dataset {
  updatedAt: string;
  scope: string;
  records: Campus[];
  unresolved: UnresolvedRecord[];
  sources: Record<string, Source>;
}

export interface Filters {
  query: string;
  status: string[];
  type: string[];
  domain: string[];
  zone: string[];
}

export const DEFAULT_FILTERS: Filters = { query: '', status: [], type: [], domain: [], zone: [] };

export const splitTags = (value?: string) => (value || '')
  .split(/[;,|]/)
  .map((tag) => tag.trim())
  .filter(Boolean);

export const domainList = (records: Campus[]) => [...new Set(records.flatMap((record) => splitTags(record.domains)))].sort((a, b) => a.localeCompare(b, 'fr'));

export const zoneList = (records: Campus[]) => [...new Set(records.flatMap((record) => [record.arr, record.quartier]).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'fr'));

export function filterRecords(records: Campus[], filters: Filters): Campus[] {
  const needle = filters.query.trim().toLocaleLowerCase('fr');
  return records.filter((record) => {
    if (filters.status.length && !filters.status.includes(record.status)) return false;
    if (filters.type.length && !filters.type.includes(record.type)) return false;
    if (filters.domain.length && !splitTags(record.domains).some((domain) => filters.domain.includes(domain))) return false;
    if (filters.zone.length && !filters.zone.some((zone) => record.arr === zone || record.quartier === zone)) return false;
    if (!needle) return true;
    const haystack = [record.id, record.name, record.campus, record.address, record.arr, record.quartier, record.domains, record.fields]
      .filter(Boolean).join(' ').toLocaleLowerCase('fr');
    return haystack.includes(needle);
  });
}

export function isMappable(record: Campus): boolean {
  return Number.isFinite(record.lat) && Number.isFinite(record.lon)
    && (record.lat as number) >= -90 && (record.lat as number) <= 90
    && (record.lon as number) >= -180 && (record.lon as number) <= 180;
}

export function summarize(records: Campus[]) {
  const publicCount = records.filter((record) => record.status === 'Public').length;
  const privateCount = records.filter((record) => record.status === 'Privé').length;
  const mappableCount = records.filter(isMappable).length;
  const statusCounts = records.reduce<Record<string, number>>((counts, record) => {
    const label = record.status || 'Information non renseignée';
    counts[label] = (counts[label] || 0) + 1;
    return counts;
  }, {});
  const domainCounts = domainList(records).map((domain) => ({
    domain,
    count: records.filter((record) => splitTags(record.domains).includes(domain)).length,
  })).sort((a, b) => b.count - a.count || a.domain.localeCompare(b.domain, 'fr'));
  return { total: records.length, publicCount, privateCount, mappableCount, statusCounts, domainCounts };
}

export const mapsSearchUrl = (record: Campus) => {
  const query = record.mapQuery || [record.name, record.campus, record.address, 'Cotonou, Bénin'].filter(Boolean).join(' ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
};

export function normalizeSheetRecord(raw: Record<string, unknown>, index: number): Campus {
  const numeric = (value: unknown) => {
    if (value === '' || value == null) return null;
    const normalized = String(value).trim().replace(',', '.');
    const number = Number(normalized);
    return Number.isFinite(number) ? number : null;
  };
  return {
    id: String(raw.ID || `SYNC-${index + 1}`),
    name: String(raw.Nom_etablissement || raw.name || ''),
    campus: String(raw.Nom_campus || raw.campus || ''),
    type: String(raw.Type_etablissement || raw.type || ''),
    status: String(raw.Statut || raw.status || 'À vérifier'),
    arr: String(raw.Arrondissement || raw.arr || ''),
    quartier: String(raw.Quartier || raw.quartier || ''),
    address: String(raw.Adresse || raw.address || ''),
    lat: numeric(raw.Latitude ?? raw.lat),
    lon: numeric(raw.Longitude ?? raw.lon),
    domains: String(raw.Domaines_formation || raw.domains || ''),
    fields: String(raw.Filieres_principales || raw.fields || ''),
    site: String(raw.Site_web || raw.site || ''),
    email: String(raw.Email || raw.email || ''),
    phone: String(raw.Telephone || raw.phone || ''),
    src: String(raw.Source_principale || raw.src || ''),
    verify: String(raw.Statut_verification || raw.verify || 'À vérifier'),
    comments: String(raw.Commentaires || raw.comments || ''),
    aiesec: { status: 'Non documenté', note: '' },
  };
}

export function exportCsv(records: Campus[]): string {
  const columns = ['ID', 'Nom_etablissement', 'Nom_campus', 'Type_etablissement', 'Statut', 'Adresse', 'Arrondissement', 'Quartier', 'Latitude', 'Longitude', 'Domaines_formation', 'Filieres_principales', 'Site_web', 'Email', 'Telephone', 'Source_principale', 'Statut_verification', 'Commentaires', 'Lien_Google_Maps'];
  const quote = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const rows = records.map((record) => [record.id, record.name, record.campus, record.type, record.status, record.address, record.arr, record.quartier, record.lat, record.lon, record.domains, record.fields, record.site, record.email, record.phone, record.src, record.verify, record.comments, mapsSearchUrl(record)].map(quote).join(','));
  return `\uFEFF${columns.map(quote).join(',')}\r\n${rows.join('\r\n')}`;
}

export function exportKml(records: Campus[]): string {
  const placemarks = records.filter(isMappable).map((record) => {
    const description = [record.status, record.address, record.domains].filter(Boolean).join(' — ');
    return `<Placemark><name>${xmlEscape(record.name)} — ${xmlEscape(record.campus)}</name><description>${xmlEscape(description)}</description><Point><coordinates>${record.lon},${record.lat},0</coordinates></Point></Placemark>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Campus Atlas — Cotonou</name>${placemarks}</Document></kml>`;
}

function xmlEscape(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}
