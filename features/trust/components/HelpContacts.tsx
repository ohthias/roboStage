import { Phone } from "lucide-react";
import { cn } from "@robostage/stageui/lib";

const CONTACTS = [
  { value: "190", href: "tel:190", text: "Polícia, se alguém está em perigo agora" },
  { value: "100", href: "tel:100", text: "Disque 100: violência contra crianças e adolescentes, 24 horas" },
  { value: "188", href: "tel:188", text: "CVV: apoio emocional, 24 horas" },
  { value: "canaldeajuda.org.br", href: "https://canaldeajuda.org.br", text: "SaferNet: orientação sobre violência on-line" },
];

/** Canais oficiais, para quando a ajuda não pode esperar a equipe do RoboStage. */
export function HelpContacts({ minor = false, className }: { minor?: boolean; className?: string }) {
  return (
    <aside aria-labelledby="help-contacts" className={cn("rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-200/60 p-5", className)}>
      <h2 id="help-contacts" className="font-black tracking-tight">
        {minor ? "Algo deixou você com medo ou desconfortável?" : "Precisa de ajuda agora?"}
      </h2>
      {minor && <p className="mt-1 text-sm leading-6">Conte para um adulto de confiança: pai, mãe, responsável, professor ou mentor. A culpa nunca é sua.</p>}
      <ul className="mt-3 space-y-2 text-sm">
        {CONTACTS.map((c) => (
          <li key={c.href} className="flex flex-wrap items-baseline gap-x-2">
            <Phone size={13} aria-hidden className="translate-y-0.5 text-primary" />
            <a href={c.href} className="font-black underline underline-offset-4" {...(c.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
              {c.value}
            </a>
            <span className="text-base-content/75">{c.text}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
