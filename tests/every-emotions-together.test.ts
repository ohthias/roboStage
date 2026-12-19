import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { eetReflections, eetStories, notifications } from "@/db/schema";
import {
  deleteStory,
  requestStoryChange,
  saveStoryDraft,
  submitStory,
  withdrawStory,
} from "@/features/emotions/actions/stories";
import {
  confirmStoryRemoval,
  editStoryAsModerator,
  moderateStory,
  resolveCorrectionRequest,
} from "@/features/emotions/actions/moderation";
import { deleteAllReflections, deleteReflection, saveReflection } from "@/features/emotions/actions/reflections";
import {
  getModerationStory,
  getMyStoryForEdit,
  getPublishedStory,
  listModerationQueue,
  listMyReflections,
  listMyStories,
  listPublishedStories,
} from "@/features/emotions/lib/queries";
import { excerpt, parseInline, parseStory, plainText } from "@/features/emotions/lib/story-markup";
import {
  EMPTY_STORY,
  normalizeStoryInput,
  publicAuthor,
  storySlug,
  validateSubmission,
  type StoryInput,
} from "@/features/emotions/lib/story-rules";
import { EMOTION_THEMES, STORY_THEMES, CONVERSATIONS, REFLECTION_PROMPTS } from "@/features/emotions/lib/content";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createUser } from "./helpers/db";

const ANA = "eet_ana"; // competidora, escreve relatos
const LEO = "eet_leo"; // outra pessoa da comunidade
const MOD = "eet_mod"; // moderação
const MOD2 = "eet_mod2"; // moderação

const BODY =
  "Na primeira competição, o robô parou no meio da mesa. Eu travei junto com ele. Lembro do silêncio da equipe e de como eu queria sumir dali. " +
  "Depois de alguns minutos, a mentora sentou do meu lado e perguntou o que a gente tinha aprendido. Demorou para eu conseguir responder. " +
  "Hoje eu conto essa história para quem está chegando, porque ela me ensinou mais do que qualquer vitória.";

const story = (over: Partial<StoryInput> = {}): StoryInput => ({
  ...EMPTY_STORY,
  title: "O dia em que o robô parou",
  body: BODY,
  displayName: "Ana R.",
  role: "competidor",
  theme: "frustracao-recomeco",
  team: "Equipe Faísca",
  modality: "FLL",
  season: "2025/26",
  consent: true,
  thirdPartyAck: true,
  ...over,
});

beforeAll(async () => {
  process.env.EET_MODERATOR_IDS = `${MOD}, ${MOD2}`;
  await applySchema();
  for (const id of [ANA, LEO, MOD, MOD2]) await createUser(id);
});

describe("conteúdo editorial", () => {
  it("tem os seis temas emocionais com perguntas e sugestões para a equipe", () => {
    expect(EMOTION_THEMES).toHaveLength(6);
    for (const t of EMOTION_THEMES) {
      expect(t.points).toHaveLength(4);
      expect(t.questions.length).toBeGreaterThanOrEqual(3);
      expect(t.teamTips.length).toBeGreaterThanOrEqual(3);
      for (const k of t.storyThemes) expect(STORY_THEMES.some((s) => s.key === k)).toBe(true);
    }
    expect(new Set(EMOTION_THEMES.map((t) => t.slug)).size).toBe(6);
  });

  it("conversas apontam para temas que existem e perguntas têm chaves únicas", () => {
    for (const c of CONVERSATIONS) expect(EMOTION_THEMES.some((t) => t.slug === c.emotion)).toBe(true);
    expect(new Set(REFLECTION_PROMPTS.map((p) => p.key)).size).toBe(REFLECTION_PROMPTS.length);
  });
});

describe("regras dos relatos", () => {
  it("limpa a entrada vinda do navegador", () => {
    const n = normalizeStoryInput({ title: "  Um   título \n", body: "a\r\n\r\n\r\n\r\nb", role: "hacker", theme: "x", anonymous: "true" });
    expect(n.title).toBe("Um título");
    expect(n.body).toBe("a\n\nb");
    expect(n.role).toBe("competidor");
    expect(n.theme).toBe("");
    expect(n.anonymous).toBe(false);
  });

  it("exige consentimento, tema, nome ou anonimato e autorização do responsável", () => {
    const e = validateSubmission({ ...EMPTY_STORY, isMinor: true, title: "Oi", body: "curto" }, { hasCover: true });
    expect(Object.keys(e).sort()).toEqual(
      ["body", "consent", "coverAlt", "displayName", "guardianConsent", "guardianName", "theme", "thirdPartyAck", "title"].sort(),
    );
    expect(validateSubmission(story(), { hasCover: false })).toEqual({});
    expect(validateSubmission(story({ anonymous: true, displayName: "" }), { hasCover: false })).toEqual({});
  });

  it("nome público nunca vem da conta", () => {
    expect(publicAuthor({ anonymous: true, displayName: "Ana" })).toBe("Anônimo");
    expect(publicAuthor({ anonymous: false, displayName: null })).toBe("Anônimo");
    expect(publicAuthor({ anonymous: false, displayName: "Ana" })).toBe("Ana");
  });

  it("slug sem acento e com sufixo do id", () => {
    expect(storySlug("Ação, reação & superação!", "1a2b3c4d-0000-0000-0000-000000000000")).toBe("acao-reacao-superacao-1a2b3c");
    expect(storySlug("!!!", "abcdef12-0000-0000-0000-000000000000")).toBe("relato-abcdef");
  });
});

describe("marcação dos relatos", () => {
  it("vira blocos sem HTML", () => {
    const blocks = parseStory("## Antes\nLinha 1\nLinha 2\n\n> uma citação\n\n<script>alert(1)</script> **forte** e *leve*");
    expect(blocks.map((b) => b.kind)).toEqual(["h", "p", "quote", "p"]);
    const last = blocks[3];
    expect(last.kind === "p" && last.lines[0]).toEqual([
      { text: "<script>alert(1)</script> " },
      { text: "forte", bold: true },
      { text: " e " },
      { text: "leve", italic: true },
    ]);
  });

  it("marcador sem par fica como texto, e o resumo sai sem marcação", () => {
    expect(parseInline("2 * 3 = 6")).toEqual([{ text: "2 * 3 = 6" }]);
    expect(plainText("## T\n> **a** *b*")).toBe("T a b");
    expect(excerpt("palavra ".repeat(100), 50).endsWith("…")).toBe(true);
  });
});

describe("fluxo da pessoa autora", () => {
  it("salva rascunho, valida o envio e manda para análise", async () => {
    actAs(ANA);
    const draft = await call(saveStoryDraft(null, { title: "Rascunho" }));
    expect(draft.status).toBe("draft");

    const invalid = await call(submitStory(draft.id, { title: "Rascunho", body: "curto" }));
    expect("fieldErrors" in invalid && invalid.fieldErrors.body).toBeTruthy();

    const sent = await call(submitStory(draft.id, story()));
    expect("status" in sent && sent.status).toBe("pending");
    const [row] = await db.select().from(eetStories).where(eq(eetStories.id, draft.id));
    expect(row.consentAt).not.toBeNull();
    expect(row.submittedAt).not.toBeNull();
  });

  it("outra pessoa não lê, não edita e não exclui o relato", async () => {
    actAs(ANA);
    const { id } = await call(saveStoryDraft(null, story({ title: "Só meu" })));
    actAs(LEO);
    expect(await getMyStoryForEdit(id)).toBeNull();
    await expect(call(saveStoryDraft(id, story({ title: "Invadido" })))).rejects.toThrow("Relato não encontrado");
    await expect(call(deleteStory(id))).rejects.toThrow("Relato não encontrado");
    expect((await listMyStories()).map((s) => s.id)).not.toContain(id);
  });

  it("menor de idade só envia com autorização do responsável", async () => {
    actAs(ANA);
    const r = await call(submitStory(null, story({ isMinor: true })));
    expect("fieldErrors" in r && r.fieldErrors.guardianConsent).toBeTruthy();
    const ok = await call(submitStory(null, story({ isMinor: true, guardianName: "Marta R.", guardianConsent: true })));
    expect("status" in ok && ok.status).toBe("pending");
  });

  it("retira da fila antes da leitura e exclui", async () => {
    actAs(ANA);
    const sent = await call(submitStory(null, story({ title: "Vou retirar" })));
    if (!("id" in sent)) throw new Error("envio falhou");
    await call(withdrawStory(sent.id));
    expect((await getMyStoryForEdit(sent.id))?.status).toBe("draft");
    await call(deleteStory(sent.id));
    expect(await getMyStoryForEdit(sent.id)).toBeNull();
  });
});

describe("moderação", () => {
  let storyId: string;

  beforeAll(async () => {
    actAs(ANA);
    const sent = await call(submitStory(null, story({ title: "Para moderar" })));
    if (!("id" in sent)) throw new Error("envio falhou");
    storyId = sent.id;
    await call(saveStoryDraft(null, { title: "Rascunho secreto", body: "ninguém lê" }));
  });

  it("só moderação acessa a fila e o relato", async () => {
    actAs(LEO);
    await expect(listModerationQueue()).rejects.toThrow("Acesso restrito");
    await expect(call(moderateStory(storyId, "start_review"))).rejects.toThrow("Acesso restrito");
  });

  it("rascunhos nunca aparecem para a moderação", async () => {
    actAs(MOD);
    const { items } = await listModerationQueue();
    expect(items.some((i) => i.title === "Rascunho secreto")).toBe(false);
    expect(items.some((i) => i.id === storyId)).toBe(true);
  });

  it("ninguém modera o próprio relato", async () => {
    actAs(MOD);
    const own = await call(submitStory(null, story({ title: "Relato da moderadora" })));
    if (!("id" in own)) throw new Error("envio falhou");
    await expect(call(moderateStory(own.id, "start_review"))).rejects.toThrow("próprio relato");
  });

  it("segue revisão → aprovação → publicação e avisa a pessoa autora", async () => {
    actAs(MOD);
    await expect(call(moderateStory(storyId, "publish"))).rejects.toThrow();
    await call(moderateStory(storyId, "start_review"));
    await call(moderateStory(storyId, "approve"));
    const pub = await call(moderateStory(storyId, "publish"));
    expect(pub.status).toBe("published");
    expect(pub.slug).toMatch(/^para-moderar-[a-f0-9]{6}$/);

    const detail = await getModerationStory(storyId);
    expect(detail?.events.map((e) => e.action)).toEqual(expect.arrayContaining(["submitted", "start_review", "approve", "publish"]));

    const sent = await db.select().from(notifications).where(eq(notifications.userId, ANA));
    expect(sent.some((n) => n.title === "Seu relato foi publicado" && (n.data as { href?: string }).href)).toBe(true);
  });

  it("o site mostra só o publicado, sem dados da conta", async () => {
    actAs(null);
    const { items } = await listPublishedStories();
    expect(items.map((s) => s.title)).toEqual(["Para moderar"]);
    const card = items[0] as Record<string, unknown>;
    expect(card.author).toBe("Ana R.");
    for (const key of ["authorId", "email", "guardianName", "moderatorNote", "id"]) expect(card).not.toHaveProperty(key);
    const full = await getPublishedStory(items[0].slug);
    expect(full?.story.body).toContain("robô parou");
  });

  it("rejeitar exige motivo, que a pessoa autora vê", async () => {
    actAs(ANA);
    const sent = await call(submitStory(null, story({ title: "Vai voltar" })));
    if (!("id" in sent)) throw new Error("envio falhou");
    actAs(MOD2);
    await expect(call(moderateStory(sent.id, "reject", { reason: "não" }))).rejects.toThrow("motivo");
    await call(moderateStory(sent.id, "reject", { reason: "O texto cita o nome completo de um colega. Pode trocar por um apelido?" }));
    actAs(ANA);
    const mine = (await listMyStories()).find((s) => s.id === sent.id);
    expect(mine?.status).toBe("rejected");
    expect(mine?.rejectionReason).toContain("apelido");
    // pode corrigir e enviar de novo
    const again = await call(submitStory(sent.id, story({ title: "Vai voltar", body: BODY.replace("mentora", "pessoa que mentora") })));
    expect("status" in again && again.status).toBe("pending");
  });

  it("edição da moderação marca o relato e nunca tira o anonimato", async () => {
    actAs(ANA);
    const sent = await call(submitStory(null, story({ title: "Anônima", anonymous: true, displayName: "" })));
    if (!("id" in sent)) throw new Error("envio falhou");
    actAs(MOD);
    await call(editStoryAsModerator(sent.id, story({ title: "Anônima (revisado)", anonymous: false, displayName: "Nome Real" })));
    const [row] = await db.select().from(eetStories).where(eq(eetStories.id, sent.id));
    expect(row.anonymous).toBe(true);
    expect(row.editedByModeration).toBe(true);
    expect(row.title).toBe("Anônima (revisado)");
  });

  it("pedido de remoção tira do site na hora e impede nova publicação", async () => {
    actAs(ANA);
    await call(requestStoryChange(storyId, "removal", ""));
    actAs(null);
    expect((await listPublishedStories()).items).toHaveLength(0);

    actAs(MOD);
    await call(moderateStory(storyId, "unpublish"));
    await expect(call(moderateStory(storyId, "publish"))).rejects.toThrow("remoção");
    await call(confirmStoryRemoval(storyId));
    expect(await db.select().from(eetStories).where(eq(eetStories.id, storyId))).toHaveLength(0);
  });

  it("pedido de correção é respondido e avisado", async () => {
    actAs(ANA);
    const sent = await call(submitStory(null, story({ title: "Com correção" })));
    if (!("id" in sent)) throw new Error("envio falhou");
    await expect(call(requestStoryChange(sent.id, "correction", "trocar"))).rejects.toThrow("ainda está com você");
    actAs(MOD);
    await call(moderateStory(sent.id, "start_review"));
    actAs(ANA);
    await call(requestStoryChange(sent.id, "correction", "Troquem o nome da equipe por 'minha equipe', por favor."));
    actAs(MOD);
    const { items: withRequests } = await listModerationQueue("requests");
    expect(withRequests.find((i) => i.id === sent.id)?.openRequests).toBe(1);
    const detail = await getModerationStory(sent.id);
    const req = detail!.requests[0];
    expect(req.status).toBe("open");
    await call(resolveCorrectionRequest(req.id, "done", "Nome da equipe retirado."));
    actAs(ANA);
    const mine = (await listMyStories()).find((s) => s.id === sent.id);
    expect(mine?.requests[0]).toMatchObject({ status: "done", response: "Nome da equipe retirado." });
  });
});

describe("Pausa para sentir: reflexões privadas", () => {
  it("cada pessoa só vê, edita e apaga as próprias", async () => {
    actAs(ANA);
    const mine = await call(saveReflection(null, { promptKey: "depois-da-partida", feelings: ["frustração", "inventada"], body: "Pesado." }));
    expect(mine.feelings).toEqual(["frustração"]);

    actAs(LEO);
    expect(await listMyReflections()).toHaveLength(0);
    await expect(call(saveReflection(mine.id, { body: "mudei" }))).rejects.toThrow("não encontrada");
    await call(deleteReflection(mine.id)); // não apaga a de outra pessoa
    const [still] = await db.select().from(eetReflections).where(eq(eetReflections.id, mine.id));
    expect(still.body).toBe("Pesado.");

    actAs(MOD);
    expect(await listMyReflections()).toHaveLength(0);
  });

  it("não salva vazio e apaga tudo de uma vez", async () => {
    actAs(ANA);
    await expect(call(saveReflection(null, { body: "  " }))).rejects.toThrow("Escreva algo");
    await call(saveReflection(null, { feelings: ["alívio"] }));
    const { deleted } = await call(deleteAllReflections());
    expect(deleted).toBe(2);
    expect(await listMyReflections()).toHaveLength(0);
  });
});
