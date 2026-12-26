import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'scannerkasse',
  name: 'Scannerkasse',
  question: 'Warum piept die Kasse?',
  controls: [
    { id: 'ware', kind: 'slide', label: 'Schieben', icon: 'stripes' },
    { id: 'spiegel', kind: 'turn', label: 'Spiegelrad', icon: 'mirrors' },
    { id: 'naechste', kind: 'push', label: 'Nächste', icon: 'packet' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
