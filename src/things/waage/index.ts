import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'waage',
  name: 'Waage',
  question: 'Woher weiß die Waage, wie schwer ich bin?',
  controls: [
    { id: 'drauf', kind: 'push', label: 'Eins drauf', icon: 'weighton' },
    { id: 'runter', kind: 'push', label: 'Eins runter', icon: 'weightoff' },
    { id: 'ort', kind: 'slide', label: 'Verschieben', icon: 'weightmove' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
