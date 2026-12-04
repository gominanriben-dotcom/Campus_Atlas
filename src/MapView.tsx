import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, LocateFixed } from 'lucide-react';
import { Map as MapLibreMap, NavigationControl, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl';
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { isMappable, type Campus } from './model';

setWorkerUrl(mapWorkerUrl);

interface Props {
  records: Campus[];
  selectedId?: string;
  onSelect: (record: Campus) => void;
}

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

export function MapView({ records, selectedId, onSelect }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const onSelectRef = useRef(onSelect);
  const recordsRef = useRef(records);
  const selectedRef = useRef(selectedId);
  const [mapError, setMapError] = useState(false);
  const placed = records.filter(isMappable);

  useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);
  useEffect(() => { recordsRef.current = records; }, [records]);
  useEffect(() => { selectedRef.current = selectedId; }, [selectedId]);

  const featureCollection = (items: Campus[]) => ({
    type: 'FeatureCollection' as const,
    features: items.filter(isMappable).map((record) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [record.lon as number, record.lat as number] },
      properties: { id: record.id, status: record.status, name: record.name, campus: record.campus },
    })),
  });

  useEffect(() => {
    if (!hostRef.current) return;
    let didLoad = false;
    const map = new MapLibreMap({
      container: hostRef.current,
      style: STYLE_URL,
      center: [2.43, 6.37],
      zoom: 12.2,
      minZoom: 10,
      maxZoom: 19,
      attributionControl: { compact: true },
      cooperativeGestures: true,
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    map.on('load', () => {
      didLoad = true;
      setMapError(false);
      map.addSource('campus-records', { type: 'geojson', data: featureCollection(recordsRef.current) });
      map.addLayer({
        id: 'campus-points',
        type: 'circle',
        source: 'campus-records',
        paint: {
          'circle-color': ['match', ['get', 'status'], 'Public', '#14654b', 'Privé', '#c77932', '#80796f'],
          'circle-radius': ['case', ['==', ['get', 'id'], selectedRef.current || ''], 10, 7],
          'circle-stroke-width': ['case', ['==', ['get', 'id'], selectedRef.current || ''], 3, 2],
          'circle-stroke-color': '#fffdf9',
          'circle-opacity': 0.95,
        },
      });
      map.on('click', 'campus-points', (event) => {
        const id = event.features?.[0]?.properties?.id;
        const record = recordsRef.current.find((item) => item.id === id);
        if (record) onSelectRef.current(record);
      });
      map.on('mouseenter', 'campus-points', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'campus-points', () => { map.getCanvas().style.cursor = ''; });
    });
    map.on('error', () => {
      if (!didLoad) setMapError(true);
    });
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(hostRef.current);
    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const source = map.getSource('campus-records') as GeoJSONSource | undefined;
    if (source) {
      source.setData(featureCollection(records));
    }
  }, [records, placed.length]);

  useEffect(() => {
    const map = mapRef.current;
    if (map?.isStyleLoaded() && map.getLayer('campus-points')) {
      map.setPaintProperty('campus-points', 'circle-radius', ['case', ['==', ['get', 'id'], selectedId || ''], 10, 7]);
      map.setPaintProperty('campus-points', 'circle-stroke-width', ['case', ['==', ['get', 'id'], selectedId || ''], 3, 2]);
    }
  }, [selectedId]);

  const resetView = () => mapRef.current?.flyTo({ center: [2.43, 6.37], zoom: 12.2, duration: 650 });

  return (
    <div className="map-frame">
      <div className="map-canvas" ref={hostRef} aria-label="Carte interactive des campus dont les coordonnées sont renseignées" />
      <button className="map-reset" onClick={resetView} aria-label="Recentrer sur Cotonou"><LocateFixed size={17} /></button>
      <div className="map-status"><span className="map-status-dot" />{placed.length} point{placed.length === 1 ? '' : 's'} avec GPS renseigné</div>
      {mapError && <div className="map-error"><AlertTriangle size={16} />Fond de carte indisponible. Vérifie la connexion Internet.</div>}
    </div>
  );
}
