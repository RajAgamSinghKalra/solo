import { DEFAULT_WIDGETS } from '@shared/constants/defaults';
import { useLayoutStore } from './layoutStore';

function cloneDefaults() {
  return DEFAULT_WIDGETS.map((widget) => ({
    ...widget,
    position: { ...widget.position },
    config: { ...widget.config },
  }));
}

describe('useLayoutStore', () => {
  beforeEach(() => {
    useLayoutStore.getState().hydrateLayout(cloneDefaults(), null);
  });

  it('applies grid positions and increments layout version when changed', () => {
    const questBoard = useLayoutStore
      .getState()
      .widgets.find((widget) => widget.id === 'quest-board');
    expect(questBoard).toBeDefined();

    useLayoutStore.getState().applyGridLayout([{ i: 'quest-board', x: 1, y: 1, w: 6, h: 4 }]);

    const updatedQuestBoard = useLayoutStore
      .getState()
      .widgets.find((widget) => widget.id === 'quest-board');

    expect(updatedQuestBoard?.position).toEqual({ x: 1, y: 1, w: 6, h: 4 });
    expect(useLayoutStore.getState().layoutVersion).toBe(1);
  });

  it('does not increment layout version when applying unchanged positions', () => {
    const initialLayoutVersion = useLayoutStore.getState().layoutVersion;
    const currentQuestBoard = useLayoutStore
      .getState()
      .widgets.find((widget) => widget.id === 'quest-board');

    useLayoutStore.getState().applyGridLayout([
      {
        i: 'quest-board',
        x: currentQuestBoard?.position.x ?? 0,
        y: currentQuestBoard?.position.y ?? 0,
        w: currentQuestBoard?.position.w ?? 1,
        h: currentQuestBoard?.position.h ?? 1,
      },
    ]);

    expect(useLayoutStore.getState().layoutVersion).toBe(initialLayoutVersion);
  });

  it('toggles and explicitly sets widget enabled state', () => {
    const initialWidget = useLayoutStore
      .getState()
      .widgets.find((widget) => widget.id === 'system-log');
    expect(initialWidget?.enabled).toBe(false);

    useLayoutStore.getState().toggleWidget('system-log');
    expect(
      useLayoutStore.getState().widgets.find((widget) => widget.id === 'system-log')?.enabled
    ).toBe(true);

    const versionAfterToggle = useLayoutStore.getState().layoutVersion;
    useLayoutStore.getState().setWidgetEnabled('system-log', true);
    expect(useLayoutStore.getState().layoutVersion).toBe(versionAfterToggle);

    useLayoutStore.getState().setWidgetEnabled('system-log', false);
    expect(
      useLayoutStore.getState().widgets.find((widget) => widget.id === 'system-log')?.enabled
    ).toBe(false);
    expect(useLayoutStore.getState().layoutVersion).toBe(versionAfterToggle + 1);
  });

  it('resets widgets to default layout', () => {
    useLayoutStore.getState().toggleWidget('system-log');
    expect(
      useLayoutStore.getState().widgets.find((widget) => widget.id === 'system-log')?.enabled
    ).toBe(true);

    useLayoutStore.getState().resetLayout();

    const resetWidget = useLayoutStore
      .getState()
      .widgets.find((widget) => widget.id === 'system-log');
    expect(resetWidget?.enabled).toBe(false);
  });
});
