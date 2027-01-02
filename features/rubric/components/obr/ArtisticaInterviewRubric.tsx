"use client";

import { useEffect, useMemo, useState } from "react";
import { Users } from "lucide-react";
import Header from "@/components/layout/Header";
import {
  Callout,
  InlineAlert,
  Panel,
  Segmented,
  StickerTag,
  ToolButton,
  ToolInput,
  ToolScope,
  ToolTabs,
  useToolConfirm,
} from "@robostage/stageui";
import { TextLink } from "@/components/kit/TextLink";
import { updateArtistica, useArtistica } from "@/features/leagues/obr/artistica/hooks/useArtistica";
import { INTERVIEW_MINUTES } from "@/features/leagues/obr/artistica/lib/rules";
import RubricSheet from "@/features/rubric/components/RubricSheet";
import ArtisticaPrepSheet from "./ArtisticaPrepSheet";
import ArtisticaScorePanel from "./ArtisticaScorePanel";
import InterviewTimer from "./InterviewTimer";
import {
  FEATURE_COUNT,
  FEATURE_INDICATOR_LABELS,
  FEATURES,
  FEATURES_CATEGORY,
  FIXED_CATEGORIES,
  INTERVIEW_FACTS,
  LEVEL_FOUR_PLACEHOLDER,
  LEVEL_FOUR_TEXT,
  LEVEL_LABELS,
  MANUAL_REF,
  buildFeaturesCategory,
  type FeatureId,
  type LevelKey,
} from "@/features/rubric/lib/obr-artistica";

const STORAGE_KEY = "obr-artistica-rubrica:v1";

type Nivel = "1" | "2";

interface SavedState {
  teamName: string;
  nivel: Nivel;
  rehearsal: string;
  features: FeatureId[];
  scores: Record<string, LevelKey | undefined>;
  comments: Record<string, string>;
  checklist: Record<string, boolean>;
  answers: Record<string, string>;
}

const EMPTY: SavedState = {
  teamName: "",
  nivel: "2",
  rehearsal: "",
  features: [],
  scores: {},
  comments: {},
  checklist: {},
  answers: {},
};

type TabId = "preparo" | typeof FEATURES_CATEGORY.id | (typeof FIXED_CATEGORIES)[number]["id"];

const labelCls = "mb-1 block text-[11px] font-semibold uppercase tracking-wider text-base-content/50";

export default function ArtisticaInterviewRubric() {
  const { confirm, dialog } = useToolConfirm();
  const [tab, setTab] = useState<TabId>("preparo");
  const [state, setState] = useState<SavedState>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  // Com uma equipe aberta na Central, os quatro recursos são os dela, nas duas telas.
  const { current: team } = useArtistica();
  const chosen = team ? team.features : state.features;
  const teamName = team ? team.name : state.teamName;

  // Rascunho salvo neste navegador, para a equipe voltar entre um ensaio e outro.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restaura o rascunho salvo após montar
      if (raw) setState({ ...EMPTY, ...(JSON.parse(raw) as Partial<SavedState>) });
    } catch {
      /* armazenamento indisponível: segue sem rascunho */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const id = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        /* ignora */
      }
    }, 300);
    return () => window.clearTimeout(id);
  }, [state, loaded]);

  const patch = (p: Partial<SavedState>) => setState((s) => ({ ...s, ...p }));

  const featuresCategory = useMemo(() => buildFeaturesCategory(chosen), [chosen]);
  const categories = useMemo(() => [featuresCategory, ...FIXED_CATEGORIES], [featuresCategory]);

  const tabs = useMemo(
    () => [
      { value: "preparo" as TabId, label: "Preparação" },
      ...categories.map((c) => ({ value: c.id as TabId, label: c.name })),
    ],
    [categories],
  );

  const featureNotes = useMemo(() => {
    const map: Record<string, string | undefined> = {};
    for (const f of FEATURES) map[`rc-${f.id}`] = f.ruleNote;
    return map;
  }, []);

  function toggleFeature(id: FeatureId) {
    if (team) {
      updateArtistica((s) => ({
        ...s,
        projects: s.projects.map((p) => {
          if (p.id !== team.id) return p;
          if (p.features.includes(id)) return { ...p, features: p.features.filter((f) => f !== id) };
          return p.features.length < FEATURE_COUNT ? { ...p, features: [...p.features, id] } : p;
        }),
      }));
      return;
    }
    setState((s) => {
      if (s.features.includes(id)) return { ...s, features: s.features.filter((f) => f !== id) };
      if (s.features.length >= FEATURE_COUNT) return s;
      // Mantém a ordem do manual.
      const next = [...s.features, id];
      return { ...s, features: FEATURES.map((f) => f.id).filter((f) => next.includes(f)) };
    });
  }

  async function handleReset() {
    if (
      await confirm({
        title: "Limpar a rubrica?",
        message: "Recursos, níveis, evidências, lista de material e respostas de ensaio serão apagados deste navegador.",
        confirmLabel: "Limpar",
      })
    ) {
      setState(EMPTY);
      setTab("preparo");
    }
  }

  return (
    <main id="conteudo" className="mx-auto min-h-screen w-full max-w-6xl space-y-8 px-4 pb-24 pt-8">
      <Header
        type="OBR · Robótica Artística"
        name="Ensaio da"
        highlight="Entrevista"
        description="Uma rubrica para a equipe se autoavaliar antes da entrevista técnica: escolha os quatro recursos, marque o nível de preparo em cada linha (1 a 4) e ensaie com o cronômetro da sua etapa."
      >
        <StickerTag tone="accent" rotate={-2} size="sm">
          Simulação · não oficial
        </StickerTag>
        <span className="font-mono text-xs text-base-content/60">
          {INTERVIEW_MINUTES.estadual} min na Estadual, {INTERVIEW_MINUTES.nacional} na Nacional · {INTERVIEW_FACTS.maxPoints} pts ({INTERVIEW_FACTS.weightPct}% da nota na Nacional) ·{" "}
          {INTERVIEW_FACTS.judges} juízes · {INTERVIEW_FACTS.features} recursos
        </span>
      </Header>

      <Callout type="info" title="Para treinar a conversa, não para prever a nota" className="no-print">
        <p>
          Os níveis daqui são do RoboStage, com base no {MANUAL_REF}. Os critérios e pontos que os juízes usam em 2026
          estão na ficha de entrevista da <TextLink href="/obr/artistica">Central da Artística</TextLink>.
        </p>
      </Callout>

      <ToolScope className="space-y-4 rounded-tl-[1.5rem] rounded-br-[1.5rem] border border-base-300 p-4 sm:p-5">
        <Panel title="Equipe e ensaio" icon={<Users />}>
          <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-[1fr_auto_12rem]">
            <label className="col-span-2 sm:col-span-1">
              <span className={labelCls}>Nome da equipe</span>
              <ToolInput value={teamName} readOnly={!!team} title={team ? "Equipe aberta na Central da Artística" : undefined} onChange={(e) => patch({ teamName: e.target.value })} placeholder="Nome" />
            </label>
            <div>
              <span className={labelCls}>Nível</span>
              <Segmented<Nivel>
                label="Nível"
                value={state.nivel}
                onChange={(v) => patch({ nivel: v })}
                options={[
                  { value: "1", label: "Nível 1" },
                  { value: "2", label: "Nível 2" },
                ]}
              />
            </div>
            <label>
              <span className={labelCls}>Data do ensaio</span>
              <ToolInput type="date" value={state.rehearsal} onChange={(e) => patch({ rehearsal: e.target.value })} />
            </label>
          </div>
        </Panel>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px] [&>*]:min-w-0">
          <div>
            <div className="no-print mb-4 overflow-x-auto">
              <ToolTabs tabs={tabs} value={tab} onChange={setTab} className="min-w-max" />
            </div>

            <section className={tab === "preparo" ? "block" : "hidden print:block"}>
              <ArtisticaPrepSheet
                features={chosen}
                onToggleFeature={toggleFeature}
                checklist={state.checklist}
                onToggleItem={(id) => patch({ checklist: { ...state.checklist, [id]: !state.checklist[id] } })}
                answers={state.answers}
                onAnswer={(id, v) => patch({ answers: { ...state.answers, [id]: v } })}
              />
            </section>

            {categories.map((cat) => (
              <section key={cat.id} className={cat.id === tab ? "block space-y-3" : "hidden print:block"}>
                {cat.id === FEATURES_CATEGORY.id && chosen.length < FEATURE_COUNT && (
                  <InlineAlert
                    type="info"
                    title={chosen.length ? `${chosen.length} de ${FEATURE_COUNT} recursos escolhidos` : "Nenhum recurso escolhido"}
                    action={
                      <ToolButton size="xs" onClick={() => setTab("preparo")} className="no-print">
                        Escolher
                      </ToolButton>
                    }
                  >
                    Marque os quatro recursos da equipe na aba Preparação para avaliar cada um.
                  </InlineAlert>
                )}
                {cat.criteria.length > 0 && (
                  <RubricSheet
                    category={cat}
                    scores={state.scores}
                    comments={state.comments}
                    onSelect={(id, level) => patch({ scores: { ...state.scores, [id]: level } })}
                    onComment={(id, v) => patch({ comments: { ...state.comments, [id]: v } })}
                    levelLabels={LEVEL_LABELS}
                    levelFourText={LEVEL_FOUR_TEXT}
                    levelFourPlaceholder={LEVEL_FOUR_PLACEHOLDER}
                    indicatorLabels={cat.id === FEATURES_CATEGORY.id ? FEATURE_INDICATOR_LABELS : undefined}
                    gearNote={false}
                    renderCriterionNote={(criterionId) =>
                      featureNotes[criterionId] ? (
                        <p className="mt-1.5 max-w-3xl border-l-2 border-accent pl-2 text-xs text-base-content/60">
                          {featureNotes[criterionId]}
                        </p>
                      ) : null
                    }
                  />
                )}
              </section>
            ))}
          </div>

          <aside className="space-y-4 self-start lg:sticky lg:top-[calc(var(--stage-nav-h)+1rem)]">
            <ArtisticaScorePanel
              categories={categories}
              featureCount={chosen.length}
              scores={state.scores}
              comments={state.comments}
              checklist={state.checklist}
              onReset={handleReset}
              onPrint={() => window.print()}
            />
            <InterviewTimer key={team?.etapa} minutes={INTERVIEW_MINUTES[team?.etapa ?? "estadual"]} />
          </aside>
        </div>
      </ToolScope>
      {dialog}
    </main>
  );
}
