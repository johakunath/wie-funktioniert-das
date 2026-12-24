import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'dampflok',
  name: 'Dampflok',
  question: 'Warum macht die tsch-tsch?',
  controls: [
    { id: 'regler', kind: 'slide', label: 'Dampf geben', icon: 'steam' },
    { id: 'richtung', kind: 'push', label: 'Vor und zurück', icon: 'turnback' },
    { id: 'pfeife', kind: 'push', label: 'Pfeife', icon: 'whistle' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
