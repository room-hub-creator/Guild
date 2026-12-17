import { useEffect, useRef } from 'react';

interface UseInactivityLogoutOptions {
  enabled: boolean;
  timeoutMinutes: number;
  onTimeout: () => void;
}

export function useInactivityLogout({
  enabled,
  timeoutMinutes,
  onTimeout,
}: UseInactivityLogoutOptions): void {
  const timerRef = useRef<number | null>(null);
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  useEffect(() => {
    if (!enabled || timeoutMinutes <= 0) {
      return;
    }

    const timeoutMs = timeoutMinutes * 60 * 1000;

    const resetTimer = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        onTimeoutRef.current();
      }, timeoutMs);
    };

    const events: (keyof WindowEventMap)[] = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
    ];

    resetTimer();
    for (const eventName of events) {
      window.addEventListener(eventName, resetTimer, { passive: true });
    }

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      for (const eventName of events) {
        window.removeEventListener(eventName, resetTimer);
      }
    };
  }, [enabled, timeoutMinutes]);
}
