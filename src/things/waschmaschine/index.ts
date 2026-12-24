import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'waschmaschine',
  name: 'Waschmaschine',
  question: 'Warum dreht die so schnell?',
  controls: [
    { id: 'tempo', kind: 'slide', label: 'Drehen', icon: 'spin' },
    { id: 'wasser', kind: 'push', label: 'Wasser', icon: 'tap' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
