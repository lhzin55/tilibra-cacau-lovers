import type { ImageOverlay, Map as LeafletMap, Polygon, TileLayer } from "leaflet";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import { grid } from "@/lib/simulation";
import type { Area, Cls } from "@/lib/types";

export type ViewMode = "hybrid" | "thematic" | "satellite";

type Props = {
  polygons: { id: string; coords: [number, number][] }[];
  selected: string;
  onSelect: (id: string) => void;
  area: Area;
  year: number;
  mix: Record<Cls, number>;
  opacity?: number;
  viewMode?: ViewMode;
};

export default function SatMap({
  polygons,
  selected,
  onSelect,
  area,
  year,
  mix,
  opacity = 0.75,
  viewMode = "hybrid",
}: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const tileLayerRef = useRef<TileLayer | null>(null);
  const layersRef = useRef<Record<string, Polygon>>({});
  const overlayRef = useRef<ImageOverlay | null>(null);

  // Inicializa o mapa Leaflet
  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !el.current || mapRef.current) return;
      const map = L.map(el.current, { zoomControl: true, attributionControl: true });

      // Mosaico orbital de alta resolução
      const tile = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { attribution: "Satélite: Esri, Maxar, Earthstar Geographics", maxZoom: 18 },
      ).addTo(map);

      tileLayerRef.current = tile;

      // Camadas de polígono para cada área cadastrada
      polygons.forEach((p) => {
        const layer = L.polygon(p.coords, { weight: 2, fillOpacity: 0.05 }).addTo(map);
        layer.on("click", () => onSelect(p.id));
        layersRef.current[p.id] = layer;
      });

      mapRef.current = map;
      style(selected);
      updateCoverageOverlay();
    });

    return () => {
      cancelled = true;
      if (overlayRef.current) {
        overlayRef.current.remove();
        overlayRef.current = null;
      }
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
          ? { color: "#f59e0b", weight: 3, fillOpacity: 0.02 }
          : { color: "#ffffff", weight: 1.5, fillOpacity: 0.03, dashArray: "4 4" },
      );
    });
    const l = layersRef.current[sel];
    if (l) map.fitBounds(l.getBounds(), { padding: [40, 40], maxZoom: 14 });
  }

  // Gera a reconstituição de cobertura diretamente em Canvas e projeta via L.imageOverlay
  function updateCoverageOverlay() {
    const map = mapRef.current;
    if (!map || typeof window === "undefined" || !area || area.coords.length < 3) return;

    // Atualiza filtro de época no mosaico de satélite
    const tileContainer = tileLayerRef.current?.getContainer();
    if (tileContainer) {
      if (viewMode === "thematic") {
        tileContainer.style.filter = "brightness(0.7) contrast(1.2)";
      } else if (year < 1995) {
        // Tonalidade orbital histórica (Landsat 5 época de 1985-1995)
        tileContainer.style.filter = "sepia(0.25) hue-rotate(-12deg) saturate(0.85) contrast(1.15)";
      } else if (year < 2010) {
        tileContainer.style.filter = "sepia(0.1) saturate(0.95)";
      } else {
        tileContainer.style.filter = "none";
      }
    }

    import("leaflet").then((L) => {
      if (overlayRef.current) {
        overlayRef.current.remove();
        overlayRef.current = null;
      }

      if (viewMode === "satellite") return;

      const W = 512;
      const H = 512;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const lats = area.coords.map((c) => c[0]);
      const lngs = area.coords.map((c) => c[1]);
      const minLat = Math.min(...lats);
      const maxLat = Math.max(...lats);
      const minLng = Math.min(...lngs);
      const maxLng = Math.max(...lngs);

      const dLat = maxLat - minLat || 0.0001;
      const dLng = maxLng - minLng || 0.0001;

      const toX = (lng: number) => ((lng - minLng) / dLng) * W;
      const toY = (lat: number) => ((maxLat - lat) / dLat) * H;

      // Recorta rigorosamente dentro do polígono GPS da propriedade
      ctx.beginPath();
      area.coords.forEach(([lat, lng], idx) => {
        const x = toX(lng);
        const y = toY(lat);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.clip();

      const n = 28;
      const cellW = W / n;
      const cellH = H / n;
      const cells = grid(mix, area.seed, n);

      for (let i = 0; i < cells.length; i++) {
        const cx = (i % n) * cellW;
        const cy = Math.floor(i / n) * cellH;
        const c = cells[i];

        if (c === "forest") {
          // Reconstituição de floresta nativa contínua
          ctx.fillStyle = viewMode === "thematic" ? "#1a532d" : "rgba(22, 90, 44, 0.92)"; // Copa de floresta densa cobrindo clareiras recentes
          ctx.fillRect(cx, cy, cellW + 0.6, cellH + 0.6);

          // Textura de dossel florestal
          if (viewMode !== "thematic") {
            const seedVal = Math.sin(i * 9.7 + area.seed);
            if (seedVal > 0.2) {
              ctx.fillStyle = "rgba(12, 60, 28, 0.5)";
              ctx.beginPath();
              ctx.arc(cx + cellW * 0.5, cy + cellH * 0.5, cellW * 0.45, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else if (c === "pasture") {
          // Área desmatada / pastagem aberta
          ctx.fillStyle = viewMode === "thematic" ? "#d4b138" : "rgba(212, 177, 56, 0.78)";
          ctx.fillRect(cx, cy, cellW + 0.6, cellH + 0.6);
        } else if (c === "crop") {
          // Agricultura
          ctx.fillStyle = viewMode === "thematic" ? "#d97706" : "rgba(217, 119, 6, 0.82)";
          ctx.fillRect(cx, cy, cellW + 0.6, cellH + 0.6);
        } else if (c === "urban") {
          // Solo exposto / edificações
          ctx.fillStyle = viewMode === "thematic" ? "#991b1b" : "rgba(153, 27, 27, 0.88)";
          ctx.fillRect(cx, cy, cellW + 0.6, cellH + 0.6);
        }
      }

      const dataUrl = canvas.toDataURL("image/png");
      const bounds = L.latLngBounds([
        [minLat, minLng],
        [maxLat, maxLng],
      ]);

      const effectiveOpacity = viewMode === "thematic" ? 0.95 : opacity;
      const overlay = L.imageOverlay(dataUrl, bounds, {
        opacity: effectiveOpacity,
        interactive: false,
      });

      overlay.addTo(map);
      overlayRef.current = overlay;
    });
  }

  useEffect(() => {
    style(selected);
  }, [selected]);

  useEffect(() => {
    updateCoverageOverlay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, year, mix, opacity, viewMode]);

  return <div ref={el} className="h-full min-h-[360px] w-full" />;
}
