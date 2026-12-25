import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'heizung',
  name: 'Heizung',
  question: 'Wie wird der Heizkörper warm?',
  controls: [
    { id: 'waerme', kind: 'slide', label: 'Wärmer', icon: 'warmer' },
    { id: 'fenster', kind: 'push', label: 'Fenster', icon: 'window' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
