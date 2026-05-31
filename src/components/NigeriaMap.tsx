'use client';

import { useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix default icon issue
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

interface GeoJSONFeature {
  type: string;
  properties: { name: string };
  geometry: {
    type: string;
    coordinates: number[][][];
  };
}

interface NigeriaMapProps {
  geojson: GeoJSONFeature[];
  indicator: string;
  year: number;
  stateValues: Record<string, number>;
  selectedState: string | null;
  onStateSelect: (state: string) => void;
}

function getColor(value: number, min: number, max: number): string {
  if (max === min) return '#22c55e';
  const ratio = (value - min) / (max - min);
  if (ratio < 0.5) {
    const r = Math.round(255 * (ratio * 2));
    const g = 200;
    return `rgb(${r}, ${g}, 50)`;
  } else {
    const r = 255;
    const g = Math.round(200 * (1 - (ratio - 0.5) * 2));
    return `rgb(${r}, ${g}, 50)`;
  }
}

// Nigeria center bounds
const NIGERIA_CENTER: [number, number] = [9.08, 8.68];
const NIGERIA_ZOOM = 6.2;

export default function NigeriaMap({
  geojson,
  indicator,
  year,
  stateValues,
  selectedState,
  onStateSelect,
}: NigeriaMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const geoLayerRef = useRef<L.GeoJSON | null>(null);

  // Initialize map
  useEffect(() => {
    if (mapRef.current) return;

    const map = L.map('nigeria-map', {
      center: NIGERIA_CENTER,
      zoom: NIGERIA_ZOOM,
      minZoom: 4,
      maxZoom: 10,
      zoomControl: false, // we'll add custom zoom control
      scrollWheelZoom: true,
      maxBounds: [[2.5, -1.5], [15.5, 17.5]], // lock to West Africa region
    });

    // Washed-out background tiles — very low opacity so Nigeria states pop
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '',
      opacity: 0.35,
      subdomains: 'abcd',
    }).addTo(map);

    // Custom zoom control with Home button between + and -
    const ZoomHome = L.Control.extend({
      options: { position: 'topleft' },
      onAdd() {
        const container = L.DomUtil.create('div', 'custom-zoom-control');
        container.style.cssText =
          'display:flex;flex-direction:column;background:white;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.15);overflow:hidden;border:1px solid #e5e7eb;';

        // Zoom In button
        const zoomIn = document.createElement('a');
        zoomIn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#374151" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`;
        zoomIn.style.cssText =
          'display:flex;align-items:center;justify-content:center;width:34px;height:34px;cursor:pointer;border:none;border-bottom:1px solid #e5e7eb;background:white;transition:background 0.15s;';
        zoomIn.title = 'Zoom in';
        zoomIn.addEventListener('mouseenter', () => { zoomIn.style.background = '#f3f4f6'; });
        zoomIn.addEventListener('mouseleave', () => { zoomIn.style.background = 'white'; });
        zoomIn.addEventListener('click', (e: MouseEvent) => {
          e.preventDefault();
          e.stopPropagation();
          map.zoomIn();
        });
        L.DomEvent.disableClickPropagation(zoomIn);
        container.appendChild(zoomIn);

        // Home button — centered between + and -
        const home = document.createElement('a');
        home.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1V9.5z"/></svg>`;
        home.style.cssText =
          'display:flex;align-items:center;justify-content:center;width:34px;height:34px;cursor:pointer;border:none;border-bottom:1px solid #e5e7eb;background:white;transition:background 0.15s;';
        home.title = 'Reset view to Nigeria';
        home.addEventListener('mouseenter', () => { home.style.background = '#ecfdf5'; });
        home.addEventListener('mouseleave', () => { home.style.background = 'white'; });
        home.addEventListener('click', (e: MouseEvent) => {
          e.preventDefault();
          e.stopPropagation();
          if (geoLayerRef.current) {
            map.fitBounds(geoLayerRef.current.getBounds(), {
              padding: [30, 30],
              maxZoom: NIGERIA_ZOOM,
              animate: true,
              duration: 0.5,
            } as L.FitBoundsOptions);
          } else {
            map.setView(NIGERIA_CENTER, NIGERIA_ZOOM, { animate: true });
          }
        });
        L.DomEvent.disableClickPropagation(home);
        container.appendChild(home);

        // Zoom Out button
        const zoomOut = document.createElement('a');
        zoomOut.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#374151" stroke-width="2.5" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"/></svg>`;
        zoomOut.style.cssText =
          'display:flex;align-items:center;justify-content:center;width:34px;height:34px;cursor:pointer;border:none;background:white;transition:background 0.15s;';
        zoomOut.title = 'Zoom out';
        zoomOut.addEventListener('mouseenter', () => { zoomOut.style.background = '#f3f4f6'; });
        zoomOut.addEventListener('mouseleave', () => { zoomOut.style.background = 'white'; });
        zoomOut.addEventListener('click', (e: MouseEvent) => {
          e.preventDefault();
          e.stopPropagation();
          map.zoomOut();
        });
        L.DomEvent.disableClickPropagation(zoomOut);
        container.appendChild(zoomOut);

        return container;
      },
    });

    new ZoomHome().addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update GeoJSON layer when data changes
  const updateGeoLayer = useCallback(() => {
    const map = mapRef.current;
    if (!map || !geojson || geojson.length === 0) return;

    // Remove existing GeoJSON layer
    if (geoLayerRef.current) {
      map.removeLayer(geoLayerRef.current);
      geoLayerRef.current = null;
    }

    const values = Object.values(stateValues);
    const minVal = values.length > 0 ? Math.min(...values) : 0;
    const maxVal = values.length > 0 ? Math.max(...values) : 100;

    const currentIndicator = indicator;
    const currentState = selectedState;
    const currentStateValues = stateValues;

    const geoLayer = L.geoJSON(geojson as never, {
      style: (feature) => {
        const stateName = feature?.properties?.name;
        const value = stateName ? currentStateValues[stateName] : undefined;
        const fillColor = value !== undefined ? getColor(value, minVal, maxVal) : '#e5e7eb';
        const isSelected = stateName === currentState;

        return {
          fillColor,
          fillOpacity: isSelected ? 0.9 : 0.75,
          color: isSelected ? '#ffffff' : 'rgba(55,65,81,0.6)',
          weight: isSelected ? 3 : 1,
          opacity: 1,
        };
      },
      onEachFeature: (feature, layer) => {
        const stateName = feature.properties.name;
        const value = currentStateValues[stateName];

        layer.bindTooltip(
          `<div style="font-weight:600; font-size:13px;">${stateName}</div>
           <div style="font-size:12px;">${currentIndicator}: <strong>${value !== undefined ? value : 'N/A'}</strong></div>`,
          { sticky: true, className: 'custom-tooltip' }
        );

        layer.on({
          click: () => {
            onStateSelect(stateName);
          },
          mouseover: (e) => {
            const target = e.target as L.Path;
            target.setStyle({
              weight: 3,
              color: '#ffffff',
              fillOpacity: 0.85,
            });
            target.bringToFront();
          },
          mouseout: (e) => {
            const target = e.target as L.Path;
            const isSelected = feature.properties.name === currentState;
            target.setStyle({
              weight: isSelected ? 3 : 1,
              color: isSelected ? '#ffffff' : 'rgba(55,65,81,0.6)',
              fillOpacity: isSelected ? 0.9 : 0.75,
            });
          },
        });
      },
    }).addTo(map);

    // Fit map tightly around Nigeria with good padding
    map.fitBounds(geoLayer.getBounds(), {
      padding: [30, 30],
      maxZoom: NIGERIA_ZOOM,
    });
    geoLayerRef.current = geoLayer;
  }, [geojson, indicator, year, stateValues, selectedState, onStateSelect]);

  useEffect(() => {
    // Small delay to ensure map is ready after dynamic import
    const timer = setTimeout(() => {
      updateGeoLayer();
    }, 100);
    return () => clearTimeout(timer);
  }, [updateGeoLayer]);

  return (
    <div className="relative w-full h-full">
      <div id="nigeria-map" className="w-full h-full min-h-[350px]" role="application" aria-label="Choropleth map of Nigerian states showing health indicator data" />
      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-white/95 backdrop-blur-sm rounded-lg p-3 shadow-lg z-[1000]">
        <div className="text-xs font-semibold text-gray-700 mb-2">{indicator}</div>
        <div className="flex items-center gap-1">
          <div className="w-20 h-3 rounded" style={{ background: 'linear-gradient(to right, rgb(0,200,50), rgb(255,200,50), rgb(255,0,50))' }} />
        </div>
        <div className="flex justify-between text-[10px] text-gray-500 mt-1">
          <span>Better</span>
          <span>Worse</span>
        </div>
      </div>
      {selectedState && (
        <div className="absolute top-4 left-4 bg-white/95 backdrop-blur-sm rounded-lg px-3 py-2 shadow-lg z-[1000]">
          <span className="text-xs text-gray-500">Selected: </span>
          <span className="text-sm font-bold text-gray-800">{selectedState}</span>
        </div>
      )}
    </div>
  );
}
