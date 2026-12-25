export type PlayerQuestion = {
  id: string;
  part: number;
  text: string;
  options: string[];
  spoken: boolean;
  /** Beginner sessions are read more slowly. */
  slow: boolean;
  image: string | null;
  audioUrl: string | null;
  review: boolean;
  stimulus: { id: string; kind: "text" | "audio"; text: string; audioUrl: string | null } | null;
};
export type AnswerResult = { choice: number; correct: boolean; answer: number; explanation: string };
export type Correction = PlayerQuestion & { choice: number | null; answer: number; explanation: string };
