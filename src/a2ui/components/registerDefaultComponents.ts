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
): Record<string, CSSProperties> {
  const style = buildStyleFromProps(props, options);
  return style ? { style } : {};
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
    componentBuilder: (props) => {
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
      return h('span', { class: className, ...buildStyleAttrs(props, { allowFont: true }) }, text);
    }
  });

  Catalog.register({
    type: 'container',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      return h(
        'div',
        {
          class: 'a2ui-container',
          ...buildDataAttrs(props, ['direction', 'justifyContent', 'alignItems', 'space']),
          ...buildStyleAttrs(props)
        },
        context.renderChildren ? context.renderChildren(children) : []
      );
    }
  });

  Catalog.register({
    type: 'row',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      const forceColumn = Boolean((props as Record<string, A2UIValueType>).__forceColumn);
      const className = forceColumn ? 'a2ui-column' : 'a2ui-row';
      return h(
        'div',
        {
          class: className,
          ...buildDataAttrs(props, ['justifyContent', 'alignItems', 'space']),
          ...buildStyleAttrs(props)
        },
        context.renderChildren ? context.renderChildren(children) : []
      );
    }
  });

  Catalog.register({
    type: 'column',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      return h(
        'div',
        {
          class: 'a2ui-column',
          ...buildDataAttrs(props, ['justifyContent', 'alignItems', 'space']),
          ...buildStyleAttrs(props)
        },
        context.renderChildren ? context.renderChildren(children) : []
      );
    }
  });

  Catalog.register({
    type: 'button',
    componentBuilder: (props, context) => {
      const text = props.text ?? 'Button';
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
          class: className,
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
        String(text)
      );
    }
  });

  Catalog.register({
    type: 'title',
    componentBuilder: (props) => {
      const content = props.content ?? props.text ?? '';
      return h('h2', { class: 'a2ui-title', ...buildStyleAttrs(props) }, String(content));
    }
  });

  Catalog.register({
    type: 'subtitle',
    componentBuilder: (props) => {
      const content = props.content ?? props.text ?? '';
      return h('div', { class: 'a2ui-subtitle', ...buildStyleAttrs(props) }, String(content));
    }
  });

  Catalog.register({
    type: 'card',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      return h(
        'div',
        { class: 'a2ui-card', ...buildDataAttrs(props, ['variant']), ...buildStyleAttrs(props) },
        context.renderChildren ? context.renderChildren(children) : []
      );
    }
  });

  Catalog.register({
    type: 'divider',
    componentBuilder: (props) => h('hr', { class: 'a2ui-divider', ...buildStyleAttrs(props) })
  });

  Catalog.register({
    type: 'checkbox',
    componentBuilder: (props, context) => {
      const eventId = typeof props.onPress === 'string' ? props.onPress : undefined;
      const checked = Boolean(props.checked ?? props.value);
      return h('label', { class: 'a2ui-checkbox', ...buildStyleAttrs(props) }, [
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
        h('span', { class: 'a2ui-checkbox-label' }, String(props.text ?? ''))
      ]);
    }
  });

  Catalog.register({
    type: 'slider',
    componentBuilder: (props, context) => {
      const eventId = typeof props.onPress === 'string' ? props.onPress : undefined;
      const value = props.value ?? 0;
      return h('input', {
        class: 'a2ui-slider',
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
        ...buildStyleAttrs(props)
      });
    }
  });

  Catalog.register({
    type: 'list',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      return h(
        'ul',
        { class: 'a2ui-list', ...buildStyleAttrs(props) },
        context.renderChildren
          ? context.renderChildren(children).map((node) => h('li', { class: 'a2ui-list-item' }, node))
          : []
      );
    }
  });

  Catalog.register({
    type: 'image',
    componentBuilder: (props) => {
      const src = (props.src ?? props.url ?? props.source ?? '') as string;
      const alt = (props.alt ?? props.text ?? '') as string;
      return h('img', { class: 'a2ui-image', src, alt, ...buildStyleAttrs(props) });
    }
  });

  Catalog.register({
    type: 'icon',
    componentBuilder: (props) => {
      const content = props.name ?? props.text ?? '';
      return h('span', { class: 'a2ui-icon', ...buildStyleAttrs(props) }, String(content));
    }
  });

  Catalog.register({
    type: 'iconbutton',
    componentBuilder: (props, context) => {
      const label = props.label ?? props.text ?? props.name ?? '';
      const icon = props.icon ?? props.text ?? props.name ?? '';
      const eventId = 'a2ui.click';
      return h(
        'button',
        {
          class: 'a2ui-icon-button',
          type: 'button',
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
        [h('span', { class: 'a2ui-icon-button-icon' }, String(icon))]
      );
    }
  });

  Catalog.register({
    type: 'pill',
    componentBuilder: (props) => {
      const content = props.text ?? props.label ?? '';
      return h('span', { class: 'a2ui-pill', ...buildStyleAttrs(props) }, String(content));
    }
  });

  Catalog.register({
    type: 'statcard',
    componentBuilder: (props, context) => {
      const label = props.label ?? props.title ?? '';
      const value = props.value ?? props.text ?? '';
      const eventId = 'a2ui.click';
      return h(
        'button',
        {
          class: 'a2ui-stat-card',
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
        [
          h('span', { class: 'a2ui-stat-label' }, String(label)),
          h('strong', { class: 'a2ui-stat-value' }, String(value))
        ]
      );
    }
  });

  Catalog.register({
    type: 'quotecard',
    componentBuilder: (props) => {
      const quote = props.text ?? props.quote ?? '';
      const author = props.author ?? props.source ?? '';
      return h('article', { class: 'a2ui-quote-card', ...buildStyleAttrs(props) }, [
        h('p', { class: 'a2ui-quote-text' }, String(quote)),
        author ? h('span', { class: 'a2ui-quote-author' }, String(author)) : null
      ]);
    }
  });

  Catalog.register({
    type: 'bottomnav',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      return h(
        'nav',
        { class: 'a2ui-bottom-nav', ...buildStyleAttrs(props) },
        context.renderChildren ? context.renderChildren(children) : []
      );
    }
  });

  Catalog.register({
    type: 'nav-item',
    componentBuilder: (props, context) => {
      const label = props.text ?? props.label ?? '';
      const active = Boolean(props.active);
      const eventId = 'a2ui.click';
      return h(
        'button',
        {
          class: ['a2ui-nav-item', active ? 'a2ui-nav-item-active' : ''],
          type: 'button',
          ...buildStyleAttrs(props),
          onClick: () => {
            if (context.onEvent) {
              context.onEvent(eventId, {
                component: 'nav-item',
                label: typeof label === 'string' ? label : String(label)
              });
            }
          }
        },
        [
          active ? h('span', { class: 'a2ui-nav-dot' }) : null,
          h('span', { class: 'a2ui-nav-label' }, String(label))
        ]
      );
    }
  });

  Catalog.register({
    type: 'textfield',
    componentBuilder: (props, context) => {
      const eventId = typeof props.onPress === 'string' ? props.onPress : undefined;
      const value = props.value ?? props.text ?? '';
      return h('input', {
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
      });
    }
  });

  Catalog.register({
    type: 'metadata',
    componentBuilder: (props) =>
      h('div', { class: 'a2ui-metadata', ...buildDataAttrs(props, Object.keys(props)), ...buildStyleAttrs(props) })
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
        ...buildStyleAttrs(props)
      });
    }
  });
}
