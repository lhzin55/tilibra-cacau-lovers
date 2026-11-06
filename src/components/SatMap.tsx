import type { Map as LeafletMap, Polygon } from "leaflet";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

type Props = {
  polygons: { id: string; coords: [number, number][] }[];
  selected: string;
  onSelect: (id: string) => void;
};

export default function SatMap({ polygons, selected, onSelect }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layersRef = useRef<Record<string, Polygon>>({});

  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !el.current || mapRef.current) return;
      const map = L.map(el.current, { zoomControl: true, attributionControl: true });
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { attribution: "Imagem: Esri, Maxar, Earthstar Geographics", maxZoom: 18 },
      ).addTo(map);
      polygons.forEach((p) => {
        const layer = L.polygon(p.coords, { weight: 2, fillOpacity: 0.15 }).addTo(map);
        layer.on("click", () => onSelect(p.id));
        layersRef.current[p.id] = layer;
      });
      mapRef.current = map;
      style(selected);
    });
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function style(sel: string) {
    const map = mapRef.current;
    if (!map) return;
    Object.entries(layersRef.current).forEach(([id, layer]) => {
      layer.setStyle(
        id === sel
          ? { color: "#f2b544", weight: 3, fillOpacity: 0.1 }
          : { color: "#ffffff", weight: 1.5, fillOpacity: 0.05, dashArray: "4 4" },
      );
    });
    const l = layersRef.current[sel];
    if (l) map.fitBounds(l.getBounds(), { padding: [40, 40], maxZoom: 14 });
  }

  useEffect(() => style(selected), [selected]);

  return <div ref={el} className="h-full min-h-[360px] w-full" />;
}
