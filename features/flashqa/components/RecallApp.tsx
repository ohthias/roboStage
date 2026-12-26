"use client";

import SetupScreen from "@/features/flashqa/components/SetupScreen";
import FlashcardScreen from "@/features/flashqa/components/FlashcardScreen";
import ResultScreen from "@/features/flashqa/components/ResultScreen";
import { useFlashQA } from "../hooks/useFlashQA";
import { RECALL_MODES, RecallCompetition } from "../lib/modes";
import type { Category } from "../types";
import { ToolButton } from "@robostage/stageui/tool/Tool";

export default function RecallApp({
  competicao,
  initialCategory,
}: {
  competicao: RecallCompetition;
  initialCategory?: Category;
}) {
  const mode = RECALL_MODES[competicao];
  const { gameState, settings, startGame, finishGame, restartGame, goHome } =
    useFlashQA(mode);

  return (
    <main id="conteudo" className="mx-auto min-h-screen w-full max-w-6xl space-y-6 px-3 py-5 sm:space-y-8 sm:px-5 sm:py-8 lg:px-6 lg:py-12">
      {gameState.status === "setup" && (
        <SetupScreen
          mode={mode}
          onStart={startGame}
          initialCategory={initialCategory}
        />
      )}

      {gameState.status === "playing" &&
        gameState.selectedQuestions.length > 0 && (
          <FlashcardScreen
            questions={gameState.selectedQuestions}
            settings={settings}
            onFinish={finishGame}
            onExit={goHome}
          />
        )}

      {gameState.status === "playing" &&
        gameState.selectedQuestions.length === 0 && (
          <div className="mx-auto max-w-md rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-10 text-center">
            <p className="font-bold text-error">Nenhuma pergunta encontrada.</p>
            <ToolButton onClick={goHome} variant="ghost" className="mt-4">
              Voltar
            </ToolButton>
          </div>
        )}

      {gameState.status === "finished" && (
        <ResultScreen
          totalQuestions={gameState.selectedQuestions.length}
          flaggedCount={gameState.answers.filter((a) => a.flagged).length}
          onRestart={restartGame}
          onHome={goHome}
        />
      )}
    </main>
  );
}
