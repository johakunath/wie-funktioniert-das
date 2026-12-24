import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'rolltreppe',
  name: 'Rolltreppe',
  question: 'Wo gehen die Stufen hin?',
  controls: [
    { id: 'richtung', kind: 'slide', label: 'Runter oder hoch', icon: 'stairs' },
    { id: 'koffer', kind: 'push', label: 'Koffer', icon: 'suitcase' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
