import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'wasserhahn',
  name: 'Wasserhahn',
  question: 'Wie mischt der warm und kalt?',
  controls: [
    { id: 'wasser', kind: 'slide', label: 'Mehr Wasser', icon: 'lever' },
    { id: 'waerme', kind: 'slide', label: 'Wärmer', icon: 'warmer' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
