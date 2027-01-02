import { boolean, foreignKey, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { users } from "./users";
import type { BenchPrefs } from "@/features/bench/lib/profile";

/**
 * Preferências do usuário (uma linha por usuário; sem linha = valores padrão).
 * Ficam no banco — e não em localStorage — para valerem em qualquer
 * dispositivo e para o SERVIDOR poder respeitá-las (ex.: bloquear convites).
 */
export const userPreferences = pgTable(
  "user_preferences",
  {
    userId: text("user_id").primaryKey(),
    /** Trava menus e painéis na posição escolhida (não podem ser movidos/recolhidos). */
    layoutLocked: boolean("layout_locked").notNull().default(false),
    /** Posição desejada do menu lateral no desktop: expandido (true) ou só ícones (false). */
    sidebarExpanded: boolean("sidebar_expanded").notNull().default(false),
    /** Falso = ninguém consegue adicionar este usuário a equipes. */
    allowTeamInvites: boolean("allow_team_invites").notNull().default(true),
    /** Painel do ShowLive habilitado para o usuário (coluna já existente no banco). */
    showliveEnabled: boolean("showlive_enabled").notNull().default(false),
    /**
     * Opt-in para e-mails de novidades (LGPD: começa desligado e só liga com
     * escolha explícita — no onboarding ou em Configurações). Lido pelo
     * robostage-admin para montar o público das campanhas de "Novidades".
     */
    emailProductUpdates: boolean("email_product_updates").notNull().default(false),
    /** "Criar provas e simulados" (técnico/mentor). Ver features/account/lib/capabilities.ts. */
    examsEnabled: boolean("exams_enabled").notNull().default(false),
    /**
     * Bancada (/dashboard): modo de cada espaço, ferramentas à mão e blocos de
     * cada modo. Null = padrão. Sempre lido por `normalizePrefs`
     * (features/bench/lib/profile.ts), que ignora o formato antigo.
     */
    bancadaLayout: jsonb("bancada_layout").$type<BenchPrefs>(),
    /** Tipos de notificação silenciados (`{ muted: string[] }`). Null = todos ligados. */
    notificationPrefs: jsonb("notification_prefs").$type<{ muted: string[] }>(),
    /**
     * Última versão do tour do painel que o usuário viu (concluiu ou fechou).
     * Null = nunca viu. Comparado com DASHBOARD_TOUR_VERSION em
     * features/stagebook/shell/tour/tour-model.ts: versão diferente mostra o tour de novo.
     */
    dashboardTourVersion: text("dashboard_tour_version"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    userFk: foreignKey({
      columns: [table.userId],
      foreignColumns: [users.id],
      name: "user_preferences_user_id_fkey",
    }).onDelete("cascade"),
  })
);

export type UserPreferencesRow = typeof userPreferences.$inferSelect;