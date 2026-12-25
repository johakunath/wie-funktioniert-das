import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'spuelmaschine',
  name: 'Spülmaschine',
  question: 'Wie wird da drin alles sauber?',
  controls: [
    { id: 'pumpe', kind: 'slide', label: 'Stärker', icon: 'impeller' },
    { id: 'tuer', kind: 'push', label: 'Tür', icon: 'door' },
    { id: 'geschirr', kind: 'push', label: 'Mehr Geschirr', icon: 'plate' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
