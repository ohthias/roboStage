"use server";

import { revalidatePath } from "next/cache";
import { describeError } from "@/lib/security/log";
import { db } from "@/db/client";
import { eetStoryEvents, eetStoryRequests } from "@/db/schema";
import { runAction, type ActionResult } from "@/lib/action-result";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { notifyUsers } from "@/features/stagebook/lib/notify-internal";
import { EET_BASE, eetHref } from "../lib/content";
import { decideGuardianRequest, type GuardianDecision } from "../lib/guardian.server";

const NOTICE = {
  guardian_approved: ["Seu responsável autorizou o relato", "Agora ele segue para a leitura da equipe RoboStage."],
  guardian_declined: ["Seu responsável não autorizou o relato", "Ele voltou para os seus rascunhos. Conversem sobre a história antes de enviar de novo."],
  guardian_revoked: ["Seu responsável retirou a autorização", "O relato saiu do site."],
} as const;

/**
 * Resposta do responsável. Não exige login: ele pode não ter conta. Quem
 * autoriza é o código de 256 bits do link, conferido em `decideGuardianRequest`.
 */
export async function answerGuardianRequest(token: string, decision: GuardianDecision): Promise<ActionResult> {
  return runAction(async () => {
    if (!["approve", "decline", "revoke"].includes(decision)) throw new ValidationError("Resposta inválida.");
    const { story, action } = await decideGuardianRequest(token, decision);
    await db.insert(eetStoryEvents).values({ storyId: story.id, actorId: null, action });
    if (action === "guardian_revoked") {
      await db.insert(eetStoryRequests).values({ storyId: story.id, requesterId: story.authorId, kind: "removal", message: "Autorização retirada pelo responsável." });
    }
    const [title, message] = NOTICE[action];
    await notifyUsers([story.authorId], { type: "eet_story", title, message, data: { href: eetHref.myStories } }).catch((error) =>
      console.error("[eet] aviso à pessoa autora falhou:", describeError(error)),
    );
    revalidatePath(EET_BASE);
    revalidatePath(eetHref.stories);
    revalidatePath(eetHref.myStories);
    revalidatePath(eetHref.moderation);
    if (story.slug) revalidatePath(eetHref.story(story.slug));
  });
}
