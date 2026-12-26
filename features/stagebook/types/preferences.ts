/** Preferências do usuário (ver db/schema/user-preferences.ts). Sem dependências de servidor. */
export type UserPreferences = {
  layoutLocked: boolean;
  sidebarExpanded: boolean;
  allowTeamInvites: boolean;
  /** ShowLive ativado: aparece no menu do painel. */
  showliveEnabled: boolean;
  /** E-mails de novidades (opt-in). Sempre desligado para menores de 18 anos. */
  emailProductUpdates: boolean;
  /** "Criar provas e simulados": só muda algo para o tipo de conta em que é opcional. */
  examsEnabled: boolean;
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  layoutLocked: false,
  sidebarExpanded: false,
  allowTeamInvites: true,
  showliveEnabled: false,
  emailProductUpdates: false,
  examsEnabled: false,
};

export const PREFERENCE_KEYS = Object.keys(DEFAULT_PREFERENCES) as (keyof UserPreferences)[];
