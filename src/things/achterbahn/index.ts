import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'achterbahn',
  name: 'Achterbahn',
  question: 'Warum fällt man oben nicht raus?',
  controls: [
    { id: 'los', kind: 'push', label: 'Losfahren', icon: 'coaster' },
    { id: 'berg', kind: 'slide', label: 'Berg', icon: 'peak' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
