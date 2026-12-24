import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'reissverschluss',
  name: 'Reißverschluss',
  question: 'Wie halten die Zähnchen?',
  controls: [
    { id: 'zerren', kind: 'push', label: 'Zerren', icon: 'tug' },
    { id: 'schieber', kind: 'slide', label: 'Zuziehen', icon: 'zip' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
