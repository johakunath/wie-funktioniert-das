import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'kran',
  name: 'Kran',
  question: 'Warum kippt der nicht um?',
  controls: [
    { id: 'katze', kind: 'slide', label: 'Vor und zurück', icon: 'trolley' },
    { id: 'steine', kind: 'push', label: 'Steine', icon: 'bricks' },
    { id: 'haken', kind: 'slide', label: 'Hoch und runter', icon: 'hook' },
    { id: 'drehen', kind: 'lever', label: 'Drehen', icon: 'slew' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
