import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'staubsauger',
  name: 'Staubsauger',
  question: 'Warum saugt der?',
  controls: [
    { id: 'kraft', kind: 'slide', label: 'Saugen', icon: 'wind' },
    { id: 'duese', kind: 'slide', label: 'Hin und her', icon: 'nozzle' },
    { id: 'dreck', kind: 'push', label: 'Auskippen', icon: 'tipout' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
