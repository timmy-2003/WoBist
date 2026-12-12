import type { Answer, QuestionType } from '../../../shared/socket-events.ts';
import { poiRadiusUi } from './poi-radius.tsx';
import { radarUi } from './radar.tsx';
import { thermometerUi } from './thermometer.tsx';
import type { AnswerMapLayers, QuestionUi, QuestionUis } from './types.ts';

export type { AnswerMapLayers, PickRequest, QuestionFormProps } from './types.ts';

// Neuer Fragentyp: eigene Datei, hier eine Zeile ergänzen (siehe shared/questions.ts).
// Die Reihenfolge ist die Reihenfolge in der Auswahlliste.
export const questionUis: QuestionUis = {
  radar: radarUi,
  thermometer: thermometerUi,
  poiRadius: poiRadiusUi,
};

export const questionTypes = Object.keys(questionUis) as QuestionType[];

const uiFor = (answer: Answer) => questionUis[answer.type] as QuestionUi<QuestionType>;

export const describeAnswer = (answer: Answer, number: number): string => uiFor(answer).describe(answer, number);

export const answerToMap = (answer: Answer, number: number, faded: boolean): AnswerMapLayers =>
  uiFor(answer).toMap?.(answer, number, faded) ?? {};
