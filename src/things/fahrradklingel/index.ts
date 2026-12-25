import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'fahrradklingel',
  name: 'Fahrradklingel',
  question: 'Warum macht die so laut rrring?',
  controls: [
    { id: 'klingeln', kind: 'push', label: 'Klingeln', icon: 'bikebell' },
    { id: 'hebel', kind: 'lever', label: 'Von Hand', icon: 'thumb' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
