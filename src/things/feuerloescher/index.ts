import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'feuerloescher',
  name: 'Feuerlöscher',
  question: 'Warum schießt das so raus?',
  controls: [
    { id: 'hebel', kind: 'slide', label: 'Drücken', icon: 'squirt' },
    { id: 'neu', kind: 'push', label: 'Neues Feuer', icon: 'flame' },
    { id: 'stift', kind: 'push', label: 'Stift ziehen', icon: 'pin' },
    { id: 'knopf', kind: 'push', label: 'Draufhauen', icon: 'knock' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
