// Owner: I3. Vite publishes this handshake before the Activity classic scripts run.
export interface ActivityHierarchyBridgeV1 {
  readonly protocolVersion: 1;
  readonly status: 'contracts-only';
}

declare global {
  interface Window {
    AFIActivityHierarchy?: ActivityHierarchyBridgeV1;
  }
}

const handshake: ActivityHierarchyBridgeV1 = Object.freeze({
  protocolVersion: 1,
  status: 'contracts-only',
});

export function publishActivityHierarchyBridge(host: Pick<Window, 'AFIActivityHierarchy'>): void {
  // An already loaded bridge keeps its identity when an editor is reopened.
  if (host.AFIActivityHierarchy === undefined) {
    Object.defineProperty(host, 'AFIActivityHierarchy', { value: handshake, configurable: true });
  }
}

// TODO(I3): Add a typed, versioned service interface once shared visibility is implemented.
// Classic scripts should check version and readiness, then keep using their existing path if unavailable.
