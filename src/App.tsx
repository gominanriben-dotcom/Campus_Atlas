 import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowDownToLine, ArrowUpRight, BookOpen, Building2, Check, ChevronDown,
  CircleHelp, Compass, Download, ExternalLink, FileSpreadsheet, Filter, GraduationCap,
  ListFilter, Map as MapIcon, MapPinned, Menu, RefreshCw, Search,
  Settings2, Sparkles, X,
} from 'lucide-react';
import database from './data.json';
import { MapView } from './MapView';
import {
  DEFAULT_FILTERS, domainList, zoneList, exportCsv, exportKml, filterRecords, isMappable,
  mapsSearchUrl, summarize, type Campus, type Dataset, type Filters, type UnresolvedRecord,
} from './model';
import { getAppsScriptJsonp, recordsFromSync } from './sync';

const initial = database as Dataset;
type Page = 'map' | 'directory' | 'analysis' | 'aiesec' | 'settings';
type LocalSettings = { endpoint: string; syncEnabled: boolean };
const SETTINGS_KEY = 'cotonou-campus-atlas-settings-v1';
const AIESEC_KEY = 'cotonou-campus-atlas-aiesec-v1';
const statusOptions = ['Non documenté', 'Potentiel identifié', 'Contact envisagé', 'Discussion en cours', 'Partenariat confirmé'] as const;

function readSettings(): LocalSettings {
  try { return { endpoint: '', syncEnabled: false, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; }
  catch { return { endpoint: '', syncEnabled: false }; }
}

function readAiesec(): Record<string, { status: Campus['aiesec']['status']; note: string }> {
  try { return JSON.parse(localStorage.getItem(AIESEC_KEY) || '{}'); }
  catch { return {}; }
}

export default function App() {
  const [page, setPage] = useState<Page>('map');
  const [records, setRecords] = useState<Campus[]>(initial.records);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [selected, setSelected] = useState<Campus | null>(null);
  const [settings, setSettings] = useState<LocalSettings>(readSettings);
  const [aiesecState, setAiesecState] = useState(readAiesec);
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState('');
  const [lastSync, setLastSync] = useState('');
  const [mobileNav, setMobileNav] = useState(false);

  useEffect(() => {
    setRecords((current) => current.map((record) => aiesecState[record.id] ? { ...record, aiesec: aiesecState[record.id] } : record));
  }, []);

  const filtered = useMemo(() => filterRecords(records, filters), [records, filters]);
  const onQuery = (query: string) => setFilters((value) => ({ ...value, query }));

  const sync = async () => {
    if (!settings.endpoint.trim()) {
      setSyncState('error');
      setSyncMessage('Ajoute d’abord l’URL de déploiement Apps Script dans Paramètres.');
      return;
    }
    setSyncState('syncing');
    setSyncMessage('Lecture de BASE_ETABLISSEMENTS…');
    try {
      const payload = await getAppsScriptJsonp(settings.endpoint.trim());
      const incoming = recordsFromSync(payload);
      if (!incoming.length) throw new Error('La feuille connectée ne contient aucune ligne exploitable.');
      setRecords(incoming.map((record) => aiesecState[record.id] ? { ...record, aiesec: aiesecState[record.id] } : record));
      setSyncState('success');
      setSyncMessage(`${incoming.length} fiches reçues depuis Google Sheets.`);
      setLastSync(new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
    } catch (error) {
      setSyncState('error');
      setSyncMessage(error instanceof Error ? error.message : 'La synchronisation a échoué.');
    }
  };

  const syncRef = useRef(sync);
  useEffect(() => { syncRef.current = sync; });

  useEffect(() => {
    if (!settings.syncEnabled || !settings.endpoint) return;
    void syncRef.current();
    const timer = window.setInterval(() => { void syncRef.current(); }, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [settings.endpoint, settings.syncEnabled]);

  const setAiesecStatus = (record: Campus, status: Campus['aiesec']['status']) => {
    const next = { ...aiesecState, [record.id]: { ...record.aiesec, status } };
    setAiesecState(next);
    localStorage.setItem(AIESEC_KEY, JSON.stringify(next));
    setRecords((current) => current.map((item) => item.id === record.id ? { ...item, aiesec: next[record.id] } : item));
    if (selected?.id === record.id) setSelected({ ...record, aiesec: next[record.id] });
  };

  const setAiesecNote = (record: Campus, note: string) => {
    const next = { ...aiesecState, [record.id]: { ...record.aiesec, note } };
    setAiesecState(next);
    localStorage.setItem(AIESEC_KEY, JSON.stringify(next));
    setRecords((current) => current.map((item) => item.id === record.id ? { ...item, aiesec: next[record.id] } : item));
    if (selected?.id === record.id) setSelected({ ...record, aiesec: next[record.id] });
  };

  const pageTitle: Record<Page, string> = { map: 'Carte', directory: 'Établissements', analysis: 'Analyse', aiesec: 'Opportunités AIESEC', settings: 'Paramètres' };
  const items: Array<{ id: Page; label: string; icon: typeof MapIcon }> = [
    { id: 'map', label: 'Carte', icon: MapIcon },
    { id: 'directory', label: 'Établissements', icon: Building2 },
    { id: 'analysis', label: 'Analyse', icon: Activity },
    { id: 'aiesec', label: 'Opportunités AIESEC', icon: Sparkles },
  ];

  return (
    <div className="app-shell">
      <aside className={`side-nav ${mobileNav ? 'is-open' : ''}`}>
        <div className="brand-lockup">
          <div className="brand-mark"><Compass size={21} strokeWidth={1.8} /></div>
          <div><strong>Campus Atlas</strong><span>Cotonou · Bénin</span></div>
          <button className="mobile-close icon-button" onClick={() => setMobileNav(false)} aria-label="Fermer le menu"><X size={18} /></button>
        </div>
        <div className="side-section-label">EXPLORATION</div>
        <nav className="nav-links" aria-label="Navigation principale">
          {items.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-link ${page === id ? 'active' : ''}`} onClick={() => { setPage(id); setMobileNav(false); }}><Icon size={18} strokeWidth={1.8} /><span>{label}</span>{id === 'directory' && <span className="nav-count">{records.length}</span>}</button>)}
        </nav>
        <div className="side-section-label side-section-spaced">GESTION</div>
        <button className={`nav-link ${page === 'settings' ? 'active' : ''}`} onClick={() => { setPage('settings'); setMobileNav(false); }}><Settings2 size={18} strokeWidth={1.8} /><span>Paramètres</span></button>
        <div className="sidebar-bottom">
          <div className="sidebar-note"><div className="note-icon"><BookOpen size={15} /></div><div><b>Des données vérifiables</b><p>Les localisations non confirmées ne sont pas placées sur la carte.</p></div></div>
          <div className="user-chip"><div className="user-avatar">CA</div><div><b>Atlas Cotonou</b><span>Base de travail</span></div><ChevronDown size={15} /></div>
        </div>
      </aside>
      {mobileNav && <button className="nav-backdrop" aria-label="Fermer le menu" onClick={() => setMobileNav(false)} />}
      <section className="main-column">
        <header className="topbar">
          <div className="topbar-left"><button className="mobile-menu icon-button" aria-label="Ouvrir le menu" onClick={() => setMobileNav(true)}><Menu size={19} /></button><span className="topbar-kicker">CAMPUS ATLAS</span><span className="topbar-slash">/</span><span className="topbar-current">{pageTitle[page]}</span></div>
          {(page === 'map' || page === 'directory') && <label className="global-search"><Search size={16} /><input value={filters.query} onChange={(event) => onQuery(event.target.value)} placeholder="Rechercher un établissement…" /></label>}
          <div className="topbar-actions"><div className={`sync-indicator ${syncState}`}><span />{syncState === 'success' ? 'Synchronisé' : syncState === 'syncing' ? 'Mise à jour…' : settings.syncEnabled ? 'Sync active' : 'Mode local'}</div><button className="icon-button help-button" title="À propos des données" onClick={() => setPage('settings')}><CircleHelp size={18} /></button><div className="top-avatar">CA</div></div>
        </header>
        <main className="page-content">
          {page === 'map' && <MapPage records={filtered} allRecords={records} allCount={records.length} filters={filters} setFilters={setFilters} selectedId={selected?.id} onSelect={setSelected} onDetails={setSelected} />}
          {page === 'directory' && <DirectoryPage records={filtered} allRecords={records} filters={filters} setFilters={setFilters} onDetails={setSelected} />}
          {page === 'analysis' && <AnalysisPage records={records} />}
          {page === 'aiesec' && <AiesecPage records={records} onStatusChange={setAiesecStatus} onDetails={setSelected} />}
          {page === 'settings' && <SettingsPage records={records} settings={settings} setSettings={setSettings} sync={sync} syncState={syncState} syncMessage={syncMessage} lastSync={lastSync} />}
        </main>
      </section>
      {selected && <DetailPanel record={records.find((item) => item.id === selected.id) || selected} onClose={() => setSelected(null)} onAiesecStatus={(status) => setAiesecStatus(selected, status)} onAiesecNote={(note) => setAiesecNote(selected, note)} />}
    </div>
  );
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

function FilterControls({ filters, setFilters, records }: { filters: Filters; setFilters: React.Dispatch<React.SetStateAction<Filters>>; records: Campus[] }) {
  type FilterKey = 'zone' | 'type' | 'status' | 'domain';
  const [isOpen, setIsOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<FilterKey>('zone');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<Filters>(filters);

  const options: Record<FilterKey, string[]> = {
    zone: zoneList(records),
    type: [...new Set(records.map((record) => record.type).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')),
    status: [...new Set(records.map((record) => record.status).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')),
    domain: domainList(records),
  };
  const categories: { key: FilterKey; label: string }[] = [
    { key: 'zone', label: 'Localisation' },
    { key: 'type', label: 'Type d’établissement' },
    { key: 'status', label: 'Statut' },
    { key: 'domain', label: 'Domaines de formation' },
  ];
  const activeCount = filters.zone.length + filters.type.length + filters.status.length + filters.domain.length;

  const openFilters = () => {
    setDraft({
      ...filters,
      zone: [...filters.zone],
      type: [...filters.type],
      status: [...filters.status],
      domain: [...filters.domain],
    });
    setSearch('');
    setIsOpen(true);
  };

  const toggleChoice = (key: FilterKey, value: string) => {
    setDraft((current) => {
      const selected = current[key];
      const next = selected.includes(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value];
      return { ...current, [key]: next };
    });
  };

  const clearDraft = () => setDraft((current) => ({
    ...current,
    zone: [],
    type: [],
    status: [],
    domain: [],
  }));

  const applyFilters = () => {
    setFilters((current) => ({
      ...current,
      zone: draft.zone,
      type: draft.type,
      status: draft.status,
      domain: draft.domain,
    }));
    setIsOpen(false);
  };

  const visibleOptions = options[activeCategory].filter((option) =>
    option.toLocaleLowerCase('fr').includes(search.trim().toLocaleLowerCase('fr'))
  );

  return (
    <>
      <div className="filters-bar">
        <button className="filter-trigger" type="button" onClick={openFilters}>
          <Filter size={16} />
          <span>Filtres</span>
          {activeCount > 0 && <span className="filter-count">{activeCount}</span>}
        </button>
        {activeCount > 0 && (
          <button className="clear-filters" type="button" onClick={() => setFilters((current) => ({
            ...current,
            zone: [],
            type: [],
            status: [],
            domain: [],
          }))}>
            Tout effacer
          </button>
        )}
        <button className="export-inline" type="button" onClick={() => download('campus-atlas-cotonou.csv', exportCsv(records), 'text/csv;charset=utf-8')} title="Exporter les résultats filtrés en CSV">
          <Download size={15} />
        </button>
      </div>

      {isOpen && (
        <div className="filter-modal-backdrop" onClick={() => setIsOpen(false)}>
          <section
            className="filter-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="filter-dialog-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="filter-dialog-header">
              <h2 id="filter-dialog-title">Filtrer les établissements</h2>
              <button className="filter-close" type="button" aria-label="Fermer les filtres" onClick={() => setIsOpen(false)}>
                <X size={22} />
              </button>
            </header>

            <div className="filter-dialog-body">
              <nav className="filter-category-list" aria-label="Catégories de filtres">
                {categories.map((category) => (
                  <button
                    key={category.key}
                    type="button"
                    className={activeCategory === category.key ? 'filter-category active' : 'filter-category'}
                    onClick={() => {
                      setActiveCategory(category.key);
                      setSearch('');
                    }}
                  >
                    {category.label}
                    {draft[category.key].length > 0 && <span>{draft[category.key].length}</span>}
                  </button>
                ))}
              </nav>

              <div className="filter-options-panel">
                <label className="filter-search">
                  <Search size={18} />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={`Rechercher : ${categories.find((item) => item.key === activeCategory)?.label.toLocaleLowerCase('fr')}`}
                  />
                </label>
                <div className="filter-checkbox-list">
                  {visibleOptions.length > 0 ? visibleOptions.map((option) => (
                    <label className="filter-checkbox" key={option}>
                      <input
                        type="checkbox"
                        checked={draft[activeCategory].includes(option)}
                        onChange={() => toggleChoice(activeCategory, option)}
                      />
                      <span>{option}</span>
                    </label>
                  )) : <p className="filter-no-results">Aucun choix correspondant.</p>}
                </div>
              </div>
            </div>

            <footer className="filter-dialog-footer">
              <button className="filter-clear-all" type="button" onClick={clearDraft}>Tout effacer</button>
              <button className="filter-apply" type="button" onClick={applyFilters}>Appliquer</button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}

function MapPage({ records, allRecords, allCount, filters, setFilters, selectedId, onSelect, onDetails }: { records: Campus[]; allRecords: Campus[]; allCount: number; filters: Filters; setFilters: React.Dispatch<React.SetStateAction<Filters>>; selectedId?: string; onSelect: (record: Campus) => void; onDetails: (record: Campus) => void }) {
  const placedCount = records.filter(isMappable).length;
  return <>
    <PageHeading eyebrow="EXPLORER LA VILLE" title="Les campus de Cotonou" description="Explore les établissements et affine la carte selon leurs domaines, statuts et quartiers." action={<button className="button-secondary" onClick={() => download('campus-atlas-cotonou.kml', exportKml(records), 'application/vnd.google-earth.kml+xml')}><MapPinned size={16} />Exporter KML</button>} />
    <FilterControls filters={filters} setFilters={setFilters} records={allRecords} />
    <section className="map-workspace">
      <div className="map-card"><MapView records={records} selectedId={selectedId} onSelect={onSelect} /><div className="map-legend"><span><i className="legend-public" />Public</span><span><i className="legend-private" />Privé</span><span><i className="legend-unverified" />À vérifier</span></div></div>
      <aside className="results-panel">
        <div className="results-head"><div><span className="section-overline">RÉSULTATS</span><h2>{records.length} <small>/ {allCount}</small></h2></div><button className="small-icon" title="Les résultats suivent les filtres actifs"><ListFilter size={17} /></button></div>
        <div className="map-note"><span className="map-note-icon"><MapPinned size={15} /></span><span><b>{placedCount} point{placedCount === 1 ? '' : 's'} avec GPS renseigné</b><small>Les fiches sans coordonnées restent dans les résultats; ces positions n’ont pas été vérifiées sur Google Maps.</small></span></div>
        <div className="result-list">
          {records.map((record) => <CampusCard key={record.id} record={record} active={record.id === selectedId} onSelect={onSelect} onDetails={onDetails} />)}
          {!records.length && <div className="empty-state"><Search size={24} /><b>Aucun établissement</b><span>Essaie d’alléger les filtres.</span></div>}
        </div>
      </aside>
    </section>
  </>;
}

function CampusCard({ record, active, onSelect, onDetails }: { record: Campus; active?: boolean; onSelect?: (record: Campus) => void; onDetails: (record: Campus) => void }) {
  const tags = (record.domains || '').split(/[;,|]/).map((x) => x.trim()).filter(Boolean).slice(0, 2);
  return <article className={`campus-card ${active ? 'is-active' : ''}`} onClick={() => onSelect?.(record)}>
    <div className="campus-card-top"><span className={`status-dot ${record.status === 'Public' ? 'public' : record.status === 'Privé' ? 'private' : 'unknown'}`} /><span className="campus-status">{record.status || 'Information non renseignée'}</span><button className="card-external" aria-label={`Ouvrir ${record.name} sur Google Maps`} onClick={(event) => { event.stopPropagation(); window.open(mapsSearchUrl(record), '_blank', 'noopener,noreferrer'); }}><ExternalLink size={14} /></button></div>
    <h3>{record.name}</h3><p className="campus-location"><MapPinned size={13} />{record.quartier || record.campus || 'Localisation à préciser'}</p>
    <div className="tag-row">{tags.length ? tags.map((tag) => <span className="tag" key={tag}>{tag}</span>) : <span className="tag muted-tag">Domaine à renseigner</span>}</div>
    <div className="card-bottom"><span className="verify-text"><span className={`verify-dot ${(record.verify || '').startsWith('Partielle') ? 'partial' : 'pending'}`} />{(record.verify || 'À vérifier').split('—')[0].trim()}</span><button className="text-button" onClick={(event) => { event.stopPropagation(); onDetails(record); }}>Fiche <ArrowUpRight size={14} /></button></div>
  </article>;
}

function DirectoryPage({ records, allRecords, filters, setFilters, onDetails }: { records: Campus[]; allRecords: Campus[]; filters: Filters; setFilters: React.Dispatch<React.SetStateAction<Filters>>; onDetails: (record: Campus) => void }) {
  const [showUnresolved, setShowUnresolved] = useState(false);
  const needle = filters.query.trim().toLocaleLowerCase('fr');
  const unresolved = initial.unresolved.filter((record) => !needle || [record.id, record.name, record.address, record.reason, record.searchNotes, record.status].join(' ').toLocaleLowerCase('fr').includes(needle));
  return <>
    <PageHeading eyebrow="BASE DE DONNÉES" title="Établissements" description="Les fiches, leurs domaines, leurs sources et leur statut de vérification." action={<button className="button-secondary" onClick={() => download('campus-atlas-cotonou.csv', exportCsv(records), 'text/csv;charset=utf-8')} disabled={showUnresolved}><ArrowDownToLine size={16} />Exporter CSV</button>} />
    <div className="directory-switch" role="tablist" aria-label="Catégories de fiches">
      <button role="tab" aria-selected={!showUnresolved} className={!showUnresolved ? 'active' : ''} onClick={() => setShowUnresolved(false)}>Fiches recensées <b>{allRecords.length}</b></button>
      <button role="tab" aria-selected={showUnresolved} className={showUnresolved ? 'active' : ''} onClick={() => setShowUnresolved(true)}>À clarifier <b>{initial.unresolved.length}</b></button>
    </div>
    {!showUnresolved && <FilterControls filters={filters} setFilters={setFilters} records={allRecords} />}
    {showUnresolved ? <>
      <div className="unresolved-note"><MapPinned size={16} /><span><b>{unresolved.length} fiche{unresolved.length === 1 ? '' : 's'} à clarifier</b><small>Adresses contradictoires, campus hors commune possibles ou présence locale à confirmer. Utilise le lien Maps pour chercher chaque nom.</small></span></div>
      <div className="unresolved-list">{unresolved.map((record) => <UnresolvedCard key={record.id} record={record} />)}{!unresolved.length && <div className="empty-state"><b>Aucune fiche correspondante</b><span>Modifie la recherche en haut de page.</span></div>}</div>
    </> : <>
      <div className="directory-meta"><span>{records.length} établissement{records.length === 1 ? '' : 's'} affiché{records.length === 1 ? '' : 's'}</span><span className="muted">Coordonnées GPS renseignées : {records.filter(isMappable).length}</span></div>
      <div className="directory-list">{records.map((record) => <CampusCard key={record.id} record={record} onDetails={onDetails} />)}{!records.length && <div className="empty-state"><b>Aucun résultat</b><span>Modifie les filtres ou la recherche.</span></div>}</div>
    </>}
  </>;
}

function UnresolvedCard({ record }: { record: UnresolvedRecord }) {
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([record.name, record.address].filter(Boolean).join(' '))}`;
  const sources = record.sourceIds.map((id) => initial.sources[id]).filter(Boolean);
  return <article className="unresolved-card">
    <div className="unresolved-card-top"><span className="source-id">{record.id}</span><span className="unresolved-status">{record.status}</span><a className="button-secondary" href={mapUrl} target="_blank" rel="noreferrer">Chercher sur Maps <ExternalLink size={13} /></a></div>
    <h2>{record.name}</h2>
    {record.address && <div className="unresolved-field"><span>Adresse disponible</span><p>{record.address}</p></div>}
    <div className="unresolved-field"><span>Pourquoi à clarifier</span><p>{record.reason}</p></div>
    {record.searchNotes && <div className="unresolved-field"><span>Vérifications consignées</span><p>{record.searchNotes}</p></div>}
    {record.nextStep && <div className="unresolved-next"><b>Point restant</b><p>{record.nextStep}</p></div>}
    {sources.length > 0 && <div className="unresolved-sources">{sources.map((source) => <a key={source.id} href={source.url} target="_blank" rel="noreferrer">{source.id} · {source.title}<ExternalLink size={12} /></a>)}</div>}
  </article>;
}

function AnalysisPage({ records }: { records: Campus[] }) {
  const summary = summarize(records);
  const maxDomain = Math.max(1, ...summary.domainCounts.slice(0, 8).map((item) => item.count));
  const publicPct = summary.total ? Math.round(summary.publicCount / summary.total * 100) : 0;
  return <>
    <PageHeading eyebrow="VUE D’ENSEMBLE" title="Analyse des données" description="Indicateurs calculés à partir des fiches enregistrées, sans extrapolation." />
    <div className="metric-grid">
      <MetricCard label="Fiches recensées" value={summary.total} hint="Sites et campus listés" icon={<Building2 size={17} />} />
      <MetricCard label="Publics" value={summary.publicCount} hint={`${publicPct}% des fiches`} tone="green" icon={<GraduationCap size={17} />} />
      <MetricCard label="Privés" value={summary.privateCount} hint={`${summary.total ? 100 - publicPct : 0}% des fiches`} tone="amber" icon={<Building2 size={17} />} />
      <MetricCard label="GPS renseigné" value={summary.mappableCount} hint="Peuvent apparaître sur la carte" tone="blue" icon={<MapPinned size={17} />} />
    </div>
    <div className="analysis-grid">
      <section className="surface-card chart-card"><div className="section-header"><div><span className="section-overline">FORMATION</span><h2>Domaines recensés</h2></div><span className="chart-caption">Nombre de fiches</span></div><div className="bar-chart">{summary.domainCounts.slice(0, 8).map(({ domain, count }) => <div className="bar-row" key={domain}><span className="bar-label">{domain}</span><div className="bar-track"><div className="bar-fill" style={{ width: `${Math.max(4, count / maxDomain * 100)}%` }} /></div><b>{count}</b></div>)}</div><p className="chart-footnote">Une fiche peut mentionner plusieurs domaines.</p></section>
      <section className="surface-card chart-card"><div className="section-header"><div><span className="section-overline">STATUT DES FICHES</span><h2>Qualité du recensement</h2></div></div><div className="status-bars">{Object.entries(summary.statusCounts).map(([status, count]) => <div className="status-bar-row" key={status}><div className="status-bar-title"><span>{status}</span><b>{count}</b></div><div className="status-bar-track"><div className={`status-bar-fill ${status === 'Public' ? 'public-fill' : status === 'Privé' ? 'private-fill' : 'unknown-fill'}`} style={{ width: `${summary.total ? count / summary.total * 100 : 0}%` }} /></div></div>)}</div><div className="data-quality-note"><AlertTriangleIcon /><span>Les adresses et points GPS ne sont pas assimilés à une vérification terrain.</span></div></section>
    </div>
    <div className="analysis-bottom"><div className="surface-card compact-card"><span className="section-overline">GÉOGRAPHIE</span><h2>Répartition par quartier</h2><div className="zone-pills">{Object.entries(records.reduce<Record<string, number>>((acc, record) => { const zone = record.quartier || 'À préciser'; acc[zone] = (acc[zone] || 0) + 1; return acc; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([zone, count]) => <span key={zone} className="zone-pill">{zone}<b>{count}</b></span>)}</div></div><div className="surface-card compact-card"><span className="section-overline">COUVERTURE</span><h2>Points cartographiables</h2><div className="coverage-number">{summary.mappableCount}<span> / {summary.total}</span></div><p>Coordonnées disponibles; cela ne signifie pas que la fiche Google Maps ou la position ont été vérifiées sur le terrain.</p></div></div>
  </>;
}

function MetricCard({ label, value, hint, icon, tone = '' }: { label: string; value: number; hint: string; icon: React.ReactNode; tone?: string }) {
  return <div className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><span className="metric-label">{label}</span><strong className="metric-value">{value}</strong><span className="metric-hint">{hint}</span></div>;
}

function AiesecPage({ records, onStatusChange, onDetails }: { records: Campus[]; onStatusChange: (record: Campus, status: Campus['aiesec']['status']) => void; onDetails: (record: Campus) => void }) {
  const evaluated = records.filter((record) => record.aiesec.status !== 'Non documenté').length;
  return <>
    <PageHeading eyebrow="PARTENARIATS ÉTUDIANTS" title="Opportunités AIESEC" description="Les opportunités et partenariats ne sont pas présumés. Mets à jour chaque statut après vérification." />
    <div className="aiesec-banner"><div className="aiesec-banner-icon"><Sparkles size={20} /></div><div><b>{evaluated} potentiel{evaluated === 1 ? '' : 's'} évalué{evaluated === 1 ? '' : 's'} sur {records.length}</b><p>Les changements sont enregistrés localement dans ce navigateur. Aucun partenariat n’est marqué comme établi par défaut.</p></div><span className="local-badge">Données locales</span></div>
    <div className="opportunity-cards"><OpportunityCard title="Échanges internationaux" text="Évaluer l’intérêt étudiant et les filières qui peuvent être concernées." icon="↗" /><OpportunityCard title="Volontariat international" text="Repérer les associations, clubs et événements où informer les étudiants." icon="✳" /><OpportunityCard title="Stages professionnels" text="Identifier les filières et responsables à rencontrer." icon="⌁" /></div>
    <section className="surface-card opportunity-table"><div className="section-header"><div><span className="section-overline">SUIVI PAR ÉTABLISSEMENT</span><h2>Statut de collaboration</h2></div><span className="muted">Non documenté par défaut</span></div>
      <div className="opportunity-list">{records.map((record) => <div className="opportunity-row" key={record.id}><div className="opportunity-school"><span className={`status-dot ${record.status === 'Public' ? 'public' : record.status === 'Privé' ? 'private' : 'unknown'}`} /><div><b>{record.name}</b><small>{record.quartier || record.campus}</small></div></div><select aria-label={`Statut AIESEC pour ${record.name}`} value={record.aiesec.status} onChange={(event) => onStatusChange(record, event.target.value as Campus['aiesec']['status'])}>{statusOptions.map((option) => <option key={option}>{option}</option>)}</select><button className="text-button" onClick={() => onDetails(record)}>Fiche <ArrowUpRight size={14} /></button></div>)}</div>
    </section>
  </>;
}

function OpportunityCard({ title, text, icon }: { title: string; text: string; icon: string }) {
  return <div className="opportunity-card"><div className="opportunity-symbol">{icon}</div><b>{title}</b><p>{text}</p><span>À évaluer</span></div>;
}

function SettingsPage({ records, settings, setSettings, sync, syncState, syncMessage, lastSync }: { records: Campus[]; settings: LocalSettings; setSettings: React.Dispatch<React.SetStateAction<LocalSettings>>; sync: () => void; syncState: string; syncMessage: string; lastSync: string }) {
  const [endpointDraft, setEndpointDraft] = useState(settings.endpoint);
  const [notice, setNotice] = useState('');
  const save = () => {
    const next = { ...settings, endpoint: endpointDraft.trim() };
    setSettings(next);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    setNotice('Configuration enregistrée dans ce navigateur.');
    window.setTimeout(() => setNotice(''), 3500);
  };
  const setSyncEnabled = (checked: boolean) => {
    const next = { ...settings, syncEnabled: checked };
    setSettings(next);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  };
  return <>
    <PageHeading eyebrow="CONFIGURATION" title="Paramètres et sources" description="Gère la source de données, l’actualisation et les exports de l’application." />
    <div className="settings-layout">
      <div className="settings-main">
        <section className="surface-card settings-card"><div className="settings-title"><div className="settings-icon green"><FileSpreadsheet size={18} /></div><div><h2>Synchronisation Google Sheets</h2><p>Lecture des données via un déploiement Apps Script en lecture seule.</p></div><span className={`connection-pill ${syncState}`}>{syncState === 'success' ? 'Connecté' : syncState === 'syncing' ? 'En cours' : 'À configurer'}</span></div>
          <label className="field-label" htmlFor="sheet-url">URL de déploiement Apps Script</label><input id="sheet-url" className="text-input" placeholder="https://script.google.com/macros/s/…/exec" value={endpointDraft} onChange={(event) => setEndpointDraft(event.target.value)} />
          <div className="inline-buttons"><button className="button-primary" onClick={save}><Check size={15} />Enregistrer</button><button className="button-secondary" onClick={sync} disabled={syncState === 'syncing'}><RefreshCw className={syncState === 'syncing' ? 'spin' : ''} size={15} />Tester maintenant</button></div>
          {syncMessage && <div className={`sync-message ${syncState}`}>{syncMessage}{lastSync && <span>Dernière lecture : {lastSync}</span>}</div>}
          <label className="toggle-row"><span><b>Actualiser automatiquement</b><small>Vérifier les changements toutes les 5 minutes tant que l’application reste ouverte.</small></span><input type="checkbox" checked={settings.syncEnabled} onChange={(event) => setSyncEnabled(event.target.checked)} /></label>
          <div className="setup-callout"><b>Prérequis de la première connexion</b><p>Le compte qui possède la feuille doit y ajouter le fichier <code>apps-script/Code.gs</code> fourni avec l’application et déployer le projet en tant qu’application web. N’expose la feuille publiquement que si ses données sont destinées à être publiques.</p></div>
        </section>
        <section className="surface-card settings-card"><div className="settings-title"><div className="settings-icon amber"><MapPinned size={18} /></div><div><h2>Carte et fournisseurs</h2><p>Rendu cartographique indépendant par MapLibre GL JS.</p></div></div><div className="provider-row"><div><b>OpenFreeMap · style Liberty</b><small>Fond vectoriel sans clé API. Connexion Internet requise; disponibilité du service tierce.</small></div><span className="provider-tag">MapLibre</span></div><div className="provider-row"><div><b>OpenStreetMap</b><small>Source cartographique avec attribution visible sur la carte.</small></div><a className="plain-link" href="https://www.openstreetmap.org/" target="_blank" rel="noreferrer">Ouvrir <ExternalLink size={13} /></a></div></section>
        <section className="surface-card settings-card"><div className="settings-title"><div className="settings-icon blue"><Download size={18} /></div><div><h2>Exporter les données</h2><p>Les coordonnées absentes restent vides. Le KML ne contient que les points géolocalisés.</p></div></div><div className="export-grid"><button className="export-card" onClick={() => download('campus-atlas-cotonou.csv', exportCsv(records), 'text/csv;charset=utf-8')}><FileSpreadsheet size={18} /><span><b>CSV pour My Maps</b><small>Toutes les fiches et adresses</small></span><ArrowUpRight size={15} /></button><button className="export-card" onClick={() => download('campus-atlas-cotonou.kml', exportKml(records), 'application/vnd.google-earth.kml+xml')}><MapIcon size={18} /><span><b>KML pour Earth</b><small>{records.filter(isMappable).length} points avec GPS</small></span><ArrowUpRight size={15} /></button></div></section>
        {notice && <div className="toast"><Check size={15} />{notice}</div>}
      </div>
      <aside className="settings-side"><section className="surface-card source-card"><span className="section-overline">SOURCES DE DONNÉES</span><h3>Références utilisées</h3><div className="source-list">{Object.values(initial.sources).slice(0, 8).map((source) => <a href={source.url} key={source.id} target="_blank" rel="noreferrer"><span className="source-id">{source.id}</span><span>{source.title}</span><ExternalLink size={13} /></a>)}</div><div className="source-footer">{Object.keys(initial.sources).length} références dans le registre intégré</div></section><section className="surface-card source-card"><span className="section-overline">BASE LOCALE</span><h3>{records.length} fiches</h3><p>Source initiale du classeur de recensement. Les changements AIESEC locaux sont enregistrés dans ce navigateur, séparément de la feuille centrale.</p><div className="data-scope"><span className="scope-dot" />Dernière compilation des données : {new Date(`${initial.updatedAt}T00:00:00`).toLocaleDateString('fr-FR')}</div></section><div className="settings-footnote"><CircleHelp size={15} /><span>La synchronisation automatique est différée jusqu’à la configuration d’une URL Apps Script valide.</span></div></aside>
    </div>
  </>;
}

function DetailPanel({ record, onClose, onAiesecStatus, onAiesecNote }: { record: Campus; onClose: () => void; onAiesecStatus: (status: Campus['aiesec']['status']) => void; onAiesecNote: (note: string) => void }) {
  return <div className="detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><aside className="detail-panel"><div className="detail-top"><span className="section-overline">FICHE ÉTABLISSEMENT · {record.id}</span><button className="icon-button" onClick={onClose} aria-label="Fermer la fiche"><X size={19} /></button></div><div className="detail-status"><span className={`status-dot ${record.status === 'Public' ? 'public' : record.status === 'Privé' ? 'private' : 'unknown'}`} />{record.status}</div><h2>{record.name}</h2><p className="detail-campus">{record.campus}</p><a className="detail-map-link" href={mapsSearchUrl(record)} target="_blank" rel="noreferrer"><MapPinned size={16} />Rechercher dans Google Maps<ExternalLink size={14} /></a>
      <div className="detail-section"><span className="section-overline">LOCALISATION</span><DetailField label="Type" value={record.type} /><DetailField label="Adresse" value={record.address} /><DetailField label="Quartier" value={record.quartier} /><DetailField label="Arrondissement" value={record.arr} /><DetailField label="Coordonnées" value={isMappable(record) ? `${record.lat}, ${record.lon}` : 'Information non renseignée'} /></div>
      <div className="detail-section"><span className="section-overline">FORMATION ET CONTACT</span><DetailField label="Domaines" value={record.domains} /><DetailField label="Filières" value={record.fields} /><DetailField label="Site web" value={record.site} link /><DetailField label="Courriel" value={record.email} /><DetailField label="Téléphone" value={record.phone} /></div>
      <div className="detail-section"><span className="section-overline">VÉRIFICATION</span><p className="verification-note">{record.verify || 'Statut de vérification non renseigné.'}</p>{record.comments && <p className="verification-note">{record.comments}</p>}{record.sources?.map((source) => <a className="detail-source" key={source.id} href={source.url} target="_blank" rel="noreferrer">{source.id} · {source.title}<ExternalLink size={13} /></a>)}</div>
      <div className="detail-section"><span className="section-overline">AIESEC · SUIVI LOCAL</span><label className="field-label" htmlFor="detail-aiesec">Statut de collaboration</label><select id="detail-aiesec" className="text-input" value={record.aiesec?.status || 'Non documenté'} onChange={(event) => onAiesecStatus(event.target.value as Campus['aiesec']['status'])}>{statusOptions.map((option) => <option key={option}>{option}</option>)}</select><label className="field-label note-label" htmlFor="detail-note">Note</label><textarea id="detail-note" className="text-input note-input" value={record.aiesec?.note || ''} onChange={(event) => onAiesecNote(event.target.value)} placeholder="Note enregistrée localement" /></div>
    </aside></div>;
}

function DetailField({ label, value, link = false }: { label: string; value?: string; link?: boolean }) {
  if (!value) return null;
  const href = link && value.startsWith('http') ? value : label === 'Courriel' ? `mailto:${value}` : label === 'Téléphone' ? `tel:${value.replaceAll(' ', '')}` : '';
  return <div className="detail-field"><span>{label}</span>{href ? <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel={href.startsWith('http') ? 'noreferrer' : undefined}>{value}{href.startsWith('http') && <ExternalLink size={12} />}</a> : <b>{value}</b>}</div>;
}

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function AlertTriangleIcon() { return <Filter size={15} />; }
