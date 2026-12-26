import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'rasenmaeher',
  name: 'Rasenmäher',
  question: 'Wie schneidet der so schnell?',
  controls: [
    { id: 'schieben', kind: 'slide', label: 'Schieben', icon: 'mower' },
    { id: 'wachsen', kind: 'push', label: 'Wachsen lassen', icon: 'grass' },
    { id: 'hoehe', kind: 'slide', label: 'Schnitthöhe', icon: 'height' },
    { id: 'korb', kind: 'push', label: 'Korb leeren', icon: 'dump' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
