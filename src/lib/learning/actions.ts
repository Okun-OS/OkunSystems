"use server";

import { db } from "@/lib/db";
import {
  getPresignedUploadUrl,
  getPresignedReadUrl,
  buildLessonKey,
  buildThumbnailKey,
} from "@/lib/storage";
import { logActivity } from "@/lib/activity/log";
import { sendLearningAssignmentEmail } from "@/lib/email";
import { SIGNAL_TAG_MAP } from "./constants";
import { isAbovePackage } from "@/lib/packages";
import { OHNE_ACADEMY } from "@/lib/akademie/abgrenzung";

// ─── Categories ──────────────────────────────────────────────────────────────

export async function createLearningCategory(params: {
  title: string;
  description?: string;
  order?: number;
}) {
  return db.learningCategory.create({
    data: {
      title: params.title,
      description: params.description ?? null,
      order: params.order ?? 0,
    },
  });
}

export async function updateLearningCategory(
  id: string,
  params: { title?: string; description?: string; order?: number; isActive?: boolean }
) {
  return db.learningCategory.update({ where: { id }, data: params });
}

// ─── Chapters ─────────────────────────────────────────────────────────────────

export async function createLearningChapter(params: {
  categoryId: string;
  title: string;
  description?: string;
  contentType?: string;
  estimatedMinutes?: number;
  order?: number;
}) {
  return db.learningChapter.create({
    data: {
      categoryId: params.categoryId,
      title: params.title,
      description: params.description ?? null,
      contentType: params.contentType ?? "mixed",
      estimatedMinutes: params.estimatedMinutes ?? null,
      order: params.order ?? 0,
      status: "DRAFT",
    },
  });
}

export async function updateLearningChapter(
  id: string,
  params: {
    title?: string;
    description?: string;
    contentType?: string;
    estimatedMinutes?: number;
    order?: number;
    status?: string;
    isActive?: boolean;
    availability?: string;
    /** Ab welchem Paket es das Kapitel gibt; null = für alle. */
    minPackage?: string | null;
  }
) {
  return db.learningChapter.update({ where: { id }, data: params });
}

export async function publishChapter(id: string) {
  await db.learningChapter.update({
    where: { id },
    data: { status: "PUBLISHED" },
  });
  // Cascade: publish all lessons that have content (r2Key or externalUrl)
  await db.learningLesson.updateMany({
    where: {
      chapterId: id,
      isActive: true,
      OR: [{ r2Key: { not: null } }, { externalUrl: { not: null } }],
    },
    data: { status: "PUBLISHED" },
  });
}

export async function archiveChapter(id: string) {
  await db.learningChapter.update({
    where: { id },
    data: { status: "ARCHIVED" },
  });
  await db.learningLesson.updateMany({
    where: { chapterId: id },
    data: { status: "ARCHIVED" },
  });
}

// Directly release a chapter to a company as active (for strategy sessions)
export async function releaseChapterToCompany(params: {
  companyId: string;
  chapterId: string;
  assignedById: string;
  /**
   * Keine Benachrichtigung verschicken.
   *
   * Für Sammelfreigaben: Sechs Kapitel auf einmal wären sechs E-Mails
   * hintereinander. Bei der Aktivierung übernimmt das die Willkommensmail,
   * bei der Sammelfreigabe im Adminbereich sagt es der Kollege selbst.
   */
  silent?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const [existing, chapter] = await Promise.all([
    db.customerLearningAssignment.findUnique({
      where: { companyId_chapterId: { companyId: params.companyId, chapterId: params.chapterId } },
    }),
    db.learningChapter.findUnique({
      where: { id: params.chapterId },
      select: { title: true, status: true },
    }),
  ]);

  if (existing?.status === "active") {
    return { ok: false, error: "Kapitel bereits freigegeben." };
  }

  // Publish the chapter and its content-bearing lessons regardless of whether
  // this is a first-time release or a re-activation of a suggested assignment.
  if (chapter && chapter.status !== "PUBLISHED") {
    await db.learningChapter.update({
      where: { id: params.chapterId },
      data: { status: "PUBLISHED" },
    });
    await db.learningLesson.updateMany({
      where: {
        chapterId: params.chapterId,
        isActive: true,
        OR: [{ r2Key: { not: null } }, { externalUrl: { not: null } }],
      },
      data: { status: "PUBLISHED" },
    });
  }

  if (existing) {
    // Re-activate a suggested/rejected assignment — publish cascade already ran above
    await db.customerLearningAssignment.update({
      where: { id: existing.id },
      data: { status: "active", activatedAt: new Date() },
    });
    return { ok: true };
  }

  const assignment = await db.customerLearningAssignment.create({
    data: {
      companyId: params.companyId,
      chapterId: params.chapterId,
      assignedById: params.assignedById,
      status: "active",
      activatedAt: new Date(),
    },
    include: {
      company: { include: { users: { where: { role: "CLIENT" }, take: 1 } } },
    },
  });

  if (chapter?.title && !params.silent) {
    const primaryUser = assignment.company.users[0];
    if (primaryUser) {
      await sendLearningAssignmentEmail({
        toEmail: primaryUser.email,
        toName: primaryUser.name ?? primaryUser.email,
        companyName: assignment.company.name,
        chapterTitle: chapter.title,
      }).catch(() => {});
    }
  }

  return { ok: true };
}

export async function publishLesson(id: string) {
  return db.learningLesson.update({
    where: { id },
    data: { status: "PUBLISHED" },
  });
}

export async function unpublishLesson(id: string) {
  return db.learningLesson.update({
    where: { id },
    data: { status: "DRAFT" },
  });
}

export async function getThumbnailUploadUrl(chapterId: string): Promise<string> {
  const key = buildThumbnailKey(chapterId);
  const url = await getPresignedUploadUrl(key, "image/jpeg", 300);
  await db.learningChapter.update({ where: { id: chapterId }, data: { thumbnailR2Key: key } });
  return url;
}

// ─── Lessons ──────────────────────────────────────────────────────────────────

export async function createLearningLesson(params: {
  chapterId: string;
  title: string;
  description?: string;
  contentType?: string;
  externalUrl?: string;
  estimatedMinutes?: number;
  order?: number;
}) {
  return db.learningLesson.create({
    data: {
      chapterId: params.chapterId,
      title: params.title,
      description: params.description ?? null,
      contentType: params.contentType ?? "video",
      externalUrl: params.externalUrl ?? null,
      estimatedMinutes: params.estimatedMinutes ?? null,
      order: params.order ?? 0,
      status: "DRAFT",
    },
  });
}

export async function updateLearningLesson(
  id: string,
  params: {
    title?: string;
    description?: string;
    contentType?: string;
    externalUrl?: string;
    estimatedMinutes?: number;
    order?: number;
    status?: string;
  }
) {
  return db.learningLesson.update({ where: { id }, data: params });
}

export async function getLessonUploadUrl(
  lessonId: string,
  fileName: string,
  mimeType: string
): Promise<{ uploadUrl: string; r2Key: string }> {
  const r2Key = buildLessonKey(lessonId, fileName);
  const uploadUrl = await getPresignedUploadUrl(r2Key, mimeType, 300);
  await db.learningLesson.update({ where: { id: lessonId }, data: { r2Key } });
  return { uploadUrl, r2Key };
}

export async function getLessonReadUrl(lessonId: string): Promise<string> {
  const lesson = await db.learningLesson.findUniqueOrThrow({
    where: { id: lessonId },
    select: { r2Key: true, externalUrl: true },
  });
  if (lesson.r2Key) return getPresignedReadUrl(lesson.r2Key, 14400);
  if (lesson.externalUrl) return lesson.externalUrl;
  throw new Error("Lektion hat noch keinen Inhalt.");
}

// ─── Tags ─────────────────────────────────────────────────────────────────────

export async function setChapterTags(chapterId: string, tagNames: string[]) {
  const tags = await Promise.all(
    tagNames.map((name) =>
      db.learningTag.upsert({ where: { name }, create: { name }, update: {} })
    )
  );

  await db.learningChapterTag.deleteMany({ where: { chapterId } });
  if (tags.length > 0) {
    await db.learningChapterTag.createMany({
      data: tags.map((t) => ({ chapterId, tagId: t.id })),
    });
  }
}

// ─── Assignments ──────────────────────────────────────────────────────────────

export async function suggestAssignment(params: {
  companyId: string;
  chapterId: string;
  assignedById: string;
  sessionId?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const existing = await db.customerLearningAssignment.findUnique({
    where: { companyId_chapterId: { companyId: params.companyId, chapterId: params.chapterId } },
  });
  if (existing) return { ok: false, error: "Dieses Kapitel ist bereits zugewiesen." };

  const chapter = await db.learningChapter.findUnique({
    where: { id: params.chapterId },
    select: { availability: true, title: true },
  });

  const isImmediate = chapter?.availability === "immediate";

  const assignment = await db.customerLearningAssignment.create({
    data: {
      companyId: params.companyId,
      chapterId: params.chapterId,
      assignedById: params.assignedById,
      sessionId: params.sessionId ?? null,
      status: isImmediate ? "active" : "suggested",
      activatedAt: isImmediate ? new Date() : null,
    },
    include: {
      company: { include: { users: { where: { role: "CLIENT" }, take: 1 } } },
    },
  });

  await logActivity({
    companyId: params.companyId,
    userId: params.assignedById,
    action: isImmediate ? "assignment.activated" : "assignment.suggested",
    entityType: "LearningChapter",
    entityId: params.chapterId,
  });

  if (isImmediate && chapter?.title) {
    const primaryUser = assignment.company.users[0];
    if (primaryUser) {
      await sendLearningAssignmentEmail({
        toEmail: primaryUser.email,
        toName: primaryUser.name ?? primaryUser.email,
        companyName: assignment.company.name,
        chapterTitle: chapter.title,
      }).catch(() => {});
    }
  }

  return { ok: true };
}

export async function activateAssignment(params: {
  assignmentId: string;
  adminUserId: string;
}) {
  const assignment = await db.customerLearningAssignment.update({
    where: { id: params.assignmentId },
    data: { status: "active", activatedAt: new Date() },
    include: {
      company: { include: { users: { where: { role: "CLIENT" }, take: 1 } } },
      chapter: { select: { title: true } },
    },
  });

  await logActivity({
    companyId: assignment.companyId,
    userId: params.adminUserId,
    action: "assignment.activated",
    entityType: "CustomerLearningAssignment",
    entityId: params.assignmentId,
    metadata: { chapterTitle: assignment.chapter.title },
  });

  const primaryUser = assignment.company.users[0];
  if (primaryUser) {
    await sendLearningAssignmentEmail({
      toEmail: primaryUser.email,
      toName: primaryUser.name ?? primaryUser.email,
      companyName: assignment.company.name,
      chapterTitle: assignment.chapter.title,
    }).catch(() => {});
  }

  return assignment;
}

export async function rejectAssignment(params: {
  assignmentId: string;
  adminUserId: string;
  note?: string;
}) {
  const assignment = await db.customerLearningAssignment.update({
    where: { id: params.assignmentId },
    data: {
      status: "rejected",
      rejectedAt: new Date(),
      rejectionNote: params.note ?? null,
    },
  });

  await logActivity({
    companyId: assignment.companyId,
    userId: params.adminUserId,
    action: "assignment.rejected",
    entityType: "CustomerLearningAssignment",
    entityId: params.assignmentId,
  });

  return assignment;
}

// ─── Progress ─────────────────────────────────────────────────────────────────

export async function updateLessonProgress(params: {
  userId: string;
  lessonId: string;
  progressPct: number;
}) {
  const { userId, lessonId, progressPct } = params;
  const clampedPct = Math.min(100, Math.max(0, progressPct));
  const status =
    clampedPct === 0
      ? "not_started"
      : clampedPct >= 100
      ? "completed"
      : "in_progress";

  const existing = await db.lessonProgress.findUnique({
    where: { userId_lessonId: { userId, lessonId } },
  });

  if (!existing) {
    return db.lessonProgress.create({
      data: {
        userId,
        lessonId,
        status,
        progressPct: clampedPct,
        startedAt: clampedPct > 0 ? new Date() : null,
        completedAt: clampedPct >= 100 ? new Date() : null,
      },
    });
  }

  return db.lessonProgress.update({
    where: { userId_lessonId: { userId, lessonId } },
    data: {
      status,
      progressPct: clampedPct,
      startedAt: existing.startedAt ?? (clampedPct > 0 ? new Date() : null),
      completedAt: clampedPct >= 100 ? (existing.completedAt ?? new Date()) : null,
    },
  });
}

// ─── Blueprint → Learning suggestions ────────────────────────────────────────

export async function getSuggestedChaptersForSession(
  sessionId: string,
  companyId: string
): Promise<string[]> {
  const signals = await db.scoringEvidence.findMany({
    where: { sessionId },
    select: { category: true },
    distinct: ["category"],
  });

  const tagNames = signals.flatMap((s) => SIGNAL_TAG_MAP[s.category] ?? []);
  if (tagNames.length === 0) return [];

  const tags = await db.learningTag.findMany({
    where: { name: { in: tagNames } },
    select: { id: true },
  });

  const chapterTags = await db.learningChapterTag.findMany({
    // Auch ein Schlagwort macht aus einem verkauften Kurs keinen Vorschlag
    // für das Portal.
    where: { tagId: { in: tags.map((t) => t.id) }, chapter: { category: OHNE_ACADEMY } },
    select: { chapterId: true },
    distinct: ["chapterId"],
  });

  const alreadyAssigned = await db.customerLearningAssignment.findMany({
    where: { companyId },
    select: { chapterId: true },
  });
  const assignedIds = new Set(alreadyAssigned.map((a) => a.chapterId));

  return chapterTags
    .map((ct) => ct.chapterId)
    .filter((id) => !assignedIds.has(id));
}

/**
 * Schaltet alle Kapitel frei, die zum gebuchten Paket gehören.
 *
 * Bisher wurde jedes Kapitel für jeden Kunden einzeln von Hand zugewiesen.
 * Das Paket stand daneben, wurde aber nie gelesen — es gab zwar eine
 * Tabelle dafür (`PackageDefaultLearningAssignment`), die benutzt aber keine
 * Zeile Code. Maßgeblich ist jetzt `minPackage` am Kapitel.
 *
 * Schon vorhandene Zuweisungen bleiben unangetastet, auch abgelehnte: Wer ein
 * Kapitel bewusst abgelehnt hat, soll es nicht durch einen Sammelaufruf
 * zurückbekommen.
 */
export async function releasePackageChapters(params: {
  companyId: string;
  assignedById: string;
}): Promise<{ ok: true; released: number } | { ok: false; error: string }> {
  // Ohne Benachrichtigung je Kapitel — siehe `silent` weiter oben.
  const company = await db.company.findUnique({
    where: { id: params.companyId },
    select: { plan: true },
  });
  if (!company?.plan) {
    return { ok: false, error: "Für dieses Unternehmen ist kein Paket hinterlegt." };
  }

  const [chapters, existing] = await Promise.all([
    db.learningChapter.findMany({
      // Kapitel, die zu einem Academy-Produkt gehören, sind verkaufte Ware:
      // Den Zugang gibt die Berechtigung nach dem Kauf, nicht das Paket des
      // Betriebskunden. Ohne diese Ausnahme bekäme jeder Portalkunde den
      // Kurs geschenkt, sobald ein Kapitel veröffentlicht ist.
      where: { status: "PUBLISHED", isActive: true, category: OHNE_ACADEMY },
      select: { id: true, minPackage: true },
      orderBy: { order: "asc" },
    }),
    db.customerLearningAssignment.findMany({
      where: { companyId: params.companyId },
      select: { chapterId: true },
    }),
  ]);

  const schonVergeben = new Set(existing.map((a) => a.chapterId));
  const faellig = chapters.filter(
    (c) => !schonVergeben.has(c.id) && !isAbovePackage(c.minPackage, company.plan)
  );

  let released = 0;
  for (const chapter of faellig) {
    const res = await releaseChapterToCompany({
      companyId: params.companyId,
      chapterId: chapter.id,
      assignedById: params.assignedById,
      silent: true,
    });
    if (res.ok) released++;
  }

  return { ok: true, released };
}
