import type { AnswerOf, QuestionOf, QuestionType } from '../../../shared/questions.ts';
import type { QuestionContext } from '../lobby/lobbies.ts';

export type { QuestionContext };

/**
 * Beantwortet einen Fragentyp. `question` kommt ungeprüft vom Client: Felder selbst validieren
 * und bei ungültigen Werten `LobbyError` werfen (die Meldung sieht die fragende Person).
 */
export type QuestionHandler<T extends QuestionType> = (
  question: Partial<QuestionOf<T>>,
  context: QuestionContext,
) => AnswerOf<T>;

/** Für jeden Fragentyp genau ein Handler; fehlt einer, meldet tsc das in index.ts */
export type QuestionHandlers = { [T in QuestionType]: QuestionHandler<T> };
