import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'rakete',
  name: 'Rakete',
  question: 'Warum fliegt die hoch?',
  controls: [
    { id: 'schub', kind: 'slide', label: 'Gas geben', icon: 'flame' },
    { id: 'stufe', kind: 'push', label: 'Abwerfen', icon: 'stage' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
