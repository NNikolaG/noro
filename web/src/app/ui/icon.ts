import { Component, input } from '@angular/core';
import {
  LucideArrowRight, LucideMoon, LucideSatellite, LucideSun,
  LucideArrowLeft, LucideBell, LucideCalendar, LucideCheck,
  LucideChevronDown, LucideChevronLeft, LucideChevronRight, LucideCircleDashed, LucideCircleExclamationPoint, LucideClock,
  LucideCircleCheck, LucideContrast, LucideCopy, LucideDownload,
  LucideDynamicIcon, LucideEllipsis, LucideEye, LucideEyeOff,
  LucideInfo, LucideLayers, LucideLayoutGrid, LucideList,
  LucideLocateFixed, LucideLogOut, LucideMap, LucideMaximize,
  LucideMenu, LucideMinus, LucideMonitor, LucidePanelLeft,
  LucidePanelRight, LucidePause, LucidePencil, LucidePlay,
  LucidePlus, LucideRefreshCw, LucideSearch, LucideSmartphone,
  LucideFileUp, LucideStar, LucideUndo2, LucideUser, LucideX, LucideZoomIn,
} from '@lucide/angular';

const icons = {
  account: LucideUser,
  alerts: LucideBell,
  back: LucideArrowLeft,
  calendar: LucideCalendar,
  catalog: LucideLayoutGrid,
  center: LucideLocateFixed,
  check: LucideCheck,
  checkedCircle: LucideCircleCheck,
  close: LucideX,
  copy: LucideCopy,
  desktop: LucideMonitor,
  dots: LucideEllipsis,
  down: LucideChevronDown,
  download: LucideDownload,
  edit: LucidePencil,
  eye: LucideEye,
  eyeOff: LucideEyeOff,
  fit: LucideMaximize,
  forward: LucideArrowRight,
  info: LucideInfo,
  layers: LucideLayers,
  leftPanel: LucidePanelLeft,
  list: LucideList,
  logout: LucideLogOut,
  menu: LucideMenu,
  minus: LucideMinus,
  mobile: LucideSmartphone,
  moon: LucideMoon,
  next: LucideChevronRight,
  parcels: LucideMap,
  pause: LucidePause,
  pending: LucideClock,
  play: LucidePlay,
  plus: LucidePlus,
  previous: LucideChevronLeft,
  refresh: LucideRefreshCw,
  rightPanel: LucidePanelRight,
  satellite: LucideSatellite,
  search: LucideSearch,
  star: LucideStar,
  starFilled: LucideStar,
  sun: LucideSun,
  theme: LucideContrast,
  unconfirmed: LucideCircleDashed,
  undo: LucideUndo2,
  upload: LucideFileUp,
  warning: LucideCircleExclamationPoint,
  zoomIn: LucideZoomIn,
};

export type IconName = keyof typeof icons;

/** Dekorativna ikona. Pristupačan naziv pripada kontroli koja je sadrži. */
@Component({
  selector: 'noro-icon',
  imports: [LucideDynamicIcon],
  host: { class: 'noro-icon', 'aria-hidden': 'true' },
  template: `<svg [lucideIcon]="icons[name()]" [class.filled]="name() === 'starFilled'"></svg>`,
  styles: `
    :host { display: inline-flex; }
    svg { width: 100%; height: 100%; stroke-width: var(--noro-icon-weight); }
    .filled { fill: currentColor; }
  `,
})
export class Icon {
  readonly name = input.required<IconName>();
  protected readonly icons = icons;
}
