interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  message?: string;
}

const sizes = {
  sm: 'h-5 w-5 border-2',
  md: 'h-8 w-8 border-4',
  lg: 'h-12 w-12 border-4',
};

export function Spinner({ size = 'md', message }: SpinnerProps) {
  return (
    <div className="flex flex-col items-center justify-center">
      <div
        className={`inline-block animate-spin rounded-full border-solid border-primary border-r-transparent ${sizes[size]}`}
      />
      {message && <p className="mt-4 text-foreground-muted">{message}</p>}
    </div>
  );
}
