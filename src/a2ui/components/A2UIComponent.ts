import { defineComponent, h, type PropType } from 'vue';
import { Catalog } from '../catalog';
import { SurfaceManager } from '../surfaceManager';
import type { A2UIValueType, DataBindingContext } from '../types';

export const A2UIComponent = defineComponent({
  name: 'A2UIComponent',
  props: {
    componentId: {
      type: String,
      required: true
    },
    surfaceId: {
      type: Number,
      required: true
    },
    dataBindingContext: {
      type: Object as PropType<DataBindingContext>,
      required: false
    },
    onEvent: {
      type: Function as PropType<(eventId: string, payload?: A2UIValueType) => void>,
      required: false
    },
    debugMissing: {
      type: Boolean,
      required: false,
      default: false
    },
    version: {
      type: Number,
      required: true
    }
  },
  data() {
    return {
      componentType: '',
      componentData: {} as Record<string, A2UIValueType>,
      componentMissing: false
    };
  },
  watch: {
    version() {
      this.refreshComponent();
    }
  },
  mounted() {
    this.refreshComponent();
  },
  methods: {
    refreshComponent() {
      const { surfaceId, componentId } = this.$props;
      if (surfaceId === null || surfaceId === undefined || typeof surfaceId !== 'number') {
        this.componentMissing = true;
        this.componentType = '';
        this.componentData = {};
        return;
      }
      if (!componentId || typeof componentId !== 'string') {
        this.componentMissing = true;
        this.componentType = '';
        this.componentData = {};
        return;
      }

      const component = SurfaceManager.getComponentById(surfaceId, componentId);
      if (!component) {
        this.componentMissing = true;
        this.componentType = '';
        this.componentData = {};
        return;
      }

      const componentType = SurfaceManager.normalizeComponentType(component.component ?? component.type ?? '');
      if (!componentType) {
        this.componentMissing = true;
        this.componentType = '';
        this.componentData = {};
        return;
      }
      this.componentType = componentType;
      this.componentMissing = false;

      const props = SurfaceManager.getComponentProps(surfaceId, component);
      this.componentData = { ...props };
    }
  },
  render() {
    if (this.componentMissing) {
      if (this.debugMissing) {
        return h('div', { class: 'a2ui-missing' }, `组件未定义: ${this.componentId}`);
      }
      return null;
    }

    const item = Catalog.get(this.componentType);
    if (!item || !item.componentBuilder) {
      if (this.debugMissing) {
        return h('div', { class: 'a2ui-missing' }, `组件未定义: ${this.componentType}`);
      }
      return null;
    }

    const childIds = Array.isArray((this.componentData as Record<string, A2UIValueType>).children)
      ? ((this.componentData as Record<string, A2UIValueType>).children as string[])
      : [];

    const renderChildren = (ids: string[]) =>
      ids.map((id) =>
        h(A2UIComponent, {
          componentId: id,
          surfaceId: this.surfaceId,
          dataBindingContext: this.dataBindingContext,
          onEvent: this.onEvent,
          debugMissing: this.debugMissing,
          version: this.version
        })
      );

    return item.componentBuilder(this.componentData, {
      surfaceId: this.surfaceId,
      dataBindingContext: this.dataBindingContext,
      onEvent: this.onEvent,
      renderChildren
    });
  }
});

export default A2UIComponent;
