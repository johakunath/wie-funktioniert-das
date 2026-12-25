import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'windrad',
  name: 'Windrad',
  question: 'Wie macht der Wind Strom?',
  controls: [
    { id: 'wind', kind: 'slide', label: 'Wind', icon: 'wind' },
    { id: 'dreht', kind: 'push', label: 'Wind dreht', icon: 'gust' },
    { id: 'kopf', kind: 'turn', label: 'Kopf drehen', icon: 'yaw' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
