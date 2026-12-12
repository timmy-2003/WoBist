import type { Answer, Question, QuestionType } from '../../../shared/questions.ts';
import { getQuestionContext, LobbyError } from '../lobby/lobbies.ts';
import { answerPoiRadius } from './poi-radius.ts';
import { answerRadar } from './radar.ts';
import { answerThermometer } from './thermometer.ts';
import type { QuestionHandler, QuestionHandlers } from './types.ts';

// Neuer Fragentyp: Handler in eigener Datei, hier eine Zeile ergänzen (siehe shared/questions.ts)
const handlers: QuestionHandlers = {
  radar: answerRadar,
  thermometer: answerThermometer,
  poiRadius: answerPoiRadius,
};

const isQuestionType = (type: unknown): type is QuestionType => typeof type === 'string' && Object.hasOwn(handlers, type);

/** Beantwortet eine Frage automatisch anhand aller Verstecke, die noch im Spiel sind (ohne das eigene) */
export function answerQuestion(
  lobbyId: string,
  askerId: string,
  rawQuestion: unknown,
): { answer: Answer; hidingSpotCount: number } {
  const { type } = (rawQuestion ?? {}) as { type?: unknown };
  if (!isQuestionType(type)) throw new LobbyError('Diese Frage gibt es nicht.');

  const context = getQuestionContext(lobbyId, askerId);
  // Felder prüft der Handler selbst, daher nur Partial
  const question = rawQuestion as Partial<Question>;
  const handler = handlers[type] as QuestionHandler<QuestionType>;
  return { answer: handler(question, context), hidingSpotCount: context.otherHidingSpots.length };
}
