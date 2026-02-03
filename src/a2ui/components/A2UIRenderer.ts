import { defineComponent, h, onBeforeUnmount, ref } from 'vue';
import { SurfaceManager } from '../surfaceManager';
import type { A2UIValueType, A2UIV09Component, DataBindingContext, StreamProgress } from '../types';
import { A2UIComponent } from './A2UIComponent';

export const A2UIRenderer = defineComponent({
  name: 'A2UIRenderer',
  props: {
    surfaceId: {
      type: Number,
      required: true
    },
    initialData: {
      type: String,
      required: false
    },
    debugMissing: {
      type: Boolean,
      default: false
    },
    onEvent: {
      type: Function as () => (eventId: string, payload?: A2UIValueType) => void,
      required: false
    }
  },
  setup(props) {
    const version = ref(0);

    const updateSurfaceVersion = () => {
      version.value += 1;
    };

    const handleStreamProgress = (progress: StreamProgress) => {
      if (progress.surfaceId !== props.surfaceId) {
        return;
      }
      updateSurfaceVersion();
      if (progress.isComplete) {
        console.log(`[A2UIRenderer] streaming complete: ${progress.surfaceId}`);
      }
    };

    const parseInitialComponents = (): A2UIV09Component[] => {
      if (!props.initialData) {
        return [];
      }
      if (typeof props.initialData !== 'string') {
        console.warn('A2UIRenderer: initialData is not a string', props.initialData);
        return [];
      }
      if (props.initialData.length === 0) {
        return [];
      }
      try {
        const parsed = JSON.parse(props.initialData);
        const isV09Component = (item: A2UIV09Component): boolean => {
          return !!item && typeof item.id === 'string' && typeof item.component === 'string';
        };
        if (Array.isArray(parsed)) {
          const filtered = (parsed as A2UIV09Component[]).filter(isV09Component);
          if (filtered.length === 0) {
            console.warn('A2UIRenderer: initialData contains no valid v0.9 components');
          }
          return filtered;
        }
        if (parsed && typeof parsed === 'object' && isV09Component(parsed as A2UIV09Component)) {
          return [parsed as A2UIV09Component];
        }
        console.warn('A2UIRenderer: initialData is not a v0.9 component');
        return [];
      } catch (error) {
        console.error('A2UIRenderer: failed to parse initialData', error);
        return [];
      }
    };

    const ensureSurface = () => {
      if (!SurfaceManager.getSurface(props.surfaceId)) {
        const initialComponents = parseInitialComponents();
        SurfaceManager.createSurface(props.surfaceId, {
          components: initialComponents,
          lastUpdate: Date.now()
        });
      }
    };

    ensureSurface();
    SurfaceManager.onStreamProgress(props.surfaceId, handleStreamProgress);
    onBeforeUnmount(() => {
      SurfaceManager.removeStreamProgressCallback(props.surfaceId, handleStreamProgress);
    });

    return () => {
      const surface = SurfaceManager.getSurface(props.surfaceId);
      const rootIds = surface?.rootComponentIds ?? [];
      const dataModel = surface?.dataModel ?? {};

      const dataBindingContext: DataBindingContext = {
        dataModel,
        updateData: () => {
          console.warn('A2UIRenderer: updateData not implemented');
        }
      };

      return h('div', { class: 'a2ui-surface' }, [
        h(
          'div',
          { class: 'a2ui-view-region' },
          rootIds.map((componentId) =>
            h(A2UIComponent, {
              componentId,
              surfaceId: props.surfaceId,
              dataBindingContext,
              onEvent: props.onEvent,
              debugMissing: props.debugMissing,
              version: version.value
            })
          )
        )
      ]);
    };
  }
});

export default A2UIRenderer;
