import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'tuerschloss',
  name: 'Türschloss',
  question: 'Warum passt nur unser Schlüssel?',
  controls: [
    { id: 'schluessel', kind: 'slide', label: 'Reinschieben', icon: 'key' },
    { id: 'drehen', kind: 'turn', label: 'Drehen', icon: 'turn' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
