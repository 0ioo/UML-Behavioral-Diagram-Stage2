export interface SequenceLifeline {
  id: string;
  label?: string;
  role?: string;
  x: number;
}

export interface SequenceMessage {
  id: string;
  interaction: string;
  label?: string;
  sender: string;
  receiver: string;
  type?: string;
  guard?: string;
  y: number;
}

export interface SequenceFragment {
  id: string;
  parentId?: string;
  type: string;
  origin?: string;
  label?: string;
  guard?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  messageIds?: string[];
  interactions?: string[];
  operands?: Array<{ guard?: string; messageIds?: string[]; dividerY?: number }>;
  dividers?: number[];
}

export interface SequenceLayoutCost {
  total: number;
  fragmentWidth: number;
  messageLength: number;
  unwantedLifelines: number;
}

export interface SequenceLayoutModel {
  format?: string;
  version?: number;
  diagramId: string;
  title?: string;
  savedAt?: string;
  imported?: boolean;
  lifelines: SequenceLifeline[];
  messages: SequenceMessage[];
  fragments: SequenceFragment[];
  references?: Array<Record<string, unknown>>;
  activations?: Array<Record<string, unknown>>;
  notes?: Array<Record<string, unknown>>;
  layoutMeta?: {
    orderingMethod?: string;
    cost?: SequenceLayoutCost;
  };
}

export interface SequenceRawDiagram {
  diagramId: string;
  title?: string;
  lifelines: Array<string | { id: string; label?: string; role?: string }>;
  messages: Array<Record<string, unknown>>;
  fragments?: Array<Record<string, unknown>>;
  references?: Array<Record<string, unknown>>;
  activations?: Array<Record<string, unknown>>;
  notes?: Array<Record<string, unknown>>;
}

export interface SequenceDemoPreset {
  id: string;
  name: string;
  raw: SequenceRawDiagram;
}

export interface SequenceEditorHandle {
  getModel: () => SequenceLayoutModel;
  setModel: (nextModel: SequenceLayoutModel) => void;
  exportSvg: () => string;
  getScale: () => number;
  setScale: (scale: number) => number;
  fitToContainer: () => number;
  openAddLifeline: () => void;
  openAddMessage: () => void;
  startDrawMode: (type: string) => void;
  destroy: () => void;
}
