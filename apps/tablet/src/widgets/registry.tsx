import type { ComponentType } from 'react';
import type { Size } from '@tabdeck/ui';
import type { IconName } from '@tabdeck/ui';
import type { WidgetType } from '../state/layout';
import { BatteryWidget } from './Battery';
import { CalendarWidget } from './Calendar';
import { ClaudeWidget } from './Claude';
import { ClockWidget } from './Clock';
import { DeckWidget } from './DeckMini';
import { GamesWidget } from './Games';
import { MusicWidget } from './Music';
import { NetworkWidget, StatsWidget } from './Stats';
import { TimerWidget } from './Timer';
import { WeatherWidget } from './Weather';
import type { WidgetProps } from './types';

export type WidgetDef = { type: WidgetType; name: string; blurb: string; icon: IconName; sizes: Size[]; Comp: ComponentType<WidgetProps> };

export const WIDGETS: WidgetDef[] = [
  { type: 'clock', name: 'Clock', blurb: 'Time, date and weather', icon: 'clock', sizes: ['S', 'M', 'L', 'XL'], Comp: ClockWidget },
  { type: 'stats', name: 'Laptop stats', blurb: 'CPU, GPU, RAM and temperature', icon: 'cpu', sizes: ['S', 'M', 'L', 'XL'], Comp: StatsWidget },
  { type: 'claude', name: 'Claude Code', blurb: 'What Claude is working on', icon: 'spark', sizes: ['S', 'M', 'L'], Comp: ClaudeWidget },
  { type: 'music', name: 'Now playing', blurb: 'Music on your laptop, with controls', icon: 'music', sizes: ['S', 'M', 'L'], Comp: MusicWidget },
  { type: 'deck', name: 'Deck keys', blurb: 'Your first deck page', icon: 'deck', sizes: ['S', 'M', 'L', 'XL'], Comp: DeckWidget },
  { type: 'games', name: 'Games', blurb: 'Tap a cover to play', icon: 'games', sizes: ['M', 'L', 'XL'], Comp: GamesWidget },
  { type: 'network', name: 'Network', blurb: 'Download and upload speed', icon: 'network', sizes: ['S', 'M', 'L'], Comp: NetworkWidget },
  { type: 'weather', name: 'Weather', blurb: 'Today where you are', icon: 'sun', sizes: ['S', 'M'], Comp: WeatherWidget },
  { type: 'calendar', name: 'Calendar', blurb: 'Today and this month', icon: 'calendar', sizes: ['S', 'M', 'L'], Comp: CalendarWidget },
  { type: 'battery', name: 'Tablet battery', blurb: 'Charge level', icon: 'battery', sizes: ['S', 'M'], Comp: BatteryWidget },
  { type: 'timer', name: 'Timer', blurb: 'Quick countdowns', icon: 'timer', sizes: ['S', 'M'], Comp: TimerWidget },
];
export const widgetDef = (t: WidgetType) => WIDGETS.find((w) => w.type === t)!;
