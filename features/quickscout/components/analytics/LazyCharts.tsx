"use client";

/** Gráficos carregados sob demanda (carregamento progressivo). */
import dynamic from "next/dynamic";
import { SkeletonBlock } from "@/components/stage";

const loading = () => <SkeletonBlock className="h-36 w-full" />;

export const SeriesChart = dynamic(() => import("./Charts").then((m) => m.SeriesChart), { ssr: false, loading });
export const RankBars = dynamic(() => import("./Charts").then((m) => m.RankBars), { ssr: false, loading });
export const EvolutionChart = dynamic(() => import("./Charts").then((m) => m.EvolutionChart), { ssr: false, loading });
export const CompareBars = dynamic(() => import("./Charts").then((m) => m.CompareBars), { ssr: false, loading });
export const CompareRadar = dynamic(() => import("./Charts").then((m) => m.CompareRadar), { ssr: false, loading });
