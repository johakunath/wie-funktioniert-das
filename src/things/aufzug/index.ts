import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'aufzug',
  name: 'Aufzug',
  question: 'Fällt der runter?',
  controls: [
    { id: 'fahren', kind: 'lever', label: 'Fahren', icon: 'lift' },
    { id: 'leute', kind: 'slide', label: 'Einsteigen', icon: 'people' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
