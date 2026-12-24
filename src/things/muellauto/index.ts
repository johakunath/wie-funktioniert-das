import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'muellauto',
  name: 'Müllauto',
  question: 'Wie frisst das den Müll?',
  controls: [
    { id: 'tonne', kind: 'push', label: 'Tonne leeren', icon: 'bin' },
    { id: 'pressen', kind: 'push', label: 'Pressen', icon: 'press' },
    { id: 'leeren', kind: 'push', label: 'Auto leeren', icon: 'dump' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
