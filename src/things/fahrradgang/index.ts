import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'fahrradgang',
  name: 'Fahrradgang',
  question: 'Warum geht der Berg jetzt leichter?',
  controls: [
    { id: 'gang', kind: 'slide', label: 'Gang', icon: 'gear' },
    { id: 'treten', kind: 'turn', label: 'Treten', icon: 'pedal' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
