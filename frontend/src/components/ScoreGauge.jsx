export default function ScoreGauge({ score, size = 140 }) {
  const pct = Math.max(0, Math.min(1, score));
  const stroke = size * 0.075;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - pct);
  const center = size / 2;

  // Color based on score
  let color, glowColor;
  if (pct >= 0.8) { color = '#22c55e'; glowColor = 'rgba(34,197,94,0.4)'; }
  else if (pct >= 0.6) { color = '#f59e0b'; glowColor = 'rgba(245,158,11,0.4)'; }
  else if (pct >= 0.4) { color = '#f97316'; glowColor = 'rgba(249,115,22,0.4)'; }
  else { color = '#ef4444'; glowColor = 'rgba(239,68,68,0.4)'; }

  return (
    <div style={{ display: 'flex', justifyContent: 'center' }}>
      <svg width={size} height={size} style={{ filter: `drop-shadow(0 0 20px ${glowColor})` }}>
        {/* Background ring */}
        <circle cx={center} cy={center} r={r} fill="none"
          stroke="rgba(255,255,255,0.04)" strokeWidth={stroke} />
        {/* Progress ring */}
        <circle cx={center} cy={center} r={r} fill="none"
          stroke={color} strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${center} ${center})`}
          style={{ transition: 'stroke-dashoffset 0.8s ease, stroke 0.5s ease' }}
        />
        {/* Center text */}
        <text x={center} y={center} textAnchor="middle" dominantBaseline="central"
          fill="#f0f0f5" fontSize={size * 0.22} fontWeight={800}>
          {(pct * 100).toFixed(1)}%
        </text>
        <text x={center} y={center + size * 0.14} textAnchor="middle"
          fill="#8888a0" fontSize={size * 0.09} fontWeight={500}>
          CONSENSUS
        </text>
      </svg>
    </div>
  );
}
