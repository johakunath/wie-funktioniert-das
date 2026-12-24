import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'taschenlampe',
  name: 'Taschenlampe',
  question: 'Wie kommt das Licht da rein?',
  controls: [
    { id: 'schalter', kind: 'slide', label: 'Schalter', icon: 'switch' },
    { id: 'deckel', kind: 'turn', label: 'Deckel drehen', icon: 'lid' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
