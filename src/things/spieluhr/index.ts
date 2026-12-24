import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'spieluhr',
  name: 'Spieluhr',
  question: 'Woher weiß die das Lied?',
  controls: [
    { id: 'aufziehen', kind: 'turn', label: 'Aufziehen', icon: 'windup' },
    { id: 'lied', kind: 'slide', label: 'Anderes Lied', icon: 'note' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
