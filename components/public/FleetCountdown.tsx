'use client';

import { useEffect, useState, useSyncExternalStore, useCallback } from 'react';
import { Clock } from 'lucide-react';

interface FleetCountdownProps {
  targetDate: string; // ISO date string
  variant?: 'compact' | 'large' | 'minimal';
}

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  total: number;
}

function useHasMounted() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}

export function FleetCountdown({ targetDate, variant = 'compact' }: FleetCountdownProps) {
  const mounted = useHasMounted();

  const getSnapshot = useCallback(() => calculateTimeLeft(targetDate), [targetDate]);

  const [timeLeft, setTimeLeft] = useState<TimeLeft>(getSnapshot);

  useEffect(() => {
    const timer = setInterval(() => {
      const newTimeLeft = calculateTimeLeft(targetDate);
      setTimeLeft(newTimeLeft);

      if (newTimeLeft.total <= 0) {
        clearInterval(timer);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [targetDate]);

  if (!mounted) {
    return <div className="h-20" />;
  }

  if (timeLeft.total <= 0) {
    return (
      <div className="flex items-center gap-2 text-success">
        <Clock className="h-4 w-4 animate-pulse" />
        <span className="font-semibold">Fleet is live!</span>
      </div>
    );
  }

  if (variant === 'large') {
    return (
      <div className="relative overflow-hidden rounded-xl border-2 border-primary/30 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-6">
        {/* Animated background glow */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/0 via-primary/10 to-primary/0 animate-pulse" />

        <div className="relative">
          <div className="flex items-center justify-center gap-2 mb-3">
            <Clock className="h-5 w-5 text-primary animate-pulse" />
            <span className="text-sm font-semibold uppercase tracking-wider text-foreground-muted">
              Next Fleet Starts In
            </span>
          </div>

          <div className="grid grid-cols-4 gap-3">
            <TimeUnit value={timeLeft.days} label="Days" />
            <TimeUnit value={timeLeft.hours} label="Hours" />
            <TimeUnit value={timeLeft.minutes} label="Mins" />
            <TimeUnit value={timeLeft.seconds} label="Secs" />
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'minimal') {
    return (
      <div className="flex items-center gap-2 text-foreground">
        <Clock className="h-4 w-4 text-primary" />
        <span className="font-mono font-semibold">
          {timeLeft.days > 0 && `${timeLeft.days}d `}
          {String(timeLeft.hours).padStart(2, '0')}:{String(timeLeft.minutes).padStart(2, '0')}:
          {String(timeLeft.seconds).padStart(2, '0')}
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      {timeLeft.days > 0 && (
        <div className="flex flex-col items-center min-w-[2.5rem]">
          <span className="text-2xl font-bold text-primary tabular-nums">{timeLeft.days}</span>
          <span className="text-[10px] uppercase text-foreground-muted">days</span>
        </div>
      )}
      <div className="flex flex-col items-center min-w-[2.5rem]">
        <span className="text-2xl font-bold text-primary tabular-nums">
          {String(timeLeft.hours).padStart(2, '0')}
        </span>
        <span className="text-[10px] uppercase text-foreground-muted">hrs</span>
      </div>
      <span className="text-2xl font-bold text-primary/50 px-0.5">:</span>
      <div className="flex flex-col items-center min-w-[2.5rem]">
        <span className="text-2xl font-bold text-primary tabular-nums">
          {String(timeLeft.minutes).padStart(2, '0')}
        </span>
        <span className="text-[10px] uppercase text-foreground-muted">min</span>
      </div>
      <span className="text-2xl font-bold text-primary/50 px-0.5">:</span>
      <div className="flex flex-col items-center min-w-[2.5rem]">
        <span className="text-2xl font-bold text-primary tabular-nums">
          {String(timeLeft.seconds).padStart(2, '0')}
        </span>
        <span className="text-[10px] uppercase text-foreground-muted">sec</span>
      </div>
    </div>
  );
}

function TimeUnit({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-center rounded-lg bg-surface/50 backdrop-blur-sm p-3 border border-border/50">
      <span className="text-3xl font-bold text-primary tabular-nums leading-none mb-1">
        {String(value).padStart(2, '0')}
      </span>
      <span className="text-xs uppercase tracking-wider text-foreground-muted font-medium">
        {label}
      </span>
    </div>
  );
}

function calculateTimeLeft(targetDate: string): TimeLeft {
  const difference = new Date(targetDate).getTime() - new Date().getTime();

  if (difference <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, total: 0 };
  }

  return {
    days: Math.floor(difference / (1000 * 60 * 60 * 24)),
    hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((difference / 1000 / 60) % 60),
    seconds: Math.floor((difference / 1000) % 60),
    total: difference,
  };
}
