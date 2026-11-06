import type { ImageryResult } from "@/server/imagery";
import type { Map as LeafletMap, Polygon, TileLayer, ImageOverlay } from "leaflet";
import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { classForDraw, COVER_COLORS, toRatios } from "@/lib/cover";
import type { Area, Cls } from "@/lib/types";

/**
 * Modos de visualização:
 *  - "satellite": imagem de satélite REAL do ano escolhido, sem nada por cima.
 *  - "hybrid": imagem real + cobertura SIMULADA recortada no polígono da área.
 *  - "thematic": cobertura SIMULADA no entorno, com transparência ajustável.
 */
export type ViewMode = "hybrid" | "thematic" | "satellite";

type Props = {
  polygons: { id: string; coords: [number, number][] }[];
  selected: string;
  onSelect: (id: string) => void;
  area: Area;
  /** Hectares por classe no ano escolhido (série simulada). */
  mix: Record<Cls, number>;
  opacity?: number;
  viewMode?: ViewMode;
  /** Resultado da busca de imagem real para o ano escolhido (null = carregando). */
  imagery: ImageryResult | null;
  /** Chamado quando os tiles da imagem não carregam (ex.: sem internet). */
  onImageryError?: (message: string) => void;
};

// Gerador determinístico baseado na semente da área: a mesma célula mantém o
// mesmo sorteio em todos os anos, então a conversão de floresta avança de forma
// coerente quando o usuário move o controle de ano.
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
  mix,
  opacity = 0.5,
  viewMode = "satellite",
  imagery,
  onImageryError,
}: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const tileRef = useRef<TileLayer | null>(null);
  const layersRef = useRef<Record<string, Polygon>>({});
  const overlayRef = useRef<ImageOverlay | null>(null);
  const onErrorRef = useRef(onImageryError);
  onErrorRef.current = onImageryError;
  // Mantém a opacidade atual sem redesenhar a camada durante o arraste.
  const opacityRef = useRef(opacity);
  opacityRef.current = opacity;
  const [ready, setReady] = useState(false);

  // Inicializa o mapa Leaflet (uma vez)
  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !el.current || mapRef.current) return;
      const map = L.map(el.current, { zoomControl: true, attributionControl: true });
      // Camada de cobertura sempre abaixo do contorno (z=400) e acima dos tiles (z=200).
      const coverPane = map.createPane("simulated-cover-pane");
      coverPane.style.zIndex = "350";
      coverPane.style.pointerEvents = "none";
      polygons.forEach((p) => {
        const layer = L.polygon(p.coords, { weight: 2.5, fillOpacity: 0.02 }).addTo(map);
        layer.on("click", () => onSelect(p.id));
        layersRef.current[p.id] = layer;
      });
      mapRef.current = map;
      setReady(true);
    });
    return () => {
      cancelled = true;
      overlayRef.current?.remove();
      overlayRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      tileRef.current = null;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Leaflet precisa recalcular o tamanho depois que o grid responsivo muda.
  // Sem isso, o mapa pode desenhar tiles deslocados até atualizar a página.
  useEffect(() => {
    const map = mapRef.current;
    const container = el.current;
    if (!ready || !map || !container) return;
    let frame = 0;
    const updateSize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (mapRef.current === map) map.invalidateSize({ pan: false, animate: false });
      });
    };
    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    updateSize();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [ready]);

  // Estilo dos polígonos e enquadramento ao trocar de área
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    Object.entries(layersRef.current).forEach(([id, layer]) => {
      layer.setStyle(
        id === selected
          ? { color: "#f59e0b", weight: 3.5, dashArray: "6 4", fillOpacity: 0.04 }
          : { color: "#e2e8f0", weight: 1.5, fillOpacity: 0.02, dashArray: "4 4" },
      );
    });
    const l = layersRef.current[selected];
    if (l) map.fitBounds(l.getBounds(), { padding: [50, 50], maxZoom: 14 });
  }, [ready, selected]);

  // Camada base: imagem de satélite REAL do ano escolhido.
  // A camada anterior é removida assim que chega a nova, para nunca exibir uma
  // imagem de outro ano sob a legenda do ano atual.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    // Remove também durante o carregamento: nunca deixa imagens do ano anterior.
    tileRef.current?.remove();
    tileRef.current = null;
    if (!imagery?.ok) return;

    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || mapRef.current !== map) return;
      const layer = L.tileLayer(imagery.tileUrl, {
        attribution: imagery.attribution,
        maxZoom: 18,
        maxNativeZoom: imagery.maxNativeZoom,
      });
      let loaded = 0;
      let errors = 0;
      let warned = false;
      layer.on("tileload", () => {
        loaded++;
      });
      layer.on("tileerror", () => {
        if (tileRef.current !== layer) return;
        errors++;
        if (!warned && loaded === 0 && errors >= 4) {
          warned = true;
          onErrorRef.current?.(
            `As imagens de ${imagery.requestedYear} não carregaram. Verifique a conexão com a internet.`,
          );
        }
      });
      tileRef.current = layer;
      layer.addTo(map);
    });
    return () => {
      cancelled = true;
    };
  }, [ready, imagery]);

  // Sobreposição de cobertura SIMULADA (modos "hybrid" e "thematic")
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    overlayRef.current?.remove();
    overlayRef.current = null;
    if (viewMode === "satellite" || area.coords.length < 3) return;

    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || mapRef.current !== map) return;
      const W = 800;
      const H = 800;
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
      // No modo temático cobre também o entorno; no híbrido só a área.
      const margin = viewMode === "thematic" ? 0.95 : 0.05;
      const padLat = Math.max((maxLat - minLat) * margin, 0.0005);
      const padLng = Math.max((maxLng - minLng) * margin, 0.0005);
      const regMinLat = minLat - padLat;
      const regMaxLat = maxLat + padLat;
      const regMinLng = minLng - padLng;
      const regMaxLng = maxLng + padLng;
      const toX = (lng: number) => ((lng - regMinLng) / (regMaxLng - regMinLng)) * W;
      const toY = (lat: number) => ((regMaxLat - lat) / (regMaxLat - regMinLat)) * H;

      ctx.save();
      if (viewMode === "hybrid") {
        // Recorta a cobertura no polígono da área.
        ctx.beginPath();
        area.coords.forEach(([lat, lng], i) => {
          if (i === 0) ctx.moveTo(toX(lng), toY(lat));
          else ctx.lineTo(toX(lng), toY(lat));
        });
        ctx.closePath();
        ctx.clip();
      }
      const ratios = toRatios(mix);
      const rng = pseudoRandom(area.seed * 1000 + 42);
      const n = 40;
      const cw = W / n;
      const ch = H / n;
      for (let row = 0; row < n; row++) {
        for (let col = 0; col < n; col++) {
          ctx.fillStyle = COVER_COLORS[classForDraw(rng(), ratios)];
          ctx.fillRect(col * cw, row * ch, cw + 0.5, ch + 0.5);
        }
      }
      ctx.restore();

      const bounds = L.latLngBounds([
        [regMinLat, regMinLng],
        [regMaxLat, regMaxLng],
      ]);
      const overlay = L.imageOverlay(canvas.toDataURL("image/png"), bounds, {
        pane: "simulated-cover-pane",
        opacity: opacityRef.current,
        interactive: false,
      });
      overlay.addTo(map);
      overlayRef.current = overlay;
    });
    return () => {
      cancelled = true;
    };
  }, [ready, area, mix, viewMode]);

  // Trocar a transparência nunca deve gerar outro canvas nem trocar a imagem base.
  useEffect(() => {
    overlayRef.current?.setOpacity(opacity);
  }, [ready, opacity]);

  return <div ref={el} className="h-full min-h-[360px] w-full bg-muted" />;
}
