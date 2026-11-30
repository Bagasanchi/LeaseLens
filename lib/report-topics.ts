export const reportTopics = {
  payment: ["Төлбөр, цалин", "Payments and wages"],
  deposit: ["Барьцаа", "Deposit"],
  termination: ["Гэрээ цуцлах", "Termination"],
  obligations: ["Үүрэг", "Obligations"],
  working_conditions: ["Ажлын нөхцөл", "Working conditions"],
  liability: ["Хариуцлага", "Liability"],
  other: ["Бусад", "Other"]
} as const;

export type ReviewFinding = {
  topic: keyof typeof reportTopics;
  risk: "high" | "mid" | "low";
  quote: string;
  explanation: string;
  suggestion: string;
};
export type ReviewOutput = { summary: string; findings: ReviewFinding[] };
