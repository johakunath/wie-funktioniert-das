import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'fotoapparat',
  name: 'Fotoapparat',
  question: 'Wie kommt das Bild da rein?',
  controls: [
    { id: 'loch', kind: 'slide', label: 'Loch auf und zu', icon: 'iris' },
    { id: 'klick', kind: 'push', label: 'Foto', icon: 'shutter' },
    { id: 'schaerfe', kind: 'turn', label: 'Scharf stellen', icon: 'focus' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
