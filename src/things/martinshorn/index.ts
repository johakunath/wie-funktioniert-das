import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'martinshorn',
  name: 'Martinshorn',
  question: 'Woher kommt das Tatütata?',
  controls: [
    { id: 'tief', kind: 'push', label: 'Ta', icon: 'hornlong' },
    { id: 'hoch', kind: 'push', label: 'Tü', icon: 'hornshort' },
    { id: 'signal', kind: 'push', label: 'Tatütata', icon: 'signal' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
