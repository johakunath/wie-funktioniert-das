import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'strassenbahn',
  name: 'Straßenbahn',
  question: 'Warum braucht die einen Draht?',
  controls: [
    { id: 'fahren', kind: 'lever', label: 'Fahren', icon: 'tram' },
    { id: 'buegel', kind: 'push', label: 'Bügel', icon: 'panto' },
    { id: 'klingel', kind: 'push', label: 'Klingel', icon: 'bell' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
