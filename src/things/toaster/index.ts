import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'toaster',
  name: 'Toaster',
  question: 'Warum springt das Brot hoch?',
  controls: [
    { id: 'hebel', kind: 'lever', label: 'Hebel', icon: 'bread' },
    { id: 'neu', kind: 'push', label: 'Neues Brot', icon: 'slice' },
    { id: 'regler', kind: 'slide', label: 'Hell oder dunkel', icon: 'toasted' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
