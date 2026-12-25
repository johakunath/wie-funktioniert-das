import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'triebwerk',
  name: 'Triebwerk',
  question: 'Wie schiebt das ein Flugzeug an?',
  controls: [
    { id: 'schub', kind: 'slide', label: 'Schub', icon: 'thrust' },
    { id: 'umkehr', kind: 'push', label: 'Umkehr', icon: 'reverse' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
