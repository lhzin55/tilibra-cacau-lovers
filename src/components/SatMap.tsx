import type { Map as LeafletMap, Polygon, SVGOverlay } from "leaflet";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import { grid } from "@/lib/simulation";
import type { Area, Cls } from "@/lib/types";

export type ViewMode = "hybrid" | "thematic" | "satellite";

const COLOR_MAP: Record<Cls, string> = {
  forest: "#1f5f38", // Verde floresta nativa densa
  pasture: "#d4b138", // Amarelo pastagem
  crop: "#d97706", // Laranja agricultura
  urban: "#991b1b", // Vermelho/vinho urbanizado ou solo exposto
};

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
  opacity = 0.65,
  viewMode = "hybrid",
}: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layersRef = useRef<Record<string, Polygon>>({});
  const overlayRef = useRef<SVGOverlay | null>(null);

  // Inicializa o mapa Leaflet
  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !el.current || mapRef.current) return;
      const map = L.map(el.current, { zoomControl: true, attributionControl: true });

      // Mosaico orbital de alta resolução
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { attribution: "Satélite: Esri, Maxar, Earthstar Geographics", maxZoom: 18 },
      ).addTo(map);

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
          ? { color: "#f59e0b", weight: 3, fillOpacity: 0.05 }
          : { color: "#ffffff", weight: 1.5, fillOpacity: 0.03, dashArray: "4 4" },
      );
    });
    const l = layersRef.current[sel];
    if (l) map.fitBounds(l.getBounds(), { padding: [40, 40], maxZoom: 14 });
  }

  // Atualiza sobreposição temática de cobertura sincronizada com o ano selecionado
  function updateCoverageOverlay() {
    const map = mapRef.current;
    if (!map || typeof window === "undefined") return;

    import("leaflet").then((L) => {
      if (overlayRef.current) {
        overlayRef.current.remove();
        overlayRef.current = null;
      }

      if (viewMode === "satellite" || !area || area.coords.length < 3) return;

      const n = 28;
      const cells = grid(mix, area.seed, n);

      // Calcula bounding box e polígono em coordenadas relativas SVG [0..n, 0..n]
      const lats = area.coords.map((c) => c[0]);
      const lngs = area.coords.map((c) => c[1]);
      const minLat = Math.min(...lats);
      const maxLat = Math.max(...lats);
      const minLng = Math.min(...lngs);
      const maxLng = Math.max(...lngs);

      const dLat = maxLat - minLat || 0.0001;
      const dLng = maxLng - minLng || 0.0001;

      const svgPolyPoints = area.coords
        .map(([lat, lng]) => {
          const x = ((lng - minLng) / dLng) * n;
          const y = ((maxLat - lat) / dLat) * n;
          return `${x.toFixed(2)},${y.toFixed(2)}`;
        })
        .join(" ");

      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      svg.setAttribute("viewBox", `0 0 ${n} ${n}`);

      const clipId = `clip-area-${area.id}`;
      svg.innerHTML = `
        <defs>
          <clipPath id="${clipId}">
            <polygon points="${svgPolyPoints}" />
          </clipPath>
        </defs>
        <g clip-path="url(#${clipId})">
          ${cells
            .map((c, i) => {
              const x = i % n;
              const y = Math.floor(i / n);
              return `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${COLOR_MAP[c]}" />`;
            })
            .join("")}
        </g>
      `;

      const bounds = L.latLngBounds([
        [minLat, minLng],
        [maxLat, maxLng],
      ]);

      const effectiveOpacity = viewMode === "thematic" ? 0.95 : opacity;
      const overlay = L.svgOverlay(svg, bounds, {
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
