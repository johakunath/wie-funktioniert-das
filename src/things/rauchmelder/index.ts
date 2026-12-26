import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'rauchmelder',
  name: 'Rauchmelder',
  question: 'Woher weiß der, dass es brennt?',
  controls: [
    { id: 'rauch', kind: 'push', label: 'Rauch', icon: 'smokepan' },
    { id: 'wedeln', kind: 'slide', label: 'Wedeln', icon: 'handfan' },
    { id: 'pruefen', kind: 'push', label: 'Prüfen', icon: 'finger' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
