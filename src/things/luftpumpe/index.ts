import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'luftpumpe',
  name: 'Luftpumpe',
  question: 'Warum wird der Reifen hart?',
  controls: [
    { id: 'pumpen', kind: 'push', label: 'Pumpen', icon: 'handpump' },
    { id: 'hand', kind: 'lever', label: 'Von Hand', icon: 'finger' },
    { id: 'raus', kind: 'push', label: 'Luft raus', icon: 'flattyre' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
