import { useState } from 'react';

/** True once the form's values differ from what it opened with. */
export function useDirty(values: unknown) {
  const [initial] = useState(() => JSON.stringify(values));
  return JSON.stringify(values) !== initial;
}
