import { index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { DELETED_USER_ID } from "../../features/stagebook/lib/deleted-user";
import { teams } from "./teams";
import { users } from "./users";

/** Quem está em cada lugar da sala e quando deu sinal pela última vez (ms). */
export type RoomSeats = Partial<Record<"robot" | "program" | "arena", { user: string; at: number }>>;

/**
 * Sala da equipe (Criador de Robôs + Simulador do Resgate). Cada parte tem a
 * própria versão: quem salva uma não atropela as outras.
 */
export const robotRooms = pgTable(
  "robot_rooms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    robot: jsonb("robot"),
    program: jsonb("program"),
    arena: jsonb("arena"),
    robotRev: integer("robot_rev").notNull().default(0),
    programRev: integer("program_rev").notNull().default(0),
    arenaRev: integer("arena_rev").notNull().default(0),
    seats: jsonb("seats").$type<RoomSeats>().notNull().default({}),
    createdBy: text("created_by")
      .notNull()
      .default(DELETED_USER_ID)
      .references(() => users.id, { onDelete: "set default" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("robot_rooms_team_idx").on(t.teamId, t.updatedAt)],
);
export type RobotRoomRow = typeof robotRooms.$inferSelect;
