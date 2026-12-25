import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'waermepumpe',
  name: 'Wärmepumpe',
  question: 'Wie heizt man mit kalter Luft?',
  controls: [
    { id: 'waerme', kind: 'slide', label: 'Wärmer', icon: 'warmer' },
    { id: 'winter', kind: 'slide', label: 'Draußen kälter', icon: 'snow' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
