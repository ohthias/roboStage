import { cn } from "@robostage/stageui";

/** O nome do jogo, com uma porca sextavada no lugar do "o". */
export function TorqueMark({ className }: { className?: string }) {
  return (
    <span className={cn("stage-display inline-flex items-center leading-none", className)}>
      <span aria-hidden>T</span>
      <svg aria-hidden viewBox="0 0 24 24" className="mx-[0.04em] size-[0.86em] text-primary">
        <path fill="currentColor" fillRule="evenodd" d="M12 .8 21.7 6.4v11.2L12 23.2 2.3 17.6V6.4zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z" />
      </svg>
      <span aria-hidden>rque</span>
      <span className="sr-only">Torque</span>
    </span>
  );
}
