export type FeedbackKind = "bug" | "idee" | "jaime" | "autre";
export const FEEDBACK_KINDS: { id: FeedbackKind; label: string }[] = [
  { id: "bug", label: "Un bug" },
  { id: "idee", label: "Une idée" },
  { id: "jaime", label: "J'adore" },
  { id: "autre", label: "Autre chose" },
];
