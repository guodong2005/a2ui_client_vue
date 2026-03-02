import { defineComponent, h, ref, type CSSProperties } from 'vue';
import { Catalog } from '../catalog';
import type { A2UIValueType } from '../types';

function asChildIds(value: A2UIValueType): string[] {
  if (Array.isArray(value)) {
    return value.filter((item) => typeof item === 'string') as string[];
  }
  if (typeof value === 'string') {
    return [value];
  }
  return [];
}

function resolveChildNodes(
  props: Record<string, A2UIValueType>,
  context: BuilderContext | undefined
): VNodeChild[] | null {
  if (!context?.renderChildren) {
    return null;
  }
  const children = asChildIds(props.children);
  if (children.length === 0) {
    return null;
  }
  return context.renderChildren(children);
}

function buildDataAttrs(props: Record<string, A2UIValueType>, keys: string[]): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const key of keys) {
    const val = props[key];
    if (val !== undefined && val !== null) {
      attrs[`data-${key}`] = String(val);
    }
  }
  return attrs;
}

type StyleKey =
  | 'display'
  | 'flexDirection'
  | 'flexWrap'
  | 'justifyContent'
  | 'alignItems'
  | 'alignContent'
  | 'height'
  | 'width'
  | 'maxWidth'
  | 'minWidth'
  | 'maxHeight'
  | 'minHeight'
  | 'color'
  | 'background'
  | 'backgroundColor'
  | 'backgroundImage'
  | 'margin'
  | 'padding'
  | 'gap'
  | 'rowGap'
  | 'columnGap'
  | 'border'
  | 'borderColor'
  | 'borderWidth'
  | 'borderRadius'
  | 'boxShadow'
  | 'opacity'
  | 'textAlign'
  | 'font'
  | 'fontFamily'
  | 'fontSize'
  | 'fontWeight'
  | 'letterSpacing'
  | 'lineHeight'
  | 'textTransform'
  | 'objectFit'
  | 'overflow'
  | 'whiteSpace'
  | 'textOverflow'
  | 'gridTemplateColumns'
  | 'gridTemplateRows'
  | 'gridAutoRows'
  | 'gridAutoColumns'
  | 'gridAutoFlow'
  | 'placeItems'
  | 'placeContent'
  | 'justifyItems'
  | 'alignSelf'
  | 'zIndex'
  | 'position'
  | 'top'
  | 'right'
  | 'bottom'
  | 'left'
  | 'aspectRatio'
  | 'filter'
  | 'backdropFilter';

function readStyleProp(props: Record<string, A2UIValueType>, key: StyleKey): A2UIValueType | undefined {
  const direct = props[key];
  if (direct !== undefined) {
    return direct;
  }
  const style = props.style;
  if (style && typeof style === 'object' && !Array.isArray(style)) {
    return (style as Record<string, A2UIValueType>)[key];
  }
  return undefined;
}

function normalizeCssSize(value: A2UIValueType): string | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  if (typeof value === 'number') {
    return `${value}px`;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  return undefined;
}

function normalizeCssNumber(value: A2UIValueType): number | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) {
      return undefined;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function normalizeCssString(value: A2UIValueType): string | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  return undefined;
}

function normalizeCssSizeOrNumber(value: A2UIValueType): string | number | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) {
      return undefined;
    }
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
    return trimmed;
  }
  return undefined;
}

type RGBColor = { r: number; g: number; b: number };

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function parseHexColor(value: string): RGBColor | null {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed.startsWith('#')) {
    return null;
  }
  const hex = trimmed.slice(1);
  if (hex.length === 3 || hex.length === 4) {
    const r = parseInt(hex[0] + hex[0], 16);
    const g = parseInt(hex[1] + hex[1], 16);
    const b = parseInt(hex[2] + hex[2], 16);
    if ([r, g, b].some((channel) => Number.isNaN(channel))) {
      return null;
    }
    return { r, g, b };
  }
  if (hex.length === 6 || hex.length === 8) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    if ([r, g, b].some((channel) => Number.isNaN(channel))) {
      return null;
    }
    return { r, g, b };
  }
  return null;
}

function parseRgbColor(value: string): RGBColor | null {
  const match = value.trim().match(/^rgba?\(([^)]+)\)$/i);
  if (!match) {
    return null;
  }
  const parts = match[1].split(',').map((part) => part.trim());
  if (parts.length < 3) {
    return null;
  }
  const r = Number(parts[0]);
  const g = Number(parts[1]);
  const b = Number(parts[2]);
  if ([r, g, b].some((channel) => !Number.isFinite(channel))) {
    return null;
  }
  return { r: clampByte(r), g: clampByte(g), b: clampByte(b) };
}

function parseFirstHexInGradient(value: string): RGBColor | null {
  const match = value.match(/#([0-9a-fA-F]{3,8})/);
  if (!match) {
    return null;
  }
  return parseHexColor(match[0]);
}

function isDarkColor(value: string): boolean {
  const rgb =
    parseHexColor(value) ||
    parseRgbColor(value) ||
    (value.includes('gradient') ? parseFirstHexInGradient(value) : null);
  if (!rgb) {
    return false;
  }
  const luminance = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
  return luminance < 0.5;
}

type IconNode = {
  tag: 'path' | 'rect' | 'polyline' | 'line' | 'circle';
  attrs: Record<string, string | number>;
};

type IconDefinition = {
  nodes: IconNode[];
};

const ICON_ALIASES: Record<string, string> = {
  add: 'plus',
  share2: 'share-up',
  'share-2': 'share-up',
  pluscircle: 'plus-circle',
  addcircle: 'plus-circle',
  minuscircle: 'minus-circle',
  removecircle: 'minus-circle',
  close: 'x',
  xmark: 'x',
  times: 'x',
  heartfilled: 'heart',
  favorite: 'heart',
  starfilled: 'star',
  staroutline: 'star',
  avatar: 'user',
  profile: 'user',
  person: 'user',
  settings: 'gear',
  cog: 'gear',
  search: 'magnify',
  share: 'share-up',
  send: 'share-up',
  location: 'pin',
  map: 'pin',
  clock: 'time',
  calendar: 'date',
  playcircle: 'play',
  pausecircle: 'pause',
  more: 'ellipsis',
  morehorizontal: 'ellipsis',
  morevertical: 'ellipsis-vertical',
  checkmark: 'check',
  previous: 'skip-back',
  prev: 'skip-back',
  back: 'skip-back',
  skipback: 'skip-back',
  next: 'skip-forward',
  forward: 'skip-forward',
  skipforward: 'skip-forward',
  playpause: 'pause',
  volumeoff: 'mute',
  volumeon: 'volume'
};

const ICONS: Record<string, IconDefinition> = {
  play: {
    nodes: [{ tag: 'path', attrs: { d: 'M8 5l11 7-11 7z', fill: 'currentColor', stroke: 'none' } }]
  },
  pause: {
    nodes: [
      { tag: 'rect', attrs: { x: 6, y: 5, width: 4, height: 14, rx: 1, fill: 'currentColor', stroke: 'none' } },
      { tag: 'rect', attrs: { x: 14, y: 5, width: 4, height: 14, rx: 1, fill: 'currentColor', stroke: 'none' } }
    ]
  },
  'skip-forward': {
    nodes: [
      { tag: 'path', attrs: { d: 'M7 5l9 7-9 7z', fill: 'currentColor', stroke: 'none' } },
      { tag: 'rect', attrs: { x: 17, y: 5, width: 2, height: 14, rx: 1, fill: 'currentColor', stroke: 'none' } }
    ]
  },
  'skip-back': {
    nodes: [
      { tag: 'path', attrs: { d: 'M17 5l-9 7 9 7z', fill: 'currentColor', stroke: 'none' } },
      { tag: 'rect', attrs: { x: 5, y: 5, width: 2, height: 14, rx: 1, fill: 'currentColor', stroke: 'none' } }
    ]
  },
  shuffle: {
    nodes: [
      { tag: 'path', attrs: { d: 'M4 6h4l8 12h4' } },
      { tag: 'path', attrs: { d: 'M4 18h4l4-6 4 6h4' } },
      { tag: 'path', attrs: { d: 'M18 4l2 2-2 2' } },
      { tag: 'path', attrs: { d: 'M18 16l2 2-2 2' } }
    ]
  },
  repeat: {
    nodes: [
      { tag: 'path', attrs: { d: 'M4 7h12l-2-2' } },
      { tag: 'path', attrs: { d: 'M20 17H8l2 2' } },
      { tag: 'path', attrs: { d: 'M18 5l2 2-2 2' } },
      { tag: 'path', attrs: { d: 'M6 19l-2-2 2-2' } }
    ]
  },
  heart: {
    nodes: [{ tag: 'path', attrs: { d: 'M12 20s-7-4.6-7-9a4 4 0 017-2 4 4 0 017 2c0 4.4-7 9-7 9z' } }]
  },
  plus: {
    nodes: [
      { tag: 'line', attrs: { x1: 12, y1: 5, x2: 12, y2: 19 } },
      { tag: 'line', attrs: { x1: 5, y1: 12, x2: 19, y2: 12 } }
    ]
  },
  minus: {
    nodes: [{ tag: 'line', attrs: { x1: 5, y1: 12, x2: 19, y2: 12 } }]
  },
  'plus-circle': {
    nodes: [
      { tag: 'path', attrs: { d: 'M12 3a9 9 0 100 18 9 9 0 000-18z' } },
      { tag: 'line', attrs: { x1: 12, y1: 7, x2: 12, y2: 17 } },
      { tag: 'line', attrs: { x1: 7, y1: 12, x2: 17, y2: 12 } }
    ]
  },
  'minus-circle': {
    nodes: [
      { tag: 'path', attrs: { d: 'M12 3a9 9 0 100 18 9 9 0 000-18z' } },
      { tag: 'line', attrs: { x1: 7, y1: 12, x2: 17, y2: 12 } }
    ]
  },
  x: {
    nodes: [
      { tag: 'line', attrs: { x1: 6, y1: 6, x2: 18, y2: 18 } },
      { tag: 'line', attrs: { x1: 6, y1: 18, x2: 18, y2: 6 } }
    ]
  },
  check: {
    nodes: [{ tag: 'polyline', attrs: { points: '5 12 10 17 19 8' } }]
  },
  'check-circle': {
    nodes: [
      { tag: 'path', attrs: { d: 'M12 3a9 9 0 100 18 9 9 0 000-18z' } },
      { tag: 'polyline', attrs: { points: '7 12 10.5 15.5 17 9' } }
    ]
  },
  star: {
    nodes: [
      { tag: 'path', attrs: { d: 'M12 4l2.6 5.3 5.9.9-4.3 4.2 1 5.9L12 17l-5.2 3.3 1-5.9-4.3-4.2 5.9-.9L12 4z' } }
    ]
  },
  bell: {
    nodes: [
      { tag: 'path', attrs: { d: 'M18 16H6l1.5-2.5V10a4.5 4.5 0 019 0v3.5L18 16z' } },
      { tag: 'path', attrs: { d: 'M10 18a2 2 0 004 0' } }
    ]
  },
  magnify: {
    nodes: [
      { tag: 'circle', attrs: { cx: 11, cy: 11, r: 6 } },
      { tag: 'line', attrs: { x1: 16, y1: 16, x2: 21, y2: 21 } }
    ]
  },
  gear: {
    nodes: [
      { tag: 'circle', attrs: { cx: 12, cy: 12, r: 3 } },
      { tag: 'path', attrs: { d: 'M19 12l2-1-1-2-2 .5-1.3-1.3.5-2-2-1-1 2-1.8.4-1.8-.4-1-2-2 1 .5 2L5 9.5 3 9l-1 2 2 1-.1 1.8L2 15l1 2 2-.5L6.5 18l-.5 2 2 1 1-2 1.8-.4 1.8.4 1 2 2-1-.5-2 1.3-1.3 2 .5 1-2-2-1 .1-1.8z' } }
    ]
  },
  user: {
    nodes: [
      { tag: 'circle', attrs: { cx: 12, cy: 8, r: 3 } },
      { tag: 'path', attrs: { d: 'M5 20a7 7 0 0114 0' } }
    ]
  },
  home: {
    nodes: [
      { tag: 'path', attrs: { d: 'M4 11l8-6 8 6' } },
      { tag: 'path', attrs: { d: 'M6 10v9h12v-9' } }
    ]
  },
  'share-up': {
    nodes: [
      { tag: 'path', attrs: { d: 'M12 16V4' } },
      { tag: 'path', attrs: { d: 'M7 9l5-5 5 5' } },
      { tag: 'path', attrs: { d: 'M5 20h14' } }
    ]
  },
  link: {
    nodes: [
      { tag: 'path', attrs: { d: 'M10 13a5 5 0 010-7l1.5-1.5a5 5 0 017 7L17 13' } },
      { tag: 'path', attrs: { d: 'M14 11a5 5 0 010 7L12.5 19.5a5 5 0 01-7-7L7 11' } }
    ]
  },
  pin: {
    nodes: [
      { tag: 'path', attrs: { d: 'M12 21s6-5.5 6-10a6 6 0 10-12 0c0 4.5 6 10 6 10z' } },
      { tag: 'circle', attrs: { cx: 12, cy: 11, r: 2 } }
    ]
  },
  time: {
    nodes: [
      { tag: 'circle', attrs: { cx: 12, cy: 12, r: 8 } },
      { tag: 'path', attrs: { d: 'M12 8v5l3 2' } }
    ]
  },
  date: {
    nodes: [
      { tag: 'rect', attrs: { x: 4, y: 6, width: 16, height: 14, rx: 2 } },
      { tag: 'line', attrs: { x1: 4, y1: 10, x2: 20, y2: 10 } },
      { tag: 'line', attrs: { x1: 8, y1: 4, x2: 8, y2: 8 } },
      { tag: 'line', attrs: { x1: 16, y1: 4, x2: 16, y2: 8 } }
    ]
  },
  lock: {
    nodes: [
      { tag: 'rect', attrs: { x: 5, y: 10, width: 14, height: 10, rx: 2 } },
      { tag: 'path', attrs: { d: 'M8 10V7a4 4 0 018 0v3' } }
    ]
  },
  unlock: {
    nodes: [
      { tag: 'rect', attrs: { x: 5, y: 10, width: 14, height: 10, rx: 2 } },
      { tag: 'path', attrs: { d: 'M9 10V7a3 3 0 015-2' } }
    ]
  },
  eye: {
    nodes: [
      { tag: 'path', attrs: { d: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z' } },
      { tag: 'circle', attrs: { cx: 12, cy: 12, r: 2 } }
    ]
  },
  'eye-off': {
    nodes: [
      { tag: 'path', attrs: { d: 'M2 12s4-6 10-6c2.4 0 4.6.8 6.5 2.1' } },
      { tag: 'path', attrs: { d: 'M22 12s-4 6-10 6c-2.4 0-4.6-.8-6.5-2.1' } },
      { tag: 'line', attrs: { x1: 4, y1: 4, x2: 20, y2: 20 } }
    ]
  },
  ellipsis: {
    nodes: [
      { tag: 'circle', attrs: { cx: 6, cy: 12, r: 1.5 } },
      { tag: 'circle', attrs: { cx: 12, cy: 12, r: 1.5 } },
      { tag: 'circle', attrs: { cx: 18, cy: 12, r: 1.5 } }
    ]
  },
  'ellipsis-vertical': {
    nodes: [
      { tag: 'circle', attrs: { cx: 12, cy: 6, r: 1.5 } },
      { tag: 'circle', attrs: { cx: 12, cy: 12, r: 1.5 } },
      { tag: 'circle', attrs: { cx: 12, cy: 18, r: 1.5 } }
    ]
  },
  download: {
    nodes: [
      { tag: 'path', attrs: { d: 'M12 4v10' } },
      { tag: 'path', attrs: { d: 'M7 9l5 5 5-5' } },
      { tag: 'path', attrs: { d: 'M5 20h14' } }
    ]
  },
  upload: {
    nodes: [
      { tag: 'path', attrs: { d: 'M12 20V10' } },
      { tag: 'path', attrs: { d: 'M7 15l5-5 5 5' } },
      { tag: 'path', attrs: { d: 'M5 4h14' } }
    ]
  },
  edit: {
    nodes: [
      { tag: 'path', attrs: { d: 'M4 20l4-1 9-9-3-3-9 9-1 4z' } },
      { tag: 'path', attrs: { d: 'M13 6l3 3' } }
    ]
  },
  trash: {
    nodes: [
      { tag: 'path', attrs: { d: 'M5 7h14' } },
      { tag: 'path', attrs: { d: 'M9 7V5h6v2' } },
      { tag: 'rect', attrs: { x: 7, y: 7, width: 10, height: 12, rx: 2 } }
    ]
  },
  info: {
    nodes: [
      { tag: 'circle', attrs: { cx: 12, cy: 12, r: 9 } },
      { tag: 'line', attrs: { x1: 12, y1: 10, x2: 12, y2: 16 } },
      { tag: 'circle', attrs: { cx: 12, cy: 7, r: 1 } }
    ]
  },
  help: {
    nodes: [
      { tag: 'circle', attrs: { cx: 12, cy: 12, r: 9 } },
      { tag: 'path', attrs: { d: 'M9.5 9.5a2.5 2.5 0 015 0c0 2-2.5 2-2.5 4' } },
      { tag: 'circle', attrs: { cx: 12, cy: 17, r: 1 } }
    ]
  },
  volume: {
    nodes: [
      { tag: 'path', attrs: { d: 'M4 10h4l4-4v12l-4-4H4z' } },
      { tag: 'path', attrs: { d: 'M16 9a3 3 0 010 6' } },
      { tag: 'path', attrs: { d: 'M18 7a6 6 0 010 10' } }
    ]
  },
  mute: {
    nodes: [
      { tag: 'path', attrs: { d: 'M4 10h4l4-4v12l-4-4H4z' } },
      { tag: 'line', attrs: { x1: 16, y1: 9, x2: 20, y2: 13 } },
      { tag: 'line', attrs: { x1: 20, y1: 9, x2: 16, y2: 13 } }
    ]
  },
  'chevron-left': {
    nodes: [{ tag: 'polyline', attrs: { points: '15 6 9 12 15 18' } }]
  },
  'chevron-right': {
    nodes: [{ tag: 'polyline', attrs: { points: '9 6 15 12 9 18' } }]
  },
  'chevron-up': {
    nodes: [{ tag: 'polyline', attrs: { points: '6 15 12 9 18 15' } }]
  },
  'chevron-down': {
    nodes: [{ tag: 'polyline', attrs: { points: '6 9 12 15 18 9' } }]
  }
};

function normalizeIconName(value: string): string {
  return value.trim().toLowerCase().replace(/[\s_]+/g, '-');
}

function renderIconContent(value: A2UIValueType) {
  if (typeof value !== 'string') {
    return String(value ?? '');
  }
  const normalized = normalizeIconName(value);
  const resolved = ICON_ALIASES[normalized] ?? normalized;
  const definition = ICONS[resolved];
  if (!definition) {
    return value;
  }
  return h(
    'svg',
    {
      class: 'a2ui-icon-svg',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 2,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true'
    },
    definition.nodes.map((node) => h(node.tag, node.attrs))
  );
}

function applySemanticProps(style: CSSProperties, props: Record<string, A2UIValueType>): void {
  const type = typeof props.component === 'string' ? props.component : '';

  const elevation = props.elevation;
  if (type === 'card' && elevation !== undefined && style.boxShadow === undefined) {
    const level = typeof elevation === 'number' ? elevation : Number(String(elevation).trim());
    if (Number.isFinite(level)) {
      const shadows = [
        'none',
        '0 6px 14px rgba(0,0,0,0.12)',
        '0 10px 24px rgba(0,0,0,0.14)',
        '0 16px 36px rgba(0,0,0,0.16)'
      ];
      style.boxShadow = shadows[Math.min(shadows.length - 1, Math.max(0, Math.round(level)))] ?? shadows[1];
    }
  }

  if (type === 'button' && props.size !== undefined) {
    const size = String(props.size).toLowerCase();
    if (size === 'sm') {
      style.height ??= '32px';
      style.padding ??= '6px 12px';
      style.fontSize ??= '12px';
    } else if (size === 'lg') {
      style.height ??= '48px';
      style.padding ??= '12px 18px';
      style.fontSize ??= '16px';
    } else {
      style.height ??= '40px';
      style.padding ??= '10px 16px';
      style.fontSize ??= '14px';
    }
  }

  if (type === 'text' && props.variant !== undefined) {
    const variant = String(props.variant).toLowerCase();
    if (variant === 'title') {
      style.fontSize ??= '20px';
      style.fontWeight ??= '600';
      style.lineHeight ??= '1.3';
    } else if (variant === 'subtitle') {
      style.fontSize ??= '15px';
      style.fontWeight ??= '500';
      style.lineHeight ??= '1.5';
    } else if (variant === 'caption') {
      style.fontSize ??= '12px';
      style.fontWeight ??= '400';
      style.lineHeight ??= '1.4';
    } else {
      style.fontSize ??= '14px';
      style.fontWeight ??= '400';
      style.lineHeight ??= '1.6';
    }
  }

  if (type === 'image' && props.aspectRatio !== undefined && style.aspectRatio === undefined) {
    const ratio = normalizeCssString(props.aspectRatio);
    if (ratio) {
      style.aspectRatio = ratio;
    }
  }
}

function buildStyleFromProps(
  props: Record<string, A2UIValueType>,
  options?: { allowFont?: boolean }
): CSSProperties | undefined {
  const style: CSSProperties = {};

  const display = normalizeCssString(readStyleProp(props, 'display'));
  if (display) {
    style.display = display as CSSProperties['display'];
  }
  const flexDirection = normalizeCssString(readStyleProp(props, 'flexDirection'));
  if (flexDirection) {
    style.flexDirection = flexDirection as CSSProperties['flexDirection'];
  }
  const flexWrap = normalizeCssString(readStyleProp(props, 'flexWrap'));
  if (flexWrap) {
    style.flexWrap = flexWrap as CSSProperties['flexWrap'];
  }
  const justifyContent = normalizeCssString(readStyleProp(props, 'justifyContent'));
  if (justifyContent) {
    style.justifyContent = justifyContent as CSSProperties['justifyContent'];
  }
  const alignItems = normalizeCssString(readStyleProp(props, 'alignItems'));
  if (alignItems) {
    style.alignItems = alignItems as CSSProperties['alignItems'];
  }
  const alignContent = normalizeCssString(readStyleProp(props, 'alignContent'));
  if (alignContent) {
    style.alignContent = alignContent as CSSProperties['alignContent'];
  }

  const height = normalizeCssSize(readStyleProp(props, 'height'));
  if (height) {
    style.height = height;
  }
  const width = normalizeCssSize(readStyleProp(props, 'width'));
  if (width) {
    style.width = width;
  }
  const maxWidth = normalizeCssSize(readStyleProp(props, 'maxWidth'));
  if (maxWidth) {
    style.maxWidth = maxWidth;
  }
  const minWidth = normalizeCssSize(readStyleProp(props, 'minWidth'));
  if (minWidth) {
    style.minWidth = minWidth;
  }
  const maxHeight = normalizeCssSize(readStyleProp(props, 'maxHeight'));
  if (maxHeight) {
    style.maxHeight = maxHeight;
  }
  const minHeight = normalizeCssSize(readStyleProp(props, 'minHeight'));
  if (minHeight) {
    style.minHeight = minHeight;
  }
  const margin = normalizeCssSize(readStyleProp(props, 'margin'));
  if (margin) {
    style.margin = margin;
  }
  const padding = normalizeCssSize(readStyleProp(props, 'padding'));
  if (padding) {
    style.padding = padding;
  }
  const gap = normalizeCssSize(readStyleProp(props, 'gap') ?? props.space);
  if (gap) {
    style.gap = gap;
  }
  const rowGap = normalizeCssSize(readStyleProp(props, 'rowGap'));
  if (rowGap) {
    style.rowGap = rowGap;
  }
  const columnGap = normalizeCssSize(readStyleProp(props, 'columnGap'));
  if (columnGap) {
    style.columnGap = columnGap;
  }
  const colorValue = readStyleProp(props, 'color');
  if (typeof colorValue === 'string' && colorValue.trim().length > 0) {
    style.color = colorValue.trim();
  }
  const background = normalizeCssString(readStyleProp(props, 'background'));
  if (background) {
    style.background = background;
  }
  const backgroundColor = normalizeCssString(readStyleProp(props, 'backgroundColor'));
  if (backgroundColor) {
    style.backgroundColor = backgroundColor;
  }
  const backgroundImage = normalizeCssString(readStyleProp(props, 'backgroundImage'));
  if (backgroundImage) {
    style.backgroundImage = backgroundImage;
  }
  const border = normalizeCssString(readStyleProp(props, 'border'));
  if (border) {
    style.border = border;
  }
  const borderColor = normalizeCssString(readStyleProp(props, 'borderColor'));
  if (borderColor) {
    style.borderColor = borderColor;
  }
  const borderWidth = normalizeCssSize(readStyleProp(props, 'borderWidth'));
  if (borderWidth) {
    style.borderWidth = borderWidth;
  }
  const borderRadius = normalizeCssSize(readStyleProp(props, 'borderRadius'));
  if (borderRadius) {
    style.borderRadius = borderRadius;
  }
  const boxShadow = normalizeCssString(readStyleProp(props, 'boxShadow'));
  if (boxShadow) {
    style.boxShadow = boxShadow;
  }
  const opacity = normalizeCssNumber(readStyleProp(props, 'opacity'));
  if (opacity !== undefined) {
    style.opacity = opacity;
  }
  const textAlign = normalizeCssString(readStyleProp(props, 'textAlign'));
  if (textAlign) {
    style.textAlign = textAlign;
  }
  const fontSize = normalizeCssSize(readStyleProp(props, 'fontSize'));
  if (fontSize) {
    style.fontSize = fontSize;
  }
  const fontWeight = normalizeCssSizeOrNumber(readStyleProp(props, 'fontWeight'));
  if (fontWeight !== undefined) {
    style.fontWeight = fontWeight as CSSProperties['fontWeight'];
  }
  const letterSpacing = normalizeCssSize(readStyleProp(props, 'letterSpacing'));
  if (letterSpacing) {
    style.letterSpacing = letterSpacing;
  }
  const lineHeight = normalizeCssSizeOrNumber(readStyleProp(props, 'lineHeight'));
  if (lineHeight !== undefined) {
    style.lineHeight = lineHeight as CSSProperties['lineHeight'];
  }
  const textTransform = normalizeCssString(readStyleProp(props, 'textTransform'));
  if (textTransform) {
    style.textTransform = textTransform;
  }
  const objectFit = normalizeCssString(readStyleProp(props, 'objectFit'));
  if (objectFit) {
    style.objectFit = objectFit as CSSProperties['objectFit'];
  }
  const overflow = normalizeCssString(readStyleProp(props, 'overflow'));
  if (overflow) {
    style.overflow = overflow as CSSProperties['overflow'];
  }
  const whiteSpace = normalizeCssString(readStyleProp(props, 'whiteSpace'));
  if (whiteSpace) {
    style.whiteSpace = whiteSpace as CSSProperties['whiteSpace'];
  }
  const textOverflow = normalizeCssString(readStyleProp(props, 'textOverflow'));
  if (textOverflow) {
    style.textOverflow = textOverflow as CSSProperties['textOverflow'];
  }
  const gridTemplateColumns = normalizeCssString(readStyleProp(props, 'gridTemplateColumns'));
  if (gridTemplateColumns) {
    style.gridTemplateColumns = gridTemplateColumns;
  }
  const gridTemplateRows = normalizeCssString(readStyleProp(props, 'gridTemplateRows'));
  if (gridTemplateRows) {
    style.gridTemplateRows = gridTemplateRows;
  }
  const gridAutoRows = normalizeCssString(readStyleProp(props, 'gridAutoRows'));
  if (gridAutoRows) {
    style.gridAutoRows = gridAutoRows;
  }
  const gridAutoColumns = normalizeCssString(readStyleProp(props, 'gridAutoColumns'));
  if (gridAutoColumns) {
    style.gridAutoColumns = gridAutoColumns;
  }
  const gridAutoFlow = normalizeCssString(readStyleProp(props, 'gridAutoFlow'));
  if (gridAutoFlow) {
    style.gridAutoFlow = gridAutoFlow as CSSProperties['gridAutoFlow'];
  }
  const placeItems = normalizeCssString(readStyleProp(props, 'placeItems'));
  if (placeItems) {
    style.placeItems = placeItems;
  }
  const placeContent = normalizeCssString(readStyleProp(props, 'placeContent'));
  if (placeContent) {
    style.placeContent = placeContent;
  }
  const justifyItems = normalizeCssString(readStyleProp(props, 'justifyItems'));
  if (justifyItems) {
    style.justifyItems = justifyItems;
  }
  const alignSelf = normalizeCssString(readStyleProp(props, 'alignSelf'));
  if (alignSelf) {
    style.alignSelf = alignSelf as CSSProperties['alignSelf'];
  }
  const zIndex = normalizeCssNumber(readStyleProp(props, 'zIndex'));
  if (zIndex !== undefined) {
    style.zIndex = zIndex;
  }
  const position = normalizeCssString(readStyleProp(props, 'position'));
  if (position) {
    style.position = position as CSSProperties['position'];
  }
  const top = normalizeCssSize(readStyleProp(props, 'top'));
  if (top) {
    style.top = top;
  }
  const right = normalizeCssSize(readStyleProp(props, 'right'));
  if (right) {
    style.right = right;
  }
  const bottom = normalizeCssSize(readStyleProp(props, 'bottom'));
  if (bottom) {
    style.bottom = bottom;
  }
  const left = normalizeCssSize(readStyleProp(props, 'left'));
  if (left) {
    style.left = left;
  }
  const aspectRatio = normalizeCssString(readStyleProp(props, 'aspectRatio'));
  if (aspectRatio) {
    style.aspectRatio = aspectRatio;
  }
  const filter = normalizeCssString(readStyleProp(props, 'filter'));
  if (filter) {
    style.filter = filter;
  }
  const backdropFilter = normalizeCssString(readStyleProp(props, 'backdropFilter'));
  if (backdropFilter) {
    style.backdropFilter = backdropFilter;
  }

  if (options?.allowFont) {
    const fontValue = readStyleProp(props, 'font') ?? readStyleProp(props, 'fontFamily');
    if (typeof fontValue === 'string' && fontValue.trim().length > 0) {
      style.fontFamily = fontValue.trim();
    }
  }

  applySemanticProps(style, props);

  return Object.keys(style).length > 0 ? style : undefined;
}

function buildStyleAttrs(
  props: Record<string, A2UIValueType>,
  options?: { allowFont?: boolean }
): Record<string, CSSProperties | string> {
  const style = buildStyleFromProps(props, options);
  const attrs: Record<string, CSSProperties | string> = style ? { style } : {};
  const backgroundColor = normalizeCssString(readStyleProp(props, 'backgroundColor'));
  const background = normalizeCssString(readStyleProp(props, 'background'));
  const backgroundImage = normalizeCssString(readStyleProp(props, 'backgroundImage'));
  const candidate = backgroundColor ?? background ?? backgroundImage;
  if (candidate && isDarkColor(candidate)) {
    attrs['data-a2ui-bg'] = 'dark';
  }
  return attrs;
}

function normalizeClassValue(value: A2UIValueType): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (Array.isArray(value)) {
    const parts = value
      .flatMap((item) => (typeof item === 'string' ? [item] : []))
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
    return parts.length > 0 ? parts.join(' ') : undefined;
  }
  return undefined;
}

function getClassProp(props: Record<string, A2UIValueType>): string | undefined {
  const raw = props.class ?? props.className;
  return normalizeClassValue(raw);
}

const PRESET_CLASSES: Record<string, Record<string, string>> = {
  container: {
    'palette/dusk': 'a2ui-preset-palette-dusk',
    'palette/ocean': 'a2ui-preset-palette-ocean',
    'palette/forest': 'a2ui-preset-palette-forest',
    'palette/sunrise': 'a2ui-preset-palette-sunrise',
    'palette/neon': 'a2ui-preset-palette-neon',
    'palette/mono': 'a2ui-preset-palette-mono'
  },
  card: {
    surface: 'a2ui-preset-card-surface',
    soft: 'a2ui-preset-card-soft',
    glass: 'a2ui-preset-card-glass'
  },
  statcard: {
    soft: 'a2ui-preset-stat-soft',
    solid: 'a2ui-preset-stat-solid'
  },
  button: {
    primary: 'a2ui-preset-button-primary',
    secondary: 'a2ui-preset-button-secondary',
    ghost: 'a2ui-preset-button-ghost'
  }
};

function getPresetClass(
  type: string,
  props: Record<string, A2UIValueType>
): string | undefined {
  const preset = props.preset;
  if (typeof preset !== 'string' || !preset.trim()) {
    return undefined;
  }
  const map = PRESET_CLASSES[type.toLowerCase()];
  if (!map) {
    return undefined;
  }
  return map[preset.trim().toLowerCase()];
}

function buildClassName(
  base: string | Array<string | null | false | undefined>,
  props: Record<string, A2UIValueType>,
  presetClass?: string
): string {
  const baseValue = Array.isArray(base) ? base.filter(Boolean).join(' ') : base;
  const extra = getClassProp(props);
  return [baseValue, presetClass, extra].filter(Boolean).join(' ');
}

export function registerDefaultComponents(): void {
  const tabsState = new Map<string, number>();

  const TabsComponent = defineComponent({
    name: 'A2UITabs',
    props: {
      children: {
        type: Array as () => string[],
        required: true
      },
      componentId: {
        type: String,
        required: false
      },
      labels: {
        type: Array as () => string[],
        required: false
      },
      renderChildren: {
        type: Function as () => ((childIds: string[]) => ReturnType<typeof h>[]),
        required: false
      }
    },
    setup(props) {
      const cacheKey = typeof props.componentId === 'string' && props.componentId
        ? props.componentId
        : 'tabs';
      const activeIndex = ref(tabsState.get(cacheKey) ?? 0);
      return () => {
        const labels = Array.isArray(props.labels) && props.labels.length > 0
          ? props.labels
          : props.children.map((_, index) => `Tab ${index + 1}`);
        const maxIndex = Math.max(0, props.children.length - 1);
        const safeIndex = Math.min(activeIndex.value, maxIndex);
        if (safeIndex !== activeIndex.value) {
          activeIndex.value = safeIndex;
        }
        const activeChild = props.children[safeIndex];
        const panelNodes = props.renderChildren && activeChild ? props.renderChildren([activeChild]) : [];
        return h('div', { class: 'a2ui-tabs-container' }, [
          h(
            'div',
            { class: 'a2ui-tabs' },
            labels.map((label, index) => {
              const className =
                index === safeIndex ? 'a2ui-tab-item a2ui-tab-item-active' : 'a2ui-tab-item';
              return h(
                'button',
                {
                  class: className,
                  type: 'button',
                  'aria-selected': index === safeIndex,
                  onClick: () => {
                    activeIndex.value = index;
                    tabsState.set(cacheKey, index);
                  }
                },
                String(label)
              );
            })
          ),
          h('div', { class: 'a2ui-tab-panel', key: `panel-${safeIndex}` }, panelNodes)
        ]);
      };
    }
  });

  Catalog.register({
    type: 'text',
    componentBuilder: (props, context) => {
      const childNodes = resolveChildNodes(props, context);
      const content = props.content ?? props.text ?? '';
      const raw = String(content);
      let className = 'a2ui-text';
      let text = raw;
      if (raw.startsWith('### ')) {
        className = 'a2ui-text a2ui-text-h3';
        text = raw.slice(4);
      } else if (raw.startsWith('## ')) {
        className = 'a2ui-text a2ui-text-h2';
        text = raw.slice(3);
      } else if (raw.startsWith('# ')) {
        className = 'a2ui-text a2ui-text-h1';
        text = raw.slice(2);
      }
      return h(
        'span',
        { class: buildClassName(className, props), ...buildStyleAttrs(props, { allowFont: true }) },
        childNodes ?? text
      );
    }
  });

  Catalog.register({
    type: 'container',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const childNodes = resolveChildNodes(props, context);
      return h(
        'div',
        {
          class: buildClassName('a2ui-container', props, getPresetClass('container', props)),
          ...buildDataAttrs(props, ['direction', 'justifyContent', 'alignItems', 'space']),
          ...buildStyleAttrs(props)
        },
        childNodes ?? (context.renderChildren ? context.renderChildren(children) : [])
      );
    }
  });

  Catalog.register({
    type: 'row',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const childNodes = resolveChildNodes(props, context);
      const forceColumn = Boolean((props as Record<string, A2UIValueType>).__forceColumn);
      const className = forceColumn ? 'a2ui-column' : 'a2ui-row';
      return h(
        'div',
        {
          class: buildClassName(className, props),
          ...buildDataAttrs(props, ['justifyContent', 'alignItems', 'space']),
          ...buildStyleAttrs(props)
        },
        childNodes ?? (context.renderChildren ? context.renderChildren(children) : [])
      );
    }
  });

  Catalog.register({
    type: 'column',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const childNodes = resolveChildNodes(props, context);
      return h(
        'div',
        {
          class: buildClassName('a2ui-column', props),
          ...buildDataAttrs(props, ['justifyContent', 'alignItems', 'space']),
          ...buildStyleAttrs(props)
        },
        childNodes ?? (context.renderChildren ? context.renderChildren(children) : [])
      );
    }
  });

  Catalog.register({
    type: 'button',
    componentBuilder: (props, context) => {
      const text = props.text ?? 'Button';
      const childNodes = resolveChildNodes(props, context);
      const eventId = 'a2ui.click';
      const variant = typeof props.variant === 'string' ? props.variant : '';
      const className = [
        'a2ui-button',
        variant === 'secondary' ? 'a2ui-button-secondary' : null,
        variant === 'link' ? 'a2ui-button-link' : null
      ]
        .filter(Boolean)
        .join(' ');
      return h(
        'button',
        {
          class: buildClassName(className, props, getPresetClass('button', props)),
          ...buildStyleAttrs(props),
          onClick: () => {
            if (context.onEvent) {
              const payload: Record<string, A2UIValueType> = {
                ...(props as Record<string, A2UIValueType>),
                component: 'button',
                label: typeof text === 'string' ? text : String(text)
              };
              context.onEvent(eventId, payload);
            }
          }
        },
        childNodes ?? String(text)
      );
    }
  });

  Catalog.register({
    type: 'title',
    componentBuilder: (props, context) => {
      const childNodes = resolveChildNodes(props, context);
      const content = props.content ?? props.text ?? '';
      return h(
        'h2',
        { class: buildClassName('a2ui-title', props), ...buildStyleAttrs(props) },
        childNodes ?? String(content)
      );
    }
  });

  Catalog.register({
    type: 'subtitle',
    componentBuilder: (props, context) => {
      const childNodes = resolveChildNodes(props, context);
      const content = props.content ?? props.text ?? '';
      return h(
        'div',
        { class: buildClassName('a2ui-subtitle', props), ...buildStyleAttrs(props) },
        childNodes ?? String(content)
      );
    }
  });

  Catalog.register({
    type: 'card',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const childNodes = resolveChildNodes(props, context);
      return h(
        'div',
        {
          class: buildClassName('a2ui-card', props, getPresetClass('card', props)),
          ...buildDataAttrs(props, ['variant']),
          ...buildStyleAttrs(props)
        },
        childNodes ?? (context.renderChildren ? context.renderChildren(children) : [])
      );
    }
  });

  Catalog.register({
    type: 'hero',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const childNodes = resolveChildNodes(props, context);
      return h(
        'section',
        { class: buildClassName('a2ui-hero', props), ...buildStyleAttrs(props) },
        childNodes ?? (context.renderChildren ? context.renderChildren(children) : [])
      );
    }
  });

  Catalog.register({
    type: 'stats-row',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const childNodes = resolveChildNodes(props, context);
      return h(
        'div',
        { class: buildClassName('a2ui-stats-row', props), ...buildStyleAttrs(props) },
        childNodes ?? (context.renderChildren ? context.renderChildren(children) : [])
      );
    }
  });

  Catalog.register({
    type: 'feature-list',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const childNodes = resolveChildNodes(props, context);
      return h(
        'div',
        { class: buildClassName('a2ui-feature-list', props), ...buildStyleAttrs(props) },
        childNodes ?? (context.renderChildren ? context.renderChildren(children) : [])
      );
    }
  });

  Catalog.register({
    type: 'stepper',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const childNodes = resolveChildNodes(props, context);
      return h(
        'ol',
        { class: buildClassName('a2ui-stepper', props), ...buildStyleAttrs(props) },
        childNodes ?? (context.renderChildren ? context.renderChildren(children) : [])
      );
    }
  });

  Catalog.register({
    type: 'timeline',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const childNodes = resolveChildNodes(props, context);
      return h(
        'div',
        { class: buildClassName('a2ui-timeline', props), ...buildStyleAttrs(props) },
        childNodes ?? (context.renderChildren ? context.renderChildren(children) : [])
      );
    }
  });

  Catalog.register({
    type: 'pricing-card',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const childNodes = resolveChildNodes(props, context);
      return h(
        'article',
        { class: buildClassName('a2ui-pricing-card', props), ...buildStyleAttrs(props) },
        childNodes ?? (context.renderChildren ? context.renderChildren(children) : [])
      );
    }
  });

  Catalog.register({
    type: 'gallery',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const childNodes = resolveChildNodes(props, context);
      return h(
        'div',
        { class: buildClassName('a2ui-gallery', props), ...buildStyleAttrs(props) },
        childNodes ?? (context.renderChildren ? context.renderChildren(children) : [])
      );
    }
  });

  Catalog.register({
    type: 'carousel',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const childNodes = resolveChildNodes(props, context);
      return h(
        'div',
        { class: buildClassName('a2ui-carousel', props), ...buildStyleAttrs(props) },
        childNodes ?? (context.renderChildren ? context.renderChildren(children) : [])
      );
    }
  });

  Catalog.register({
    type: 'chip-filter',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const childNodes = resolveChildNodes(props, context);
      return h(
        'div',
        { class: buildClassName('a2ui-chip-filter', props), ...buildStyleAttrs(props) },
        childNodes ?? (context.renderChildren ? context.renderChildren(children) : [])
      );
    }
  });

  Catalog.register({
    type: 'cta-band',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const childNodes = resolveChildNodes(props, context);
      return h(
        'section',
        { class: buildClassName('a2ui-cta-band', props), ...buildStyleAttrs(props) },
        childNodes ?? (context.renderChildren ? context.renderChildren(children) : [])
      );
    }
  });

  Catalog.register({
    type: 'divider',
    componentBuilder: (props, context) => {
      const childNodes = resolveChildNodes(props, context);
      if (childNodes && childNodes.length > 0) {
        return h(
          'div',
          { class: buildClassName('a2ui-divider', props), ...buildStyleAttrs(props) },
          childNodes
        );
      }
      return h('hr', { class: buildClassName('a2ui-divider', props), ...buildStyleAttrs(props) });
    }
  });

  Catalog.register({
    type: 'checkbox',
    componentBuilder: (props, context) => {
      const eventId = typeof props.onPress === 'string' ? props.onPress : undefined;
      const checked = Boolean(props.checked ?? props.value);
      const childNodes = resolveChildNodes(props, context);
      const label = String(props.text ?? '');
      return h('label', { class: buildClassName('a2ui-checkbox', props), ...buildStyleAttrs(props) }, [
        h('input', {
          type: 'checkbox',
          checked,
          onChange: (event: Event) => {
            if (eventId && context.onEvent) {
              const target = event.target as HTMLInputElement;
              context.onEvent(eventId, target.checked);
            }
          }
        }),
        childNodes && childNodes.length > 0 ? childNodes : h('span', { class: 'a2ui-checkbox-label' }, label)
      ]);
    }
  });

  Catalog.register({
    type: 'slider',
    componentBuilder: (props, context) => {
      const eventId = typeof props.onPress === 'string' ? props.onPress : undefined;
      const value = props.value ?? 0;
      return h('input', {
        class: buildClassName('a2ui-slider', props),
        type: 'range',
        ...buildStyleAttrs(props),
        value: Number(value),
        onInput: (event: Event) => {
          if (eventId && context.onEvent) {
            const target = event.target as HTMLInputElement;
            context.onEvent(eventId, Number(target.value));
          }
        }
      });
    }
  });

  Catalog.register({
    type: 'tabs',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const labels = Array.isArray(props.labels) ? props.labels.map((label) => String(label)) : undefined;
      return h(TabsComponent, {
        children,
        labels,
        renderChildren: context.renderChildren,
        class: getClassProp(props),
        ...buildStyleAttrs(props)
      });
    }
  });

  Catalog.register({
    type: 'list',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const childNodes = resolveChildNodes(props, context);
      return h(
        'ul',
        { class: buildClassName('a2ui-list', props), ...buildStyleAttrs(props) },
        childNodes
          ? childNodes.map((node) => h('li', { class: 'a2ui-list-item' }, node))
          : context.renderChildren
            ? context.renderChildren(children).map((node) => h('li', { class: 'a2ui-list-item' }, node))
            : []
      );
    }
  });

  Catalog.register({
    type: 'image',
    componentBuilder: (props, context) => {
      const src = (props.src ?? props.url ?? props.source ?? '') as string;
      const alt = (props.alt ?? props.text ?? '') as string;
      const childNodes = resolveChildNodes(props, context);
      return h(
        'img',
        { class: buildClassName('a2ui-image', props), src, alt, ...buildStyleAttrs(props) },
        childNodes ?? []
      );
    }
  });

  Catalog.register({
    type: 'icon',
    componentBuilder: (props, context) => {
      const content = props.name ?? props.text ?? '';
      const childNodes = resolveChildNodes(props, context);
      return h(
        'span',
        { class: buildClassName('a2ui-icon', props), ...buildStyleAttrs(props) },
        childNodes ?? renderIconContent(content)
      );
    }
  });

  Catalog.register({
    type: 'iconbutton',
    componentBuilder: (props, context) => {
      const label = props.label ?? props.text ?? props.name ?? '';
      const icon = props.icon ?? props.text ?? props.name ?? '';
      const size = typeof props.size === 'string' ? props.size : undefined;
      const childNodes = resolveChildNodes(props, context);
      const eventId = 'a2ui.click';
      return h(
        'button',
        {
          class: buildClassName('a2ui-icon-button', props),
          type: 'button',
          'data-size': size,
          ...buildStyleAttrs(props),
          onClick: () => {
            if (context.onEvent) {
              context.onEvent(eventId, {
                component: 'iconbutton',
                label: typeof label === 'string' ? label : String(label),
                icon: typeof icon === 'string' ? icon : String(icon)
              });
            }
          }
        },
        childNodes ?? [h('span', { class: 'a2ui-icon-button-icon' }, renderIconContent(icon))]
      );
    }
  });

  Catalog.register({
    type: 'pill',
    componentBuilder: (props, context) => {
      const content = props.text ?? props.label ?? '';
      const childNodes = resolveChildNodes(props, context);
      return h(
        'span',
        { class: buildClassName('a2ui-pill', props), ...buildStyleAttrs(props) },
        childNodes ?? String(content)
      );
    }
  });

  Catalog.register({
    type: 'statcard',
    componentBuilder: (props, context) => {
      const label = props.label ?? props.title ?? '';
      const value = props.value ?? props.text ?? '';
      const description = props.description ?? props.subtitle ?? '';
      const eventId = 'a2ui.click';
      const childNodes = resolveChildNodes(props, context);
      return h(
        'button',
        {
          class: buildClassName('a2ui-stat-card', props, getPresetClass('statcard', props)),
          type: 'button',
          ...buildStyleAttrs(props),
          onClick: () => {
            if (context.onEvent) {
              context.onEvent(eventId, {
                component: 'statcard',
                label: typeof label === 'string' ? label : String(label),
                value: typeof value === 'string' ? value : String(value)
              });
            }
          }
        },
        childNodes ?? [
          h('span', { class: 'a2ui-stat-label' }, String(label)),
          h('strong', { class: 'a2ui-stat-value' }, String(value)),
          description ? h('span', { class: 'a2ui-stat-desc' }, String(description)) : null
        ]
      );
    }
  });

  Catalog.register({
    type: 'quotecard',
    componentBuilder: (props, context) => {
      const quote = props.text ?? props.quote ?? '';
      const author = props.author ?? props.source ?? '';
      const childNodes = resolveChildNodes(props, context);
      return h(
        'article',
        { class: buildClassName('a2ui-quote-card', props), ...buildStyleAttrs(props) },
        childNodes ?? [
          h('p', { class: 'a2ui-quote-text' }, String(quote)),
          author ? h('span', { class: 'a2ui-quote-author' }, String(author)) : null
        ]
      );
    }
  });

  Catalog.register({
    type: 'textfield',
    componentBuilder: (props, context) => {
      const eventId = typeof props.onPress === 'string' ? props.onPress : undefined;
      const value = props.value ?? props.text ?? '';
      const childNodes = resolveChildNodes(props, context);
      return h(
        'input',
        {
          class: 'a2ui-textfield',
          type: 'text',
          ...buildStyleAttrs(props),
          value: String(value),
          placeholder: String(props.placeholder ?? ''),
          onInput: (event: Event) => {
            if (eventId && context.onEvent) {
              const target = event.target as HTMLInputElement;
              context.onEvent(eventId, target.value);
            }
          }
        },
        childNodes ?? []
      );
    }
  });

  Catalog.register({
    type: 'metadata',
    componentBuilder: (props, context) => {
      const childNodes = resolveChildNodes(props, context);
      return h(
        'div',
        { class: buildClassName('a2ui-metadata', props), ...buildDataAttrs(props, Object.keys(props)), ...buildStyleAttrs(props) },
        childNodes ?? []
      );
    }
  });

  const ChoiceGroup = defineComponent({
    name: 'A2UIChoiceGroup',
    props: {
      title: {
        type: String,
        required: false
      },
      items: {
        type: Array as () => Array<Record<string, A2UIValueType>>,
        required: false
      },
      options: {
        type: Array as () => A2UIValueType[],
        required: false
      },
      selected: {
        type: [String, Array] as () => string | string[],
        required: false
      },
      multiple: {
        type: Boolean,
        required: false
      },
      submitText: {
        type: String,
        required: false
      },
      onChange: {
        type: Function as () => ((value: string) => void),
        required: false
      },
      onSubmit: {
        type: Function as () => ((value: string | string[]) => void),
        required: false
      }
    },
    setup(props) {
      const isMultiple = Boolean(props.multiple);
      const initialSelected = props.selected;
      const current = ref<string | string[]>(
        isMultiple
          ? Array.isArray(initialSelected)
            ? initialSelected.map((item) => String(item))
            : typeof initialSelected === 'string' && initialSelected.trim().length > 0
              ? [initialSelected]
              : []
          : typeof initialSelected === 'string'
            ? initialSelected
            : ''
      );
      const update = (value: string) => {
        if (isMultiple) {
          const next = new Set(Array.isArray(current.value) ? current.value : []);
          if (next.has(value)) {
            next.delete(value);
          } else {
            next.add(value);
          }
          current.value = Array.from(next);
        } else {
          current.value = value;
        }
        if (props.onChange) {
          props.onChange(value);
        }
      };
      const submit = () => {
        if (props.onSubmit) {
          props.onSubmit(current.value);
        }
      };
      return () =>
        h('div', { class: 'a2ui-choicegroup' }, [
          props.title ? h('div', { class: 'a2ui-choice-title' }, String(props.title)) : null,
          h(
            'div',
            { class: 'a2ui-choice-list' },
            (props.items ?? []).map((item) => {
              const label = String(item.label ?? item.title ?? item.text ?? item.name ?? item.value ?? '');
              const value = String(item.value ?? label);
              const isSelected = isMultiple
                ? Array.isArray(current.value) && current.value.includes(value)
                : current.value === value;
              return h(
                'button',
                {
                  class: isSelected
                    ? 'a2ui-choice-item a2ui-choice-item-active'
                    : 'a2ui-choice-item',
                  type: 'button',
                  onClick: () => update(value)
                },
                [
                  h('span', { class: 'a2ui-choice-label' }, label),
                  h('span', { class: isSelected ? 'a2ui-choice-dot a2ui-choice-dot-active' : 'a2ui-choice-dot' })
                ]
              );
            })
          ),
          h(
            'div',
            { class: 'a2ui-choice-actions' },
            h(
              'button',
              { class: 'a2ui-button', type: 'button', onClick: submit },
              String(props.submitText ?? '提交')
            )
          )
        ]);
    }
  });

  Catalog.register({
    type: 'choicegroup',
    componentBuilder: (props, context) => {
      const items = Array.isArray(props.items)
        ? (props.items as Array<Record<string, A2UIValueType>>)
        : Array.isArray(props.options)
          ? (props.options as A2UIValueType[])
            .map((option) => {
              if (typeof option === 'string' || typeof option === 'number') {
                const label = String(option);
                return { label, value: label };
              }
              if (option && typeof option === 'object' && !Array.isArray(option)) {
                return option as Record<string, A2UIValueType>;
              }
              return null;
            })
            .filter((item): item is Record<string, A2UIValueType> => !!item)
          : [];
      const onSubmit = typeof props.onPress === 'string'
        ? (value: string | string[]) => {
            if (context.onEvent) {
              const selection = Array.isArray(value) ? value : [value];
              const labels = selection
                .map((item) => String(item))
                .filter((item) => item.length > 0);
              context.onEvent(props.onPress as string, {
                component: 'choicegroup',
                title: props.title ?? '',
                multiple: Boolean(props.multiple),
                selected: value,
                labels
              });
            }
          }
        : undefined;

      return h(ChoiceGroup, {
        title: typeof props.title === 'string' ? props.title : undefined,
        items,
        options: props.options,
        selected: props.selected as string | string[] | undefined,
        multiple: Boolean(props.multiple),
        submitText: typeof props.submitText === 'string' ? props.submitText : undefined,
        onSubmit,
        class: getClassProp(props),
        ...buildStyleAttrs(props)
      });
    }
  });
}
