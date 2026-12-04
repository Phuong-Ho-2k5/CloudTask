import type React from 'react';

export function Progress({
  value,
  total,
  color,
  label,
}: {
  value: number;
  total: number;
  color: string;
  label: string;
}) {
  const percent = total ? Math.round((value / total) * 100) : 0;
  return (
    <div className="progress-item">
      <div
        className="ring"
        style={{ '--progress': percent + '%', '--ring-color': color } as React.CSSProperties}
        role="img"
        aria-label={`${label}: ${percent}%`}
      >
        <span>{percent}%</span>
      </div>
      <p>
        <i style={{ background: color }} />
        {label}
      </p>
    </div>
  );
}
