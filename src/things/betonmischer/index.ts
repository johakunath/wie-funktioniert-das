import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'betonmischer',
  name: 'Betonmischer',
  question: 'Warum fällt der Beton nicht raus?',
  controls: [
    { id: 'trommel', kind: 'slide', label: 'Rein oder raus', icon: 'spiral' },
    { id: 'laden', kind: 'push', label: 'Beton holen', icon: 'silo' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
