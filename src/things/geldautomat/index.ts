import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'geldautomat',
  name: 'Geldautomat',
  question: 'Wo kommt das Geld her?',
  controls: [
    { id: 'fuenf', kind: 'push', label: 'Fisch, 5', icon: 'notefish' },
    { id: 'zehn', kind: 'push', label: 'Baum, 10', icon: 'notetree' },
    { id: 'zwanzig', kind: 'push', label: 'Stern, 20', icon: 'notestar' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
