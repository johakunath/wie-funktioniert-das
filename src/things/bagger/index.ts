import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'bagger',
  name: 'Bagger',
  question: 'Warum ist der Bagger so stark?',
  controls: [
    { id: 'boom', kind: 'lever', label: 'Ausleger', icon: 'boom' },
    { id: 'arm', kind: 'lever', label: 'Stiel', icon: 'arm' },
    { id: 'bucket', kind: 'lever', label: 'Löffel', icon: 'bucket' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
