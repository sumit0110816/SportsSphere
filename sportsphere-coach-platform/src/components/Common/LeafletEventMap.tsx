import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Tournament } from '../../types/sports';

interface LeafletEventMapProps {
  centerLat?: number;
  centerLng?: number;
  radiusKm?: number;
  events: Tournament[];
  singleEvent?: Tournament | null;
  heightClass?: string;
}

export const LeafletEventMap: React.FC<LeafletEventMapProps> = ({
  centerLat = 15.8497,
  centerLng = 74.4977,
  radiusKm = 15,
  events,
  singleEvent = null,
  heightClass = 'h-64',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const baseLat = singleEvent?.latitude || centerLat;
    const baseLng = singleEvent?.longitude || centerLng;

    const map = L.map(containerRef.current).setView([baseLat, baseLng], singleEvent ? 14 : 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    if (singleEvent) {
      const m = L.circleMarker([baseLat, baseLng], {
        radius: 9,
        color: '#ffffff',
        weight: 3,
        fillColor: '#dc2626',
        fillOpacity: 1,
      }).addTo(map);
      m.bindPopup(`<strong>${singleEvent.title}</strong><br/>${singleEvent.venue || singleEvent.location}`).openPopup();
    } else {
      L.circleMarker([centerLat, centerLng], {
        radius: 9,
        color: '#ffffff',
        weight: 3,
        fillColor: '#2563eb',
        fillOpacity: 1,
      })
        .addTo(map)
        .bindPopup('<strong>Coach GPS Location</strong>');

      if (radiusKm > 0) {
        L.circle([centerLat, centerLng], {
          radius: radiusKm * 1000,
          color: '#2563eb',
          weight: 1,
          fillColor: '#3b82f6',
          fillOpacity: 0.08,
        }).addTo(map);
      }

      events.forEach((ev, idx) => {
        const lat = ev.latitude || centerLat + ((idx % 2 === 0 ? 1 : -1) * 0.02 * (idx + 1));
        const lng = ev.longitude || centerLng + ((idx % 2 === 0 ? -1 : 1) * 0.022 * (idx + 1));
        L.circleMarker([lat, lng], {
          radius: 7,
          color: '#ffffff',
          weight: 2,
          fillColor: '#059669',
          fillOpacity: 0.95,
        })
          .addTo(map)
          .bindPopup(
            `<div style="font-size:12px;">
              <strong>${ev.title}</strong><br/>
              <span>${ev.sport} • ${ev.entryFee || 'Open'}</span><br/>
              <span style="color:#64748b;">${ev.venue || ev.location}</span>
            </div>`
          );
      });
    }

    mapRef.current = map;
    const timer = setTimeout(() => map.invalidateSize(), 150);
    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
    };
  }, [centerLat, centerLng, radiusKm, events, singleEvent]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 z-0`}
    />
  );
};
