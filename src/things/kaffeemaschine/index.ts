import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'kaffeemaschine',
  name: 'Kaffeemaschine',
  question: 'Wie klettert das Wasser hoch?',
  controls: [
    { id: 'kanne', kind: 'slide', label: 'Kanne', icon: 'jug' },
    { id: 'wasser', kind: 'push', label: 'Wasser', icon: 'flush' },
    { id: 'pulver', kind: 'push', label: 'Neues Pulver', icon: 'scoop' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
