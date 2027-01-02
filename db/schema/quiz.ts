import { foreignKey, index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./users";

/**
 * Tentativas dos Testes de conhecimento da OBR Teórica de quem tem login (sem
 * login, o histórico fica no navegador). Guarda o resultado e quais questões
 * errou, para saber o que revisar; não guarda a alternativa marcada.
 */
export const quizAttempts = pgTable(
  "quiz_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    level: integer("level").notNull(),
    mode: text("mode").$type<"treino" | "simulado">().notNull(),
    /** Simulado pronto (`n3-s1`), quando não foi sorteado. */
    mockId: text("mock_id"),
    correct: integer("correct").notNull(),
    total: integer("total").notNull(),
    byTheme: jsonb("by_theme").$type<{ tema: string; acertos: number; total: number }[]>().notNull(),
    /** Ids das questões erradas ou em branco. */
    wrong: jsonb("wrong").$type<string[]>().notNull(),
    seconds: integer("seconds"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("quiz_attempts_user_idx").on(table.userId, table.createdAt),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "quiz_attempts_user_id_fkey" }).onDelete("cascade"),
  ],
);
