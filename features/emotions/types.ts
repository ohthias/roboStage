import type { StoryInput, StoryStatus } from "./lib/story-rules";

/** O que o site mostra de um relato publicado. Nada que identifique a conta. */
export type PublicStoryCard = {
  slug: string;
  title: string;
  excerpt: string;
  author: string;
  role: string;
  theme: string;
  team: string | null;
  modality: string | null;
  season: string | null;
  publishedAt: string;
  readingMinutes: number;
  coverUrl: string | null;
  coverAlt: string | null;
};

export type PublicStory = PublicStoryCard & { body: string };

export type StoryRequestDTO = {
  id: string;
  kind: "correction" | "removal";
  message: string | null;
  status: "open" | "done" | "declined";
  response: string | null;
  createdAt: string;
  resolvedAt: string | null;
};

/** O relato visto pela pessoa que escreveu. */
export type AuthorStoryDTO = {
  id: string;
  status: StoryStatus;
  slug: string | null;
  title: string;
  theme: string;
  wordCount: number;
  rejectionReason: string | null;
  editedByModeration: boolean;
  removalRequested: boolean;
  /** Relato de menor enviado, ainda sem a resposta do responsável. */
  waitingGuardian: boolean;
  submittedAt: string | null;
  publishedAt: string | null;
  updatedAt: string;
  requests: StoryRequestDTO[];
};

/** Dados para reabrir o formulário. */
export type StoryEditDTO = {
  id: string;
  status: StoryStatus;
  input: StoryInput;
  coverUrl: string | null;
  rejectionReason: string | null;
  updatedAt: string;
};

export type ModerationListItem = {
  id: string;
  status: StoryStatus;
  title: string;
  theme: string;
  author: string;
  isMinor: boolean;
  hasCover: boolean;
  removalRequested: boolean;
  openRequests: number;
  submittedAt: string | null;
  updatedAt: string;
};

export type ModerationStoryDTO = {
  id: string;
  status: StoryStatus;
  slug: string | null;
  input: StoryInput;
  /** Nome da conta (não o e-mail). Só a moderação vê. */
  accountName: string;
  isOwn: boolean;
  coverUrl: string | null;
  consentAt: string | null;
  guardianConsentAt: string | null;
  rejectionReason: string | null;
  moderatorNote: string | null;
  editedByModeration: boolean;
  removalRequestedAt: string | null;
  submittedAt: string | null;
  publishedAt: string | null;
  updatedAt: string;
  events: { id: string; action: string; fromStatus: string | null; toStatus: string | null; note: string | null; actor: string | null; createdAt: string }[];
  requests: StoryRequestDTO[];
};

export type ReflectionDTO = {
  id: string;
  promptKey: string | null;
  feelings: string[];
  body: string;
  createdAt: string;
  updatedAt: string;
};
