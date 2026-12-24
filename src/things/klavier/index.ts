import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'klavier',
  name: 'Klavier',
  question: 'Wie kommt der Ton aus der Taste?',
  controls: [
    { id: 'ton', kind: 'slide', label: 'Tief und hoch', icon: 'keys' },
    { id: 'pedal', kind: 'push', label: 'Pedal', icon: 'foot' },
    { id: 'taste', kind: 'lever', label: 'Taste drücken', icon: 'finger' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
