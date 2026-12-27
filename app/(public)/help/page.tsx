"use client";

import { useEffect, useMemo, useState } from "react";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import {
  Accordion,
  AnimatedBackground,
  Button,
  ButtonLink,
  Card,
  Chip,
  DisplayHeading,
  EmptyState,
  Input,
  Kicker,
  Mascot,
  Reveal,
  Section,
  SkeletonBlock,
  Sparkle,
  StickerTag,
  cn,
} from "@robostage/stageui";
import {
  BookOpen,
  ClipboardCheck,
  Dumbbell,
  Search,
  Shapes,
  Trophy,
  ToolCase,
  X,
  Bot,
  ToyBrick,
  Gamepad2,
  LifeBuoy,
} from "lucide-react";
import { NewTabNote } from "@/components/kit/TextLink";

interface ToolDetail {
  title: string;
  content: string;
}

type Competition = "all" | "fll" | "ftc" | "obr";
type ToolCategory =
  | "all"
  | "planning"
  | "training"
  | "competition"
  | "documentation"
  | "general";

interface Tool {
  name: string;
  description: string;
  details: ToolDetail[];
  competitions?: Exclude<Competition, "all">[];
  category?: Exclude<ToolCategory, "all">;
}

const competitions: {
  key: Competition;
  label: string;
  icon: typeof Trophy;
}[] = [
  { key: "all", label: "Todas", icon: Shapes },
  { key: "fll", label: "FLL", icon: ToyBrick },
  { key: "ftc", label: "FTC", icon: Gamepad2 },
  { key: "obr", label: "OBR", icon: Bot },
];

const categories: {
  key: ToolCategory;
  label: string;
  icon: typeof Trophy;
}[] = [
  { key: "all", label: "Todas", icon: Shapes },
  { key: "planning", label: "Planejamento", icon: ClipboardCheck },
  { key: "training", label: "Treino", icon: Dumbbell },
  { key: "competition", label: "Competição", icon: Trophy },
  { key: "documentation", label: "Documentação", icon: BookOpen },
  { key: "general", label: "Geral", icon: ToolCase },
];

export default function HelpDesk() {
  const [search, setSearch] = useState("");
  const [selectedCompetition, setSelectedCompetition] =
    useState<Competition>("all");
  const [selectedCategory, setSelectedCategory] = useState<ToolCategory>("all");
  const [tools, setTools] = useState<Tool[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const loadTools = async () => {
      try {
        const response = await fetch("/api/data/toolsAbout", {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Falha ao carregar ferramentas");
        }

        const data: Tool[] = await response.json();

        if (mounted) {
          setTools(data);
        }
      } catch (error) {
        console.error("Erro ao carregar tools:", error);

        if (mounted) {
          setTools([]);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadTools();

    return () => {
      mounted = false;
    };
  }, []);

  const filteredTools = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return tools.filter((tool) => {
      const matchesCompetition =
        selectedCompetition === "all" ||
        tool.competitions?.includes(selectedCompetition);
      const matchesCategory =
        selectedCategory === "all" || tool.category === selectedCategory;
      const name = tool.name?.toLowerCase() ?? "";
      const description = tool.description?.toLowerCase() ?? "";

      return (
        matchesCompetition &&
        matchesCategory &&
        (!normalizedSearch ||
          name.includes(normalizedSearch) ||
          description.includes(normalizedSearch))
      );
    });
  }, [tools, search, selectedCompetition, selectedCategory]);

  const filtersOn = !!search || selectedCompetition !== "all" || selectedCategory !== "all";
  const clearFilters = () => {
    setSearch("");
    setSelectedCompetition("all");
    setSelectedCategory("all");
  };

  return (
    <>
      <Navbar />
      <main id="conteudo" className="relative min-h-screen overflow-x-clip bg-base-100">
        {/* ============================================================ TOPO */}
        <section className="relative isolate overflow-hidden">
          <AnimatedBackground />
          <div className="mx-auto max-w-6xl px-4 pb-14 pt-12 sm:px-6 sm:pt-16 lg:px-8">
            <div className="relative mx-auto max-w-3xl text-center">
              <Mascot size={72} motion="wiggle" rotate={-8} className="absolute -left-4 -top-4 hidden md:block" />
              <Sparkle size={34} tone="accent" motion="spin" className="absolute -right-2 top-6 hidden md:block" />
              <Reveal effect="fade-up">
                <DisplayHeading as="h1" size="lg" align="center" tag="Help Desk" tagStyle="sticker" tagTone="accent" highlight="a ajuda que você precisa">
                  Encontre
                </DisplayHeading>
                <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-base-content/65 sm:text-lg">
                  Escolha uma competição e uma categoria para encontrar rapidamente as ferramentas e os recursos do RoboStage.
                </p>
              </Reveal>
            </div>

            <Reveal effect="fade-up" delay={150}>
              <Card featured className="mx-auto mt-12 max-w-5xl space-y-7 border border-base-300 p-6 sm:p-8">
                {/* Competição */}
                <div>
                  <Kicker className="mb-3">SELECIONE A COMPETIÇÃO</Kicker>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" role="tablist" aria-label="Filtrar por competição">
                    {competitions.map((competition) => {
                      const Icon = competition.icon;
                      const isActive = selectedCompetition === competition.key;
                      return (
                        <button
                          key={competition.key}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => {
                            setSelectedCompetition(competition.key);
                            setSelectedCategory("all");
                          }}
                          className={cn(
                            "group flex min-h-14 items-center gap-3 rounded-tl-2xl rounded-br-2xl border px-4 py-3 text-left text-sm font-bold transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-base-100",
                            isActive
                              ? "stage-noise stage-shadow border-primary bg-primary text-primary-content"
                              : "stage-paper border-base-300 bg-base-100 text-base-content hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/5",
                          )}
                        >
                          <span
                            className={cn(
                              "grid size-9 shrink-0 place-items-center rounded-tl-lg rounded-br-lg transition-colors",
                              isActive ? "bg-white/15" : "bg-base-200 text-base-content/60 group-hover:text-primary",
                            )}
                          >
                            <Icon className="size-4" aria-hidden />
                          </span>
                          <span className="min-w-0">{competition.label}</span>
                          <span className={cn("ml-auto size-2 shrink-0 rounded-full", isActive ? "bg-primary-content" : "bg-base-300")} />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Categorias */}
                <div>
                  <Kicker className="mb-3">EXPLORE POR CATEGORIA</Kicker>
                  <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filtrar por categoria">
                    {categories.map((category) => {
                      const Icon = category.icon;
                      return (
                        <Chip
                          key={category.key}
                          active={selectedCategory === category.key}
                          tone="ink"
                          icon={<Icon className="size-4" aria-hidden />}
                          onClick={() => setSelectedCategory(category.key)}
                          className="min-h-10 shrink-0 px-4 text-sm"
                        >
                          {category.label}
                        </Chip>
                      );
                    })}
                  </div>
                </div>

                {/* Busca */}
                <div>
                  <label htmlFor="tool-search" className="sr-only">
                    Buscar ferramentas
                  </label>
                  <div className="relative">
                    <Input
                      id="tool-search"
                      type="search"
                      placeholder="Buscar ferramentas e recursos..."
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      autoComplete="off"
                      icon={<Search className="size-5" aria-hidden />}
                      className="h-14 rounded-tl-xl rounded-br-xl pr-12 text-base"
                    />
                    {search && (
                      <Button
                        tone="ghost"
                        shape="circle"
                        size="sm"
                        onClick={() => setSearch("")}
                        aria-label="Limpar busca"
                        className="absolute right-3 top-1/2 -translate-y-1/2"
                      >
                        <X className="size-4" aria-hidden />
                      </Button>
                    )}
                  </div>

                  {!loading && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1">
                      <p className="text-sm text-base-content/60" aria-live="polite">
                        <strong className="text-base-content">{filteredTools.length}</strong>{" "}
                        {filteredTools.length === 1 ? "ferramenta encontrada" : "ferramentas encontradas"}
                      </p>
                      {filtersOn && (
                        <Button tone="ghost" size="xs" shape="rounded" onClick={clearFilters} className="text-primary">
                          Limpar filtros
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            </Reveal>
          </div>
        </section>

        {/* ======================================================= RESULTADOS */}
        <Section edgeTop="torn">
          {loading ? (
            <div className="space-y-4" role="status" aria-label="Carregando ferramentas">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex gap-4 rounded-tl-2xl rounded-br-2xl border border-base-300 p-6">
                  <SkeletonBlock className="size-14 shrink-0" />
                  <div className="flex-1 space-y-3">
                    <SkeletonBlock className="h-5 w-1/3" />
                    <SkeletonBlock className="h-4 w-4/5" />
                  </div>
                </div>
              ))}
              <span className="sr-only">Carregando ferramentas...</span>
            </div>
          ) : filteredTools.length > 0 ? (
            <div className="space-y-4 max-w-5xl mx-auto">
              {filteredTools.map((tool, index) => (
                <Reveal key={tool.name} delay={Math.min(index, 6) * 40}>
                  <Card corner className="group overflow-hidden border border-base-300 p-0 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30">
                    <div
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-1 origin-bottom scale-y-0 bg-primary transition-transform duration-300 group-hover:scale-y-100"
                    />
                    <div className="p-5 sm:p-6 md:p-7">
                      <div className="mb-5 flex items-start gap-4">
                        <div className="grid size-12 shrink-0 place-items-center rounded-tl-xl rounded-br-xl bg-primary/10 text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-primary-content sm:size-14">
                          <ToolCase className="size-5 sm:size-6" aria-hidden />
                        </div>
                        <div className="min-w-0 flex-1 pt-0.5">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <h2 className="stage-display text-lg sm:text-xl">{tool.name}</h2>
                            <span className="font-mono text-[10px] font-bold tracking-wider text-base-content/35">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            {tool.competitions?.map((c) => (
                              <StickerTag key={c} size="sm" shadow={false}>
                                {c}
                              </StickerTag>
                            ))}
                          </div>
                          <p className="mt-2 max-w-4xl text-sm leading-relaxed text-base-content/65 sm:text-base">{tool.description}</p>
                        </div>
                      </div>
                      {tool.details?.length > 0 && (
                        <div className="border-t border-base-300/70 pt-4">
                          <Accordion items={tool.details} />
                        </div>
                      )}
                    </div>
                  </Card>
                </Reveal>
              ))}
            </div>
          ) : (
            <div className="mx-auto max-w-lg py-8">
              <EmptyState
                title="Nenhuma ferramenta encontrada"
                description={`Não encontramos recursos para os filtros selecionados${search ? ` e para a busca “${search}”` : ""}. Experimente alterar os critérios ou limpar os filtros.`}
                action={
                  <Button size="sm" onClick={clearFilters} iconRight={<X className="size-4" aria-hidden />}>
                    Limpar filtros
                  </Button>
                }
              />
            </div>
          )}

          <Reveal>
            <Card tone="paper" className="mt-12 flex flex-col items-start gap-4 border border-dashed sm:flex-row sm:items-center sm:justify-between max-w-5xl mx-auto p-6 sm:p-8">
              <p className="flex items-center gap-3 font-semibold">
                <LifeBuoy className="size-5" aria-hidden />
                Não achou o que procurava?
              </p>
              <ButtonLink href="https://github.com/ohthias/roboStage/issues/new/choose" target="_blank" rel="noopener noreferrer" tone="outline" size="sm" shape="rounded">
                Perguntar no GitHub
              <NewTabNote /></ButtonLink>
            </Card>
          </Reveal>
        </Section>
      </main>

      <Footer />
    </>
  );
}