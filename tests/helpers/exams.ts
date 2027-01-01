import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { examAttempts, exams, userPreferences, users } from "@/db/schema";
import { beginExam, finishExam } from "@/features/ensino/actions/answer";
import { createExam, publishExam, saveExam, type ExamSettings } from "@/features/ensino/actions/exams";
import type { PersonaType } from "@/features/stagebook/lib/persona";
import { call } from "./actions";
import { actAs, requestContext } from "./context";
import { createUser } from "./db";

/** Aparece em toda explicação: se vazar para o aluno, os testes acham pelo texto. */
export const SECRET = "SEGREDO-DA-EXPLICACAO";

export const Q = (n: number, theme = "Robótica") => ({
  theme,
  difficulty: "facil" as const,
  statement: `Pergunta ${n}?`,
  options: [`certa ${n}`, `errada ${n}a`, `errada ${n}b`],
  correct: 0,
  explanation: `${SECRET} ${n}`,
});

export const SETTINGS: ExamSettings = {
  title: "Prova 1",
  description: "",
  durationMinutes: null,
  maxAttempts: 1,
  shuffleQuestions: true,
  shuffleOptions: true,
  reveal: "encerramento",
  requireLogin: false,
  opensAt: null,
  closesAt: null,
  folderId: null,
};

/** Conta com um tipo; `examsEnabled` é a opção que libera provas para mentores. */
export async function persona(id: string, type: PersonaType | null, examsEnabled = false) {
  await createUser(id);
  await db.update(users).set({ personaType: type }).where(eq(users.id, id));
  await db
    .insert(userPreferences)
    .values({ userId: id, examsEnabled })
    .onConflictDoUpdate({ target: userPreferences.userId, set: { examsEnabled } });
}

/** Cria e abre uma prova no espaço de quem está logado. */
export async function openedExam(settings: Partial<ExamSettings> = {}, items = [Q(1), Q(2), Q(3, "Matemática")]) {
  const { id } = await call(createExam({ kind: "prova" }));
  await call(saveExam(id, { settings: { ...SETTINGS, ...settings }, items }));
  const { code } = await call(publishExam(id));
  return { id, code: code! };
}

/**
 * Um navegador, com os próprios cookies. Sem isto, trocar de pessoa no meio do
 * teste apagava a tentativa do aluno, e cada teste copiava cookies à mão.
 */
export class Device {
  private jar = new Map<string, string>();
  constructor(private readonly userId: string | null = null) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    actAs(this.userId);
    this.jar.forEach((v, k) => requestContext.cookies.set(k, v));
    try {
      return await fn();
    } finally {
      this.jar = new Map(requestContext.cookies);
    }
  }
}

/** Marca `right` certas e erra o resto, como a tela: pela posição em que o texto aparece. */
export const fill = (items: { id: string; options: string[] }[], right: number) =>
  Object.fromEntries(items.map((q, i) => [q.id, q.options.findIndex((o) => o.startsWith(i < right ? "certa" : "errada"))]));

/** Alguém sem conta entra pelo código, responde e entrega. */
export async function guest(code: string, name: string, right: number) {
  const device = new Device();
  const state = await device.run(async () => {
    const s = await call(beginExam({ code }, name));
    return call(finishExam({ id: s.exam.id }, s.running!.id, fill(s.running!.items, right)));
  });
  return { device, state };
}

export const attemptsOf = (examId: string) => db.select().from(examAttempts).where(eq(examAttempts.examId, examId));
export const examRow = async (id: string) => (await db.select().from(exams).where(eq(exams.id, id)))[0];
