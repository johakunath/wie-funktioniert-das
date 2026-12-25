import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'kaugummiautomat',
  name: 'Kaugummiautomat',
  question: 'Warum kommt nur eine Kugel raus?',
  controls: [
    { id: 'muenze', kind: 'push', label: 'Münze', icon: 'coin' },
    { id: 'klein', kind: 'push', label: 'Kleine Münze', icon: 'smallcoin' },
    { id: 'griff', kind: 'turn', label: 'Am Griff drehen', icon: 'wing' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
