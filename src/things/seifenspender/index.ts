import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'seifenspender',
  name: 'Seifenspender',
  question: 'Warum kommt da Seife raus?',
  controls: [
    { id: 'pumpen', kind: 'push', label: 'Pumpen', icon: 'soappump' },
    { id: 'hand', kind: 'lever', label: 'Von Hand', icon: 'finger' },
    { id: 'menge', kind: 'slide', label: 'Seife', icon: 'soaplevel' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
