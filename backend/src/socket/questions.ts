import { answerQuestion } from '../questions/index.ts';
import { type HandlerContext, respond } from './context.ts';

/** Fragen: kein Broadcast, Frage und Antwort kennt nur die fragende Person */
export function registerQuestionHandlers({ socket, playerId, requireLobbyId }: HandlerContext): void {
  socket.on('question:ask', (question, ack) => respond(ack, () => answerQuestion(requireLobbyId(), playerId, question)));
}
