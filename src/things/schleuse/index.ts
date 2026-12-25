import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'schleuse',
  name: 'Schleuse',
  question: 'Wie fährt ein Schiff den Berg hoch?',
  controls: [
    { id: 'schieber', kind: 'lever', label: 'Wasser', icon: 'sluice' },
    { id: 'tor', kind: 'push', label: 'Tor', icon: 'gate' },
    { id: 'schiff', kind: 'slide', label: 'Fahren', icon: 'boat' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
