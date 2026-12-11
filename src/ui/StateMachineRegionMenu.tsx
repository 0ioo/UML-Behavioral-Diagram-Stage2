import { useLayoutEffect, useRef } from 'react';
import type { OutputAction } from '../editor/diagramOutput';
import type { ContextMenu } from '../editor/useDiagramInteraction';

interface StateMachineRegionMenuProps {
  menu: ContextMenu;
  onToggle: () => void;
  onOutput: (action: OutputAction) => void;
  onDismiss: () => void;
  outputBusy: boolean;
}

export function StateMachineRegionMenu({ menu, onToggle, onOutput, onDismiss, outputBusy }: StateMachineRegionMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const panel = ref.current;
    const canvas = panel?.parentElement;
    if (!panel || !canvas) return;
    panel.style.left = `${Math.max(0, Math.min(menu.x, canvas.clientWidth - panel.offsetWidth))}px`;
    panel.style.top = `${Math.max(0, Math.min(menu.y, canvas.clientHeight - panel.offsetHeight))}px`;
    panel.querySelector('button')?.focus({ preventScroll: true });
  }, [menu]);

  return (
    <div
      ref={ref}
      className="context-menu state-machine-region-menu"
      role="menu"
      aria-label="Submachine"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onDismiss();
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
          const current = items.findIndex((item) => item === document.activeElement);
          const step = event.key === 'ArrowDown' ? 1 : -1;
          items[(current + step + items.length) % items.length]?.focus();
        }
      }}
    >
      <button type="button" role="menuitem" onClick={onToggle}>
        {menu.collapse ? 'Collapse Region' : 'Expand Region'}
      </button>
      <hr role="separator" />
      <button type="button" role="menuitem" onClick={() => onOutput('print')} disabled={outputBusy}>
        Print Submachine...
      </button>
      <button type="button" role="menuitem" onClick={() => onOutput('pdf')} disabled={outputBusy}>
        Export Submachine to PDF...
      </button>
    </div>
  );
}
