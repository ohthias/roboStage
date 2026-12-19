import { Fragment } from "react";
import { cn } from "@/components/stage";
import { parseStory, type Inline } from "../lib/story-markup";

function InlineText({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((p, i) => {
        if (p.bold) return <strong key={i}>{p.text}</strong>;
        if (p.italic) return <em key={i}>{p.text}</em>;
        return <Fragment key={i}>{p.text}</Fragment>;
      })}
    </>
  );
}

function Lines({ lines }: { lines: Inline[][] }) {
  return (
    <>
      {lines.map((l, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          <InlineText parts={l} />
        </Fragment>
      ))}
    </>
  );
}

/**
 * Texto de um relato. Tudo vira elementos React a partir da marcação mínima
 * (`story-markup.ts`): nada de `dangerouslySetInnerHTML`.
 * A primeira letra ganha capitular, como numa revista.
 */
export function StoryBody({ body, className, dropCap = true }: { body: string; className?: string; dropCap?: boolean }) {
  const blocks = parseStory(body);
  const firstParagraph = dropCap ? blocks.findIndex((b) => b.kind === "p") : -1;
  return (
    <div className={cn("max-w-[66ch] space-y-6 text-lg leading-[1.8] text-base-content/85", className)}>
      {blocks.map((b, i) => {
        if (b.kind === "h") {
          return (
            <h2 key={i} className="pt-4 text-2xl font-black tracking-tight text-base-content">
              <InlineText parts={b.content} />
            </h2>
          );
        }
        if (b.kind === "quote") {
          return (
            <blockquote key={i} className="border-l-4 border-primary py-1 pl-5 text-xl font-semibold leading-relaxed text-base-content">
              <Lines lines={b.lines} />
            </blockquote>
          );
        }
        const cap = i === firstParagraph;
        return (
          <p
            key={i}
            className={cn(
              cap &&
                "first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:font-black first-letter:text-[4.2rem] first-letter:leading-[0.8] first-letter:text-primary",
            )}
          >
            <Lines lines={b.lines} />
          </p>
        );
      })}
    </div>
  );
}
