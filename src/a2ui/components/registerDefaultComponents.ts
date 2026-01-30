import { defineComponent, h, ref } from 'vue';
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

export function registerDefaultComponents(): void {
  const gradientOptions = [
    'linear-gradient(135deg, #c7d2fe 0%, #fbcfe8 100%)',
    'linear-gradient(135deg, #bae6fd 0%, #c4b5fd 100%)',
    'linear-gradient(135deg, #bbf7d0 0%, #fef9c3 100%)',
    'linear-gradient(135deg, #fde68a 0%, #fda4af 100%)',
    'linear-gradient(135deg, #fecaca 0%, #d8b4fe 100%)',
    'linear-gradient(135deg, #bfdbfe 0%, #a7f3d0 100%)'
  ];

  const pickGradient = (label: string): string => {
    let hash = 0;
    for (let i = 0; i < label.length; i += 1) {
      hash = (hash * 31 + label.charCodeAt(i)) % gradientOptions.length;
    }
    return gradientOptions[hash] ?? gradientOptions[0];
  };

  const TabsComponent = defineComponent({
    name: 'A2UITabs',
    props: {
      children: {
        type: Array as () => string[],
        required: true
      },
      renderChildren: {
        type: Function as () => ((childIds: string[]) => ReturnType<typeof h>[]),
        required: false
      }
    },
    setup(props) {
      const activeIndex = ref(0);
      return () =>
        h(
          'div',
          { class: 'a2ui-tabs' },
          props.children.map((childId, index) => {
            const nodes = props.renderChildren ? props.renderChildren([childId]) : [];
            const className =
              index === activeIndex.value ? 'a2ui-tab-item a2ui-tab-item-active' : 'a2ui-tab-item';
            return h(
              'button',
              {
                class: className,
                type: 'button',
                onClick: () => {
                  activeIndex.value = index;
                }
              },
              nodes
            );
          })
        );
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
      return h('span', { class: className }, text);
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
          ...buildDataAttrs(props, ['direction', 'justifyContent', 'alignItems', 'space'])
        },
        context.renderChildren ? context.renderChildren(children) : []
      );
    }
  });

  Catalog.register({
    type: 'row',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      return h(
        'div',
        {
          class: 'a2ui-row',
          ...buildDataAttrs(props, ['justifyContent', 'alignItems', 'space'])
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
          ...buildDataAttrs(props, ['justifyContent', 'alignItems', 'space'])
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
      return h(
        'button',
        {
          class: 'a2ui-button',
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
      return h('h2', { class: 'a2ui-title' }, String(content));
    }
  });

  Catalog.register({
    type: 'subtitle',
    componentBuilder: (props) => {
      const content = props.content ?? props.text ?? '';
      return h('div', { class: 'a2ui-subtitle' }, String(content));
    }
  });

  Catalog.register({
    type: 'card',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      return h(
        'div',
        { class: 'a2ui-card', ...buildDataAttrs(props, ['variant']) },
        context.renderChildren ? context.renderChildren(children) : []
      );
    }
  });

  Catalog.register({
    type: 'divider',
    componentBuilder: () => h('hr', { class: 'a2ui-divider' })
  });

  Catalog.register({
    type: 'checkbox',
    componentBuilder: (props, context) => {
      const eventId = typeof props.onPress === 'string' ? props.onPress : undefined;
      const checked = Boolean(props.checked ?? props.value);
      return h('label', { class: 'a2ui-checkbox' }, [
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
      return h(TabsComponent, {
        children,
        renderChildren: context.renderChildren
      });
    }
  });

  Catalog.register({
    type: 'list',
    componentBuilder: (props, context) => {
      const children = asChildIds(props.children);
      return h(
        'ul',
        { class: 'a2ui-list' },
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
      return h('img', { class: 'a2ui-image', src, alt });
    }
  });

  Catalog.register({
    type: 'icon',
    componentBuilder: (props) => {
      const content = props.name ?? props.text ?? '';
      return h('span', { class: 'a2ui-icon' }, String(content));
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
    componentBuilder: (props) => h('div', { class: 'a2ui-metadata', ...buildDataAttrs(props, Object.keys(props)) })
  });

  Catalog.register({
    type: 'maincard',
    componentBuilder: (props, context) => {
      // Usage: see COMPONENT_USAGE.md (maincard section).
      const title = props.title ?? props.text ?? '';
      const items = Array.isArray(props.items) ? (props.items as Array<Record<string, A2UIValueType>>) : [];
      const childIds = context.renderChildren ? asChildIds(props.children) : [];

      const itemNodes = childIds.length > 0 && context.renderChildren
        ? context.renderChildren(childIds)
        : items.map((item) => {
            const label = String(item.title ?? item.label ?? item.text ?? '');
            const description = String(item.description ?? item.desc ?? '');
            const reason = item.reason ?? item.note ?? '';
            const onPress = typeof item.onPress === 'string' ? item.onPress : undefined;
            const showArrow = Boolean(item.showArrow ?? onPress);

            return h(
              'div',
              {
                class: ['a2ui-maincard-item', !reason ? 'a2ui-maincard-item-noreason' : '']
              },
              [
                h('div', { class: 'a2ui-maincard-item-content' }, [
                  h('div', { class: 'a2ui-maincard-item-header' }, [
                    h('span', { class: 'a2ui-maincard-item-title' }, label),
                    showArrow ? h('span', { class: 'a2ui-maincard-chevron' }) : null
                  ]),
                  description ? h('div', { class: 'a2ui-maincard-item-desc' }, description) : null,
                  reason ? h('div', { class: 'a2ui-maincard-item-reason' }, String(reason)) : null
                ])
              ]
            );
          });

      return h('div', { class: 'a2ui-maincard' }, [
        title ? h('div', { class: 'a2ui-maincard-title' }, String(title)) : null,
        h('div', { class: 'a2ui-maincard-items' }, itemNodes)
      ]);
    }
  });

  Catalog.register({
    type: 'maincard-item',
    componentBuilder: (props, context) => {
      const label = String(props.title ?? props.label ?? props.text ?? '');
      const description = String(props.description ?? props.desc ?? '');
      const reason = props.reason ?? props.note ?? '';
      const onPress = typeof props.onPress === 'string' ? props.onPress : undefined;
      const showArrow = Boolean(props.showArrow ?? onPress);
      const childIds = context.renderChildren ? asChildIds(props.children) : [];

      const content = childIds.length > 0 && context.renderChildren
        ? context.renderChildren(childIds)
        : [
            h('div', { class: 'a2ui-maincard-item-header' }, [
              h('span', { class: 'a2ui-maincard-item-title' }, label),
              showArrow ? h('span', { class: 'a2ui-maincard-chevron' }) : null
            ]),
            description ? h('div', { class: 'a2ui-maincard-item-desc' }, description) : null,
            reason ? h('div', { class: 'a2ui-maincard-item-reason' }, String(reason)) : null
          ];

      return h(
        'div',
        { class: ['a2ui-maincard-item', !reason ? 'a2ui-maincard-item-noreason' : ''] },
        [h('div', { class: 'a2ui-maincard-item-content' }, content)]
      );
    }
  });

  Catalog.register({
    type: 'recommendgrid',
    componentBuilder: (props, context) => {
      const childIds = context.renderChildren ? asChildIds(props.children) : [];
      if (childIds.length > 0 && context.renderChildren) {
        return h('div', { class: 'a2ui-recommend-grid' }, context.renderChildren(childIds));
      }

      const items = Array.isArray(props.items) ? (props.items as Array<Record<string, A2UIValueType>>) : [];
      const nodes = items.map((item) => {
        const name = String(item.name ?? item.title ?? '');
        const description = String(item.description ?? item.desc ?? '');
        const src = item.src ?? item.image ?? item.url;
        const hasImage = typeof src === 'string' && src.length > 0;
        const gradient = pickGradient(name || description || 'item');
        const label = name || description || '选项';
        const onClick = () => {
          if (!context.onEvent) {
            return;
          }
          const payload: Record<string, A2UIValueType> = {
            label,
            component: 'recommendgrid'
          };
          if (typeof item.id === 'string') {
            payload.itemId = item.id;
          }
          context.onEvent('a2ui.click', payload);
        };

        return h('div', { class: 'a2ui-recommend-item', onClick }, [
          hasImage
            ? h('img', { class: 'a2ui-recommend-image', src: String(src), alt: name })
            : h('div', { class: 'a2ui-recommend-image', style: { background: gradient } }),
          h('div', { class: 'a2ui-recommend-name' }, name),
          description ? h('div', { class: 'a2ui-recommend-desc' }, description) : null
        ]);
      });

      return h('div', { class: 'a2ui-recommend-grid' }, nodes);
    }
  });

  Catalog.register({
    type: 'grid-item',
    componentBuilder: (props, context) => {
      const childIds = context.renderChildren ? asChildIds(props.children) : [];
      if (childIds.length > 0 && context.renderChildren) {
        const label = String(props.name ?? props.title ?? props.text ?? '选项');
        const onClick = () => {
          if (!context.onEvent) {
            return;
          }
          const payload: Record<string, A2UIValueType> = {
            label,
            component: 'grid-item'
          };
          if (typeof props.sourceComponentId === 'string') {
            payload.sourceComponentId = props.sourceComponentId;
          }
          context.onEvent('a2ui.click', payload);
        };
        return h('div', { class: 'a2ui-recommend-item', onClick }, context.renderChildren(childIds));
      }

      const name = String(props.name ?? props.title ?? props.text ?? '');
      const description = String(props.description ?? props.desc ?? '');
      const src = props.src ?? props.image ?? props.url;
      const hasImage = typeof src === 'string' && src.length > 0;
      const gradient = pickGradient(name || description || 'item');
      const label = name || description || '选项';
      const onClick = () => {
        if (!context.onEvent) {
          return;
        }
        const payload: Record<string, A2UIValueType> = {
          label,
          component: 'grid-item'
        };
        if (typeof props.sourceComponentId === 'string') {
          payload.sourceComponentId = props.sourceComponentId;
        }
        context.onEvent('a2ui.click', payload);
      };

      return h('div', { class: 'a2ui-recommend-item', onClick }, [
        hasImage
          ? h('img', { class: 'a2ui-recommend-image', src: String(src), alt: name })
          : h('div', { class: 'a2ui-recommend-image', style: { background: gradient } }),
        h('div', { class: 'a2ui-recommend-name' }, name),
        description ? h('div', { class: 'a2ui-recommend-desc' }, description) : null
      ]);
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
        required: true
      },
      selected: {
        type: String,
        required: false
      },
      onChange: {
        type: Function as () => ((value: string) => void),
        required: false
      }
    },
    setup(props) {
      const current = ref(props.selected ?? '');
      const update = (value: string) => {
        current.value = value;
        if (props.onChange) {
          props.onChange(value);
        }
      };
      return () =>
        h('div', { class: 'a2ui-choicegroup' }, [
          props.title ? h('div', { class: 'a2ui-choice-title' }, String(props.title)) : null,
          h(
            'div',
            { class: 'a2ui-choice-list' },
            props.items.map((item) => {
              const label = String(item.label ?? item.title ?? item.text ?? '');
              const value = String(item.value ?? label);
              const isSelected = current.value === value;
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
          )
        ]);
    }
  });

  Catalog.register({
    type: 'choicegroup',
    componentBuilder: (props, context) => {
      const items = Array.isArray(props.items) ? (props.items as Array<Record<string, A2UIValueType>>) : [];
      const onChange = typeof props.onPress === 'string'
        ? (value: string) => {
            if (context.onEvent) {
              context.onEvent(props.onPress as string, value);
            }
          }
        : undefined;

      return h(ChoiceGroup, {
        title: typeof props.title === 'string' ? props.title : undefined,
        items,
        selected: typeof props.selected === 'string' ? props.selected : undefined,
        onChange
      });
    }
  });
}
