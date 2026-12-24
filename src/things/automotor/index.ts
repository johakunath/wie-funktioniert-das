import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'automotor',
  name: 'Automotor',
  question: 'Was brummt da?',
  controls: [
    { id: 'gas', kind: 'slide', label: 'Gas', icon: 'gas' },
    { id: 'start', kind: 'push', label: 'An und aus', icon: 'ignition' },
    { id: 'kurbel', kind: 'turn', label: 'Kurbeln', icon: 'crank' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
