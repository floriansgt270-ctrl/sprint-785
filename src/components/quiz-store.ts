import { createPersisted } from "@/lib/persisted";
import { initialQuiz, parseQuiz } from "@/lib/quiz-state";

export const quizStore = createPersisted("quiz-v1", initialQuiz, (raw) => parseQuiz(raw, Date.now()));
