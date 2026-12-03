"use client";

import { ToolDialog } from "@/components/stage";
import { cn } from "@/components/stage/lib";
import { LEARN_TOPICS, topicById, type LearnTopicId } from "../lib/learn";

export function LearnDialog({ topic, onTopic, onClose }: { topic: LearnTopicId | null; onTopic: (t: LearnTopicId) => void; onClose: () => void }) {
  const t = topic ? topicById(topic) : null;
  return (
    <ToolDialog open={!!topic} onClose={onClose} size="lg" title="Aprender: engrenagens" description="Explicações curtas para estudantes e iniciantes.">
      <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
        <nav aria-label="Tópicos">
          <ul className="space-y-0.5">
            {LEARN_TOPICS.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  onClick={() => onTopic(x.id)}
                  aria-current={x.id === topic ? "true" : undefined}
                  className={cn("w-full rounded-md px-2 py-1.5 text-left text-[12px] transition-colors focus-visible:outline-2 focus-visible:outline-primary", x.id === topic ? "bg-primary/10 font-semibold text-primary" : "hover:bg-base-content/5")}
                >
                  {x.title}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        {t && (
          <article className="space-y-2" aria-live="polite">
            <h3 className="text-[15px] font-bold">{t.title}</h3>
            {t.body.map((p, i) => (
              <p key={i} className="text-[13px] leading-relaxed text-base-content/80">
                {p}
              </p>
            ))}
          </article>
        )}
      </div>
    </ToolDialog>
  );
}
