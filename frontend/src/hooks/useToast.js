import { useCallback, useEffect, useRef, useState } from 'react';

export function useToast(durationMs = 3500) {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const clearToast = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const notify = useCallback((message, type = 'success') => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
    }
    setToast({ message, type });
    timerRef.current = window.setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, durationMs);
  }, [durationMs]);

  useEffect(() => clearToast, [clearToast]);

  return { toast, notify, clearToast };
}

