import type { Size } from '@tabdeck/ui';
import type { WidgetType } from './layout';

/** Sizes each widget supports, in the order a tap on "resize" cycles through them. */
export const WIDGET_SIZES: Record<WidgetType, Size[]> = {
  clock: ['S', 'M', 'L', 'XL'],
  stats: ['S', 'M', 'L', 'XL'],
  claude: ['S', 'M', 'L'],
  music: ['S', 'M', 'L'],
  deck: ['S', 'M', 'L', 'XL'],
  games: ['M', 'L', 'XL'],
  network: ['S', 'M', 'L'],
  weather: ['S', 'M'],
  calendar: ['S', 'M', 'L'],
  battery: ['S', 'M'],
  timer: ['S', 'M'],
};
