import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'pendeluhr',
  name: 'Pendeluhr',
  question: 'Warum tickt die?',
  controls: [
    { id: 'scheibe', kind: 'slide', label: 'Hoch und runter', icon: 'bob' },
    { id: 'pendel', kind: 'push', label: 'Pendel', icon: 'pendulum' },
    { id: 'kette', kind: 'push', label: 'Kette ziehen', icon: 'chain' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
