import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'kuehlschrank',
  name: 'Kühlschrank',
  question: 'Wo kommt die Kälte her?',
  controls: [
    { id: 'tuer', kind: 'slide', label: 'Tür', icon: 'door' },
    { id: 'topf', kind: 'push', label: 'Heiße Suppe', icon: 'pot' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
