import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'klospuelung',
  name: 'Klospülung',
  question: 'Wohin geht das Wasser im Klo?',
  controls: [{ id: 'spuelen', kind: 'push', label: 'Spülen', icon: 'flush' }],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
