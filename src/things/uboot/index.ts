import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'uboot',
  name: 'U-Boot',
  question: 'Wie kommt das wieder hoch?',
  controls: [
    { id: 'tauchen', kind: 'lever', label: 'Rauf und runter', icon: 'dive' },
    { id: 'fahren', kind: 'slide', label: 'Fahren', icon: 'screw' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
