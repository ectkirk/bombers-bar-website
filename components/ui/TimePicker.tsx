'use client';

import { cn } from '@/lib/utils/cn';
import { Select } from './Select';

export interface TimePickerProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  required?: boolean;
  minuteStep?: 1 | 5 | 15 | 30;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i.toString().padStart(2, '0'));

export function TimePicker({
  value,
  onChange,
  className,
  required,
  minuteStep = 1,
}: TimePickerProps) {
  const [hour, minute] = value ? value.split(':') : ['00', '00'];

  const minutes = Array.from({ length: 60 / minuteStep }, (_, i) =>
    (i * minuteStep).toString().padStart(2, '0')
  );

  const handleHourChange = (newHour: string) => {
    onChange(`${newHour}:${minute || '00'}`);
  };

  const handleMinuteChange = (newMinute: string) => {
    onChange(`${hour || '00'}:${newMinute}`);
  };

  return (
    <div className={cn('flex items-center gap-1', className)}>
      <Select
        value={hour || '00'}
        onChange={(e) => handleHourChange(e.target.value)}
        required={required}
        className="w-16 px-2 cursor-pointer appearance-none"
        fullWidth={false}
        aria-label="Hour"
      >
        {HOURS.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </Select>
      <span className="text-foreground font-medium">:</span>
      <Select
        value={minute || '00'}
        onChange={(e) => handleMinuteChange(e.target.value)}
        required={required}
        className="w-16 px-2 cursor-pointer appearance-none"
        fullWidth={false}
        aria-label="Minute"
      >
        {minutes.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </Select>
    </div>
  );
}
