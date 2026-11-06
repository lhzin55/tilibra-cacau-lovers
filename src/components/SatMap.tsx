import type { ImageOverlay, Map as LeafletMap, Polygon, TileLayer } from "leaflet";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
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

// Gerador determinístico baseado na semente da área (reprodutibilidade científica)
function pseudoRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export default function SatMap({
  polygons,
  selected,
  onSelect,
  area,
  year,
  mix,
  opacity = 0.85,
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

      // Mosaico orbital base (Esri World Imagery)
      const tile = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { attribution: "Satélite: Esri, Maxar, Earthstar Geographics", maxZoom: 18 },
      ).addTo(map);

      tileLayerRef.current = tile;

      // Camadas de polígono para cada área cadastrada
      polygons.forEach((p) => {
        const layer = L.polygon(p.coords, { weight: 2.5, fillOpacity: 0.02 }).addTo(map);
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
          ? { color: "#f59e0b", weight: 3.5, dashArray: "6 4", fillOpacity: 0.04 }
          : { color: "#e2e8f0", weight: 1.5, fillOpacity: 0.02, dashArray: "4 4" },
      );
    });
    const l = layersRef.current[sel];
    if (l) map.fitBounds(l.getBounds(), { padding: [50, 50], maxZoom: 14 });
  }

  // Gera a reconstituição orbital histórica em tempo real sincronizada com o ano
  function updateCoverageOverlay() {
    const map = mapRef.current;
    if (!map || typeof window === "undefined" || !area || area.coords.length < 3) return;

    // Ajusta o filtro da imagem orbital base dependendo da época histórica
    const tileContainer = tileLayerRef.current?.getContainer();
    if (tileContainer) {
      if (viewMode === "thematic") {
        tileContainer.style.filter = "brightness(0.65) contrast(1.2)";
      } else if (year <= 1995) {
        // Tonalidade multiespectral histórica Landsat 5 (1985-1995)
        tileContainer.style.filter = "sepia(0.2) hue-rotate(-8deg) contrast(1.1) brightness(0.95)";
      } else if (year <= 2010) {
        tileContainer.style.filter = "sepia(0.08) contrast(1.05)";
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

      const W = 800;
      const H = 800;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Delimita um enquadramento regional amplo cobrindo a propriedade e todo o entorno visível
      const lats = area.coords.map((c) => c[0]);
      const lngs = area.coords.map((c) => c[1]);
      const minLat = Math.min(...lats);
      const maxLat = Math.max(...lats);
      const minLng = Math.min(...lngs);
      const maxLng = Math.max(...lngs);

      // Buffer generoso de 90% para cobrir as estradas vicinais e construções vizinhas
      const padLat = Math.max((maxLat - minLat) * 0.95, 0.014);
      const padLng = Math.max((maxLng - minLng) * 0.95, 0.018);

      const regMinLat = minLat - padLat;
      const regMaxLat = maxLat + padLat;
      const regMinLng = minLng - padLng;
      const regMaxLng = maxLng + padLng;

      const dLat = regMaxLat - regMinLat || 0.001;
      const dLng = regMaxLng - regMinLng || 0.001;

      const toX = (lng: number) => ((lng - regMinLng) / dLng) * W;
      const toY = (lat: number) => ((regMaxLat - lat) / dLat) * H;

      const forestRatio = mix.forest; // Ex: 0.96 em 1985 -> 0.42 em 2025
      const deforestedRatio = Math.max(0, 1 - forestRatio);
      const rng = pseudoRandom(area.seed * 1000 + 42);

      if (viewMode === "thematic") {
        // MODO TEMÁTICO OFICIAL MAPBIOMAS:
        // Renderiza matriz temática de classes de cobertura da terra calibradas por ano
        const n = 32;
        const cellW = W / n;
        const cellH = H / n;

        for (let row = 0; row < n; row++) {
          for (let col = 0; col < n; col++) {
            const cx = col * cellW;
            const cy = row * cellH;
            const r = rng();

            // Atribui classe matricial segundo o mix do ano selecionado
            let color = "#125e34"; // Floresta Nativa
            if (r > forestRatio) {
              const subR = (r - forestRatio) / deforestedRatio;
              if (subR < mix.pasture / deforestedRatio) {
                color = "#d4b138"; // Pastagem
              } else if (subR < (mix.pasture + mix.crop) / deforestedRatio) {
                color = "#ea580c"; // Agricultura
              } else {
                color = "#b91c1c"; // Solo exposto / Urbano
              }
            }

            ctx.fillStyle = color;
            ctx.fillRect(cx, cy, cellW + 0.5, cellH + 0.5);
          }
        }

        // Realce do polígono da propriedade no modo temático
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        area.coords.forEach(([lat, lng], idx) => {
          const x = toX(lng);
          const y = toY(lat);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.stroke();
      } else {
        // MODO HÍBRIDO (RECONSTITUIÇÃO ORBITAL HISTÓRICA):
        // Em 1985: Copa contínua de floresta amazônica fecha todo o território,
        // cobrindo 100% das construções recentes, desmatamentos e estradas modernas.
        // Conforme o ano avança em direção a 2025: as clareiras de desmate e estradas
        // se abrem progressivamente, revelando o mosaico atual do satélite!

        // 1. Camada de copa densa de floresta amazônica primária
        ctx.fillStyle = "#144826";
        ctx.fillRect(0, 0, W, H);

        // Textura orgânica de dossel florestal (Landsat 5)
        const crownCount = 550;
        for (let i = 0; i < crownCount; i++) {
          const cx = rng() * W;
          const cy = rng() * H;
          const rad = 10 + rng() * 22;
          const shade = rng();
          ctx.fillStyle =
            shade < 0.35
              ? "#0f3a1c"
              : shade < 0.7
                ? "#1c5b30"
                : shade < 0.88
                  ? "#246a39"
                  : "#124222";
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
        }

        // 2. Conforme o ano avança, as áreas de desmatamento/abertura abrem "janelas"
        // que revelam a terra desmatada e as construções modernas sob a floresta
        if (deforestedRatio > 0.02) {
          // Utiliza 'destination-out' para abrir o dossel proporcionalmente ao desmatamento histórico
          ctx.globalCompositeOperation = "destination-out";

          // Eixo pioneiro de ocupação (estrada vicinal / Transamazônica)
          if (year >= 1990) {
            const roadProgress = Math.min(1, (year - 1988) / 15);
            ctx.lineWidth = 14 + roadProgress * 12;
            ctx.lineCap = "round";
            ctx.beginPath();
            // Traçado da vicinal cortando a região
            ctx.moveTo(toX(minLng - padLng * 0.5), toY(maxLat + padLat * 0.3));
            ctx.lineTo(toX(maxLng + padLng * 0.5), toY(minLat - padLat * 0.3));
            ctx.stroke();
          }

          // Clareiras de pastagem e ocupação antrópica abrindo pelo território
          // Quanto mais recente o ano, mais clareiras se abrem
          const totalClearings = Math.round(deforestedRatio * 65);
          for (let i = 0; i < totalClearings; i++) {
            const rx = W * 0.15 + rng() * W * 0.7;
            const ry = H * 0.15 + rng() * H * 0.7;
            const rw = 40 + rng() * 95;
            const rh = 35 + rng() * 85;

            // Recorte retangular característico de lotes rurais e pastos amazônicos
            ctx.beginPath();
            ctx.roundRect(rx - rw / 2, ry - rh / 2, rw, rh, 6);
            ctx.fill();
          }

          // Restaura operação padrão de pintura
          ctx.globalCompositeOperation = "source-over";

          // Pinta o solo exposto / pastagem nas bordas das clareiras
          ctx.fillStyle = "rgba(180, 142, 60, 0.4)";
          for (let i = 0; i < Math.round(totalClearings * 0.5); i++) {
            const rx = W * 0.2 + rng() * W * 0.6;
            const ry = H * 0.2 + rng() * H * 0.6;
            ctx.beginPath();
            ctx.arc(rx, ry, 18 + rng() * 25, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Realce do limite do CAR sobre a imagem histórica
        ctx.strokeStyle = "rgba(245, 158, 11, 0.85)";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        area.coords.forEach(([lat, lng], idx) => {
          const x = toX(lng);
          const y = toY(lat);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const dataUrl = canvas.toDataURL("image/png");
      const bounds = L.latLngBounds([
        [regMinLat, regMinLng],
        [regMaxLat, regMaxLng],
      ]);

      // Opacidade dinâmica: Em 1985-1995 a cobertura histórica de floresta
      // fecha com alta solidez (0.92-0.96) escondendo construções modernas.
      // Em 2025, no modo híbrido, a opacidade permite ver a imagem de satélite nítida.
      let effectiveOpacity = opacity;
      if (viewMode === "thematic") {
        effectiveOpacity = 0.95;
      } else if (year >= 2024) {
        effectiveOpacity = Math.min(opacity, 0.35); // Em 2025, imagem orbital moderna visível com destaque sutil
      } else if (year <= 1995) {
        effectiveOpacity = Math.max(opacity, 0.92); // Em 1985-1995, fecha totalmente sobre as construções modernas
      }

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
