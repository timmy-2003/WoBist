import type { QuestionFormProps, QuestionUi } from './types.ts';

function ThermometerForm({ onAsk, pickPoints }: QuestionFormProps) {
  const ask = async () => {
    const points = await pickPoints([
      { label: 'A', hint: 'Tippe auf die Karte für Punkt A.' },
      { label: 'B', hint: 'Tippe auf die Karte für Punkt B.' },
    ]);
    if (points) await onAsk({ type: 'thermometer', pointA: points[0], pointB: points[1] });
  };
  return (
    <>
    <p className="question-explanation">Wähle nacheinander zwei Punkte auf der Karte. Danach wird die Frage automatisch gesendet.</p>
    <button type="button" onClick={() => void ask()}>
      Punkte A und B wählen
    </button>
    </>
  );
}

export const thermometerUi: QuestionUi<'thermometer'> = {
  type: 'thermometer',
  label: 'Thermometer: Welcher Punkt hat das nächste Versteck?',
  icon: <path d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0Z" />,
  Form: ThermometerForm,
  describe: (answer, number) => {
    const [nearer, farther] = answer.closer === 'A' ? ['A', 'B'] : ['B', 'A'];
    return `#${number} Thermometer: Das nächste Versteck liegt näher an ${nearer}${number} als an ${farther}${number}.`;
  },
  toMap: (answer, number, faded) => {
    const variantFor = (point: 'A' | 'B') => (answer.closer === point ? 'thermometer-closer' : 'thermometer');
    return {
      points: [
        { key: `q${number}-a`, position: answer.pointA, label: `A${number}`, variant: variantFor('A'), faded },
        { key: `q${number}-b`, position: answer.pointB, label: `B${number}`, variant: variantFor('B'), faded },
      ],
    };
  },
};
