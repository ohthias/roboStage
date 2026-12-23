"use client";

/**
 * Mapa-múndi do QuickScout (MapLibre GL JS, BSD-3).
 *
 * Base: países do Natural Earth (domínio público) servidos pelo próprio
 * RoboStage (/data/quickscout/countries-110m.geojson, ~54 KB gzip). Sem tiles
 * nem chave de terceiros: zero custo de licença, pouco consumo de dados e
 * cores tiradas do tema da plataforma (claro/escuro).
 *
 * Carregado sob demanda (next/dynamic) e desmontado fora do radar.
 */
import "maplibre-gl/dist/maplibre-gl.css";
import maplibregl, { type GeoJSONSource, type Map as MlMap, type MapLayerMouseEvent } from "maplibre-gl";
import type { FeatureCollection, Point } from "geojson";
import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/components/stage/core/Motion";
import { isLive } from "@/features/quickscout/lib/event-status";
import type { EventListItem } from "@/features/quickscout/lib/types";
import { countryLabel } from "@/features/quickscout/lib/event-types";

export type RadarMapHandle = { focusBrazil: () => void; focusWorld: () => void };

const WORLD: [[number, number], [number, number]] = [
  [-150, -50],
  [160, 68],
];
const BRAZIL: [[number, number], [number, number]] = [
  [-74.5, -34.5],
  [-33.5, 6],
];

/** Nomes do Natural Earth → nomes usados pela FIRST. */
const NE_TO_FIRST: Record<string, string> = {
  "United States of America": "USA",
  "United Kingdom": "United Kingdom",
  "South Korea": "Korea",
  Brazil: "Brazil",
};
export const countryFromMap = (ne: string) => NE_TO_FIRST[ne] ?? ne;

/** Converte qualquer cor CSS (inclusive oklch do daisyUI) para rgb(). */
function toRgb(color: string, alpha = 1): string {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const ctx = c.getContext("2d");
  if (!ctx) return `rgba(128,128,128,${alpha})`;
  ctx.fillStyle = "#808080";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `rgba(${r},${g},${b},${alpha})`;
}

function palette() {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    water: toRgb(v("--color-base-200", "#eee")),
    land: toRgb(v("--color-base-100", "#fff")),
    border: toRgb(v("--color-base-300", "#ccc")),
    ink: toRgb(v("--color-base-content", "#222")),
    inkSoft: toRgb(v("--color-base-content", "#222"), 0.35),
    live: toRgb(v("--color-primary", "#cf2a2a")),
    soon: toRgb(v("--color-accent", "#fabd32")),
    future: toRgb(v("--color-secondary", "#1e459f")),
    selected: toRgb(v("--color-secondary", "#1e459f"), 0.14),
  };
}

function toGeoJson(events: EventListItem[]): FeatureCollection<Point> {
  return {
    type: "FeatureCollection",
    features: events
      .filter((e) => e.coordinates)
      .map((e) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [e.coordinates!.lng, e.coordinates!.lat] },
        properties: {
          code: e.code,
          name: e.name,
          status: e.calendar,
          live: isLive(e.calendar) ? 1 : 0,
          approx: e.coordinates!.source === "geocoded" ? 1 : 0,
          place: [e.city, countryLabel(e.country)].filter(Boolean).join(", "),
        },
      })),
  };
}

export default function RadarMap({
  events,
  selected,
  country,
  onSelect,
  onCountry,
  handleRef,
}: {
  events: EventListItem[];
  selected?: string;
  country?: string;
  onSelect: (code: string) => void;
  onCountry: (country: string | undefined) => void;
  handleRef?: React.MutableRefObject<RadarMapHandle | null>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const ready = useRef(false);
  const labels = useRef<maplibregl.Marker[]>([]);
  const cb = useRef({ onSelect, onCountry });
  useEffect(() => {
    cb.current = { onSelect, onCountry };
  }, [onSelect, onCountry]);

  // cria o mapa uma vez
  useEffect(() => {
    if (!box.current) return;
    const p = palette();
    const reduce = prefersReducedMotion();
    const m = new maplibregl.Map({
      container: box.current,
      center: [-35, 12],
      zoom: 1.1,
      minZoom: 0.6,
      maxZoom: 11,
      attributionControl: { compact: true, customAttribution: "Natural Earth · Cidades: GeoNames (CC-BY 4.0)" },
      dragRotate: false,
      pitchWithRotate: false,
      renderWorldCopies: false,
      style: {
        version: 8,
        sources: {
          // URL absoluta: o worker do MapLibre não resolve caminhos relativos.
          countries: { type: "geojson", data: `${window.location.origin}/data/quickscout/countries-110m.geojson` },
          events: { type: "geojson", data: toGeoJson([]), cluster: true, clusterRadius: 38, clusterMaxZoom: 7 },
        },
        layers: [
          { id: "water", type: "background", paint: { "background-color": p.water } },
          { id: "land", type: "fill", source: "countries", paint: { "fill-color": p.land } },
          { id: "land-selected", type: "fill", source: "countries", filter: ["==", ["get", "name"], ""], paint: { "fill-color": p.selected } },
          { id: "borders", type: "line", source: "countries", paint: { "line-color": p.border, "line-width": 0.6 } },
          {
            id: "clusters",
            type: "circle",
            source: "events",
            filter: ["has", "point_count"],
            paint: {
              "circle-color": p.ink,
              "circle-opacity": 0.85,
              "circle-radius": ["step", ["get", "point_count"], 13, 10, 17, 30, 22],
              "circle-stroke-color": p.land,
              "circle-stroke-width": 2,
            },
          },
          {
            id: "live-halo",
            type: "circle",
            source: "events",
            filter: ["all", ["!", ["has", "point_count"]], ["==", ["get", "live"], 1]],
            paint: { "circle-color": p.live, "circle-opacity": 0.25, "circle-radius": 14 },
          },
          {
            id: "points",
            type: "circle",
            source: "events",
            filter: ["!", ["has", "point_count"]],
            paint: {
              "circle-color": ["match", ["get", "status"], "em_andamento", p.live, "hoje", p.live, "em_breve", p.soon, "programado", p.future, p.inkSoft],
              "circle-radius": ["match", ["get", "status"], "em_andamento", 7, "hoje", 7, "em_breve", 6, 5],
              "circle-stroke-color": p.land,
              "circle-stroke-width": ["case", ["==", ["get", "approx"], 1], 1, 2],
            },
          },
          {
            id: "point-selected",
            type: "circle",
            source: "events",
            filter: ["==", ["get", "code"], ""],
            paint: { "circle-color": "rgba(0,0,0,0)", "circle-radius": 11, "circle-stroke-color": p.ink, "circle-stroke-width": 2.5 },
          },
        ],
      },
    });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.current = m;

    const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10, className: "qs-popup" });

    // O contêiner pode mudar de tamanho depois de montar (grade, bottom sheet).
    const ro = new ResizeObserver(() => m.resize());
    ro.observe(box.current);
    m.on("load", () => {
      m.resize();
      m.fitBounds(WORLD, { padding: 8, duration: 0 });
      ready.current = true;
      m.fire("qs:data");
    });
    m.on("mouseenter", "points", (e: MapLayerMouseEvent) => {
      m.getCanvas().style.cursor = "pointer";
      const f = e.features?.[0];
      if (!f) return;
      const pr = f.properties as { name: string; place: string; approx: number };
      const el = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = pr.name;
      const small = document.createElement("div");
      small.textContent = pr.place + (pr.approx ? " · localização aproximada" : "");
      el.append(strong, small);
      popup.setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number]).setDOMContent(el).addTo(m);
    });
    m.on("mouseleave", "points", () => {
      m.getCanvas().style.cursor = "";
      popup.remove();
    });
    m.on("mouseenter", "clusters", () => (m.getCanvas().style.cursor = "pointer"));
    m.on("mouseleave", "clusters", () => (m.getCanvas().style.cursor = ""));
    m.on("click", "points", (e) => {
      const code = e.features?.[0]?.properties?.code as string | undefined;
      if (code) cb.current.onSelect(code);
    });
    m.on("click", "clusters", async (e) => {
      const f = e.features?.[0];
      if (!f) return;
      const src = m.getSource("events") as GeoJSONSource;
      const zoom = await src.getClusterExpansionZoom(f.properties?.cluster_id as number);
      m.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom, duration: reduce ? 0 : 500 });
    });
    m.on("click", (e) => {
      const hits = m.queryRenderedFeatures(e.point, { layers: ["points", "clusters"] });
      if (hits.length) return;
      const land = m.queryRenderedFeatures(e.point, { layers: ["land"] })[0];
      const name = land?.properties?.name as string | undefined;
      cb.current.onCountry(name ? countryFromMap(name) : undefined);
    });

    // Rótulos dos agrupamentos (HTML: dispensa fontes externas para o mapa).
    const renderLabels = () => {
      for (const mk of labels.current) mk.remove();
      labels.current = [];
      if (!m.getLayer("clusters")) return;
      const feats = m.queryRenderedFeatures({ layers: ["clusters"] });
      const seen = new Set<number>();
      for (const f of feats) {
        const id = f.properties?.cluster_id as number;
        if (seen.has(id)) continue;
        seen.add(id);
        const el = document.createElement("span");
        el.className = "pointer-events-none font-mono text-[11px] font-bold";
        el.style.color = palette().land;
        el.textContent = String(f.properties?.point_count_abbreviated ?? f.properties?.point_count);
        labels.current.push(new maplibregl.Marker({ element: el }).setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number]).addTo(m));
      }
    };
    m.on("idle", renderLabels);

    // Pulsação dos eventos em andamento (desligada com "reduzir movimento").
    let raf = 0;
    let last = 0;
    if (!reduce) {
      const tick = (t: number) => {
        raf = requestAnimationFrame(tick);
        if (t - last < 60 || document.visibilityState === "hidden") return;
        last = t;
        if (!m.getLayer("live-halo")) return;
        const phase = (t % 1600) / 1600;
        m.setPaintProperty("live-halo", "circle-radius", 8 + phase * 14);
        m.setPaintProperty("live-halo", "circle-opacity", 0.35 * (1 - phase));
      };
      raf = requestAnimationFrame(tick);
    }

    // Tema claro/escuro.
    const obs = new MutationObserver(() => {
      if (!ready.current) return;
      const q = palette();
      m.setPaintProperty("water", "background-color", q.water);
      m.setPaintProperty("land", "fill-color", q.land);
      m.setPaintProperty("land-selected", "fill-color", q.selected);
      m.setPaintProperty("borders", "line-color", q.border);
      m.setPaintProperty("clusters", "circle-color", q.ink);
      m.setPaintProperty("clusters", "circle-stroke-color", q.land);
      m.setPaintProperty("live-halo", "circle-color", q.live);
      m.setPaintProperty("points", "circle-color", ["match", ["get", "status"], "em_andamento", q.live, "hoje", q.live, "em_breve", q.soon, "programado", q.future, q.inkSoft]);
      m.setPaintProperty("points", "circle-stroke-color", q.land);
      m.setPaintProperty("point-selected", "circle-stroke-color", q.ink);
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });

    if (handleRef) {
      handleRef.current = {
        focusBrazil: () => m.fitBounds(BRAZIL, { padding: 24, duration: reduce ? 0 : 700 }),
        focusWorld: () => m.fitBounds(WORLD, { padding: 8, duration: reduce ? 0 : 700 }),
      };
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      obs.disconnect();
      for (const mk of labels.current) mk.remove();
      popup.remove();
      m.remove();
      map.current = null;
      ready.current = false;
      if (handleRef) handleRef.current = null;
    };
  }, [handleRef]);

  // dados
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const apply = () => (m.getSource("events") as GeoJSONSource | undefined)?.setData(toGeoJson(events));
    if (ready.current) apply();
    else m.once("qs:data" as never, apply);
  }, [events]);

  // seleção
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const apply = () => {
      if (!m.getLayer("point-selected")) return;
      m.setFilter("point-selected", ["==", ["get", "code"], selected ?? ""]);
      const neName = Object.entries(NE_TO_FIRST).find(([, v]) => v === country)?.[0] ?? country ?? "";
      m.setFilter("land-selected", ["==", ["get", "name"], neName]);
    };
    if (ready.current) apply();
    else m.once("qs:data" as never, apply);
  }, [selected, country]);

  return <div ref={box} className="h-full w-full" role="region" aria-label="Mapa mundial das competições da FTC. Use a lista para navegar por teclado." />;
}
