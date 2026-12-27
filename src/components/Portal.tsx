import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Renders overlay UI at the document root so sticky/backdrop-filtered parents never clip it. */
export function Portal({ children }: { children: ReactNode }) {
  return createPortal(children, document.body);
}
