import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'bahnschranke',
  name: 'Bahnschranke',
  question: 'Woher weiß die Schranke, dass der Zug kommt?',
  controls: [
    { id: 'zug', kind: 'slide', label: 'Zug', icon: 'railbus' },
    { id: 'stecker', kind: 'push', label: 'Stecker', icon: 'plugout' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
