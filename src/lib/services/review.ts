import "server-only";
import { nextPendingId, type PatDetail } from "@/lib/data/pat";
import { listTeachers } from "@/lib/data/teachers";
import { resubmission, reviewChecklist, type CheckItem, type Resubmission } from "@/lib/review-rules";
import { similarTopicsOf, type SimilarTopic } from "@/lib/services/topic-matches";
import { findTeacher } from "@/lib/teacher-rules";

export type ReviewInsights = {
  checklist: CheckItem[];
  resubmission: Resubmission | null;
  /** Temas con el mismo propósito o parecidos (aunque estén redactados distinto). */
  similar: SimilarTopic[];
  nextPendingId: number | null;
};

/** Lo que ayuda a secretaría a revisar un registro (lo usan la web y la app). */
export async function getReviewInsights(detail: PatDetail): Promise<ReviewInsights> {
  const r = detail.registration;
  const [teachers, others, next] = await Promise.all([listTeachers({ onlyActive: false }), similarTopicsOf(r.id), nextPendingId(r.id)]);
  const accepted = detail.members.filter((member) => member.status === "ACCEPTED");
  const scanned = (studentId: number) => detail.scans.some((scan) => scan.student_id === studentId);
  const tutor = r.requested_tutor ? findTeacher(teachers, r.requested_tutor) : null;

  return {
    checklist: reviewChecklist({
      approvalOption: r.approval_option,
      problem: r.problem,
      requestedTutor: r.requested_tutor,
      tutorHasTitle: Boolean(tutor?.title),
      members: accepted.map((member) => ({
        name: `${member.name} ${member.lastname}`,
        extra: member.extra_data,
        signed: Boolean(member.signature),
        scanned: scanned(member.student_id),
      })),
    }),
    resubmission: r.status === "PENDING" ? resubmission(detail.events) : null,
    similar: others,
    nextPendingId: next,
  };
}
