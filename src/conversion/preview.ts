import { detectDiagramKind } from '../shared/diagramContract';
import type { DiagramConversion } from './convertDiagram';

const param = 'converted';
const storagePrefix = 'uml-stage2:conversion-preview:';

export function openConversionPreview(conversion: DiagramConversion) {
  const url = new URL(window.location.href);
  const token = crypto.randomUUID();
  const key = storagePrefix + token;
  url.searchParams.set(param, token);
  url.hash = '';
  // Same-origin handoff. Only a random key appears in the address, and the
  // result moves into the preview's own session once it has loaded.
  window.localStorage.setItem(key, JSON.stringify(conversion));
  let preview: Window | null = null;
  try {
    preview = window.open(url.href, '_blank', 'popup');
    if (!preview) throw new Error('The browser blocked the preview window. Allow pop-ups for this application and try again.');
    preview.opener = null;
  } catch (error) {
    window.localStorage.removeItem(key);
    preview?.close();
    throw error;
  }
  window.setTimeout(() => window.localStorage.removeItem(key), 60_000);
}

export function readConversionPreview(browser: Window): DiagramConversion | null {
  const token = new URL(browser.location.href).searchParams.get(param);
  if (!token || !/^[0-9a-f-]{36}$/i.test(token)) return null;
  const key = storagePrefix + token;
  try {
    const transient = browser.localStorage.getItem(key);
    const value = JSON.parse(transient ?? browser.sessionStorage.getItem(key) ?? 'null') as Partial<DiagramConversion> | null;
    if (value && typeof value.file === 'string' && typeof value.name === 'string' &&
        value.kind && detectDiagramKind(JSON.parse(value.file)) === value.kind) {
      if (transient) {
        browser.sessionStorage.setItem(key, transient);
        browser.localStorage.removeItem(key);
      }
      return { kind: value.kind, name: value.name, file: value.file };
    }
  } catch {
    // An unavailable or invalid preview has no document to import.
  }
  return null;
}
