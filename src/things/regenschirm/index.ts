import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'regenschirm',
  name: 'Regenschirm',
  question: 'Wie wird aus dem Stock ein Dach?',
  controls: [
    { id: 'schieber', kind: 'slide', label: 'Zu und auf', icon: 'umbrella' },
    { id: 'knopf', kind: 'push', label: 'Knopf', icon: 'press' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
