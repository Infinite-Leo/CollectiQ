import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin } from 'lucide-react';

const CENTER = [22.5726, 88.3639];

function pin(collected) {
    return L.divIcon({
        className: 'collectiq-house-pin',
        html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${collected ? '#16a34a' : '#d97706'};border:2px solid white;box-shadow:0 2px 6px #0006"><span style="display:block;transform:rotate(45deg);color:white;text-align:center;line-height:24px;font-weight:700">${collected ? '✓' : '•'}</span></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 28],
    });
}

export default function HouseMap({ houses = [], height = '380px' }) {
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const layerRef = useRef(null);

    useEffect(() => {
        if (!containerRef.current || mapRef.current) return undefined;
        const map = L.map(containerRef.current, { center: CENTER, zoom: 13, zoomControl: true });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors | CollectiQ' }).addTo(map);
        mapRef.current = map;
        layerRef.current = L.layerGroup().addTo(map);
        setTimeout(() => map.invalidateSize(), 100);
        return () => { map.remove(); mapRef.current = null; layerRef.current = null; };
    }, []);

    useEffect(() => {
        const map = mapRef.current;
        const layer = layerRef.current;
        if (!map || !layer) return;
        layer.clearLayers();
        const points = houses.map((house) => ({ ...house, lat: Number(house.lat ?? house.latitude), lng: Number(house.lng ?? house.longitude), address: house.address || house.address_line || 'House address', donor: house.donor || house.donor_name || house.donors?.full_name || 'Resident' })).filter((house) => Number.isFinite(house.lat) && Number.isFinite(house.lng));
        if (!points.length) return;
        const bounds = L.latLngBounds();
        points.forEach((house) => {
            L.marker([house.lat, house.lng], { icon: pin(Boolean(house.collected || house.is_collected)) }).bindPopup(`<strong>${house.donor}</strong><br>${house.address}<br>${house.collected || house.is_collected ? 'Collected' : 'Pending'}`).addTo(layer);
            bounds.extend([house.lat, house.lng]);
        });
        map.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 });
    }, [houses]);

    const hasCoordinates = houses.some((house) => Number.isFinite(Number(house.lat ?? house.latitude)) && Number.isFinite(Number(house.lng ?? house.longitude)));
    return (
        <div style={{ position: 'relative' }}>
            <div ref={containerRef} style={{ height, width: '100%', borderRadius: 'var(--radius-md)', overflow: 'hidden' }} />
            {!hasCoordinates && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}><span style={{ background: 'rgba(30,20,12,.88)', color: '#f3e8d0', padding: '8px 12px', borderRadius: 8, fontSize: 12 }}><MapPin size={14} style={{ verticalAlign: 'middle' }} /> No mapped house coordinates yet</span></div>}
        </div>
    );
}
