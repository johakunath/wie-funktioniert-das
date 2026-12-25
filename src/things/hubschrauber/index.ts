import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'hubschrauber',
  name: 'Hubschrauber',
  question: 'Wie bleibt der in der Luft stehen?',
  controls: [
    { id: 'hoch', kind: 'lever', label: 'Hoch und runter', icon: 'climb' },
    { id: 'vor', kind: 'lever', label: 'Vor und zurück', icon: 'tilt' },
    { id: 'drehen', kind: 'lever', label: 'Drehen', icon: 'nose' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
