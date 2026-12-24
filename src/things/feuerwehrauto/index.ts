import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'feuerwehrauto',
  name: 'Feuerwehrauto',
  question: 'Wie spritzt das so weit?',
  controls: [
    { id: 'gas', kind: 'slide', label: 'Pumpe', icon: 'impeller' },
    { id: 'zielen', kind: 'slide', label: 'Zielen', icon: 'aim' },
    { id: 'fuellen', kind: 'push', label: 'Tank füllen', icon: 'hydrant' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
