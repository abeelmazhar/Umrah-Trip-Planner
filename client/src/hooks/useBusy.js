import { useRef, useState } from 'react';

/**
 * One action at a time. `run(id, task)` ignores a second click until the first finishes.
 * `pending` is that id, so each button can show its own spinner.
 */
export default function useBusy() {
  const [pending, setPending] = useState(null);
  const lock = useRef(false);

  const run = async (id, task) => {
    if (lock.current) return undefined;
    lock.current = true;
    setPending(id);
    try {
      return await task();
    } finally {
      lock.current = false;
      setPending(null);
    }
  };

  return { pending, run };
}
