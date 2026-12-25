import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'kugelschreiber',
  name: 'Kugelschreiber',
  question: 'Wie kommt die Farbe aufs Papier?',
  controls: [
    { id: 'schreiben', kind: 'slide', label: 'Schreiben', icon: 'pen' },
    { id: 'klick', kind: 'push', label: 'Klick', icon: 'click' },
    { id: 'blatt', kind: 'push', label: 'Neues Blatt', icon: 'page' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
