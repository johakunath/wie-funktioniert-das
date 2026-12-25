import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'ampel',
  name: 'Ampel',
  question: 'Woher weiß die, wann Grün kommt?',
  controls: [
    { id: 'druecken', kind: 'push', label: 'Drücken', icon: 'finger' },
    { id: 'walze', kind: 'turn', label: 'Walze drehen', icon: 'cam' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
