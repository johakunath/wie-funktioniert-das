import type { Thing } from '../../engine/types';
import texts from './texts.json';

export default {
  id: 'naehmaschine',
  name: 'Nähmaschine',
  question: 'Wie hält der Faden den Stoff fest?',
  controls: [
    { id: 'rad', kind: 'turn', label: 'Am Rad drehen', icon: 'handwheel' },
    { id: 'tempo', kind: 'slide', label: 'Langsam oder schnell', icon: 'needle' },
    { id: 'stich', kind: 'slide', label: 'Kurze oder lange Stiche', icon: 'stitches' },
  ],
  texts: texts as unknown as Thing['texts'],
  load: () => import('./model'),
} satisfies Thing;
