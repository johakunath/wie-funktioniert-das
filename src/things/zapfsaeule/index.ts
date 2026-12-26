import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'zapfsaeule',
  name: 'Zapfsäule',
  question: 'Woher weiß der Zapfhahn, dass der Tank voll ist?',
  controls: [
    { id: 'hebel', kind: 'slide', label: 'Hebel ziehen', icon: 'petrolgun' },
    { id: 'tank', kind: 'slide', label: 'Tank', icon: 'fuel' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
