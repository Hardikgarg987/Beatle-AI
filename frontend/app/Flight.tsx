/** An original ink-and-gold beetle, drawn as two mirrored wing cases. */
export default function Flight() {
  return (
    <svg
      className="flight"
      aria-hidden="true"
      viewBox="0 0 450 236"
      fill="none"
    >
      <defs>
        <pattern id="dots" width="11" height="11" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r=".95" fill="#956609" opacity=".36" />
        </pattern>
        <g
          id="wing"
          stroke="#172923"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d="M-12-31Q-44-46-42-77L-55-97m12 22 6-9M-20-5l-38-14-16-24m10 16-9-1M-19 26l-41 14-11 34m7-23-9 9"
            strokeWidth="3.6"
          />
          <path
            d="M-8-40Q-65-79-134-57Q-148-44-117-26Q-70-3-18-15Z"
            fill="#fff9df"
            strokeWidth="2.8"
          />
          <path
            d="M-10-38Q-93-55-139-51M-63-47l-33 10-19 11M-100-51l-20 8-14 2M-96-37l29 7 31 13M-69-30l-21 12"
            strokeWidth="1.6"
          />
          <path
            d="M-10-33Q-53-38-93 4Q-124 38-120 63Q-109 79-65 55Q-21 30-10-33Z"
            fill="#ffb91b"
            strokeWidth="3.6"
          />
          <path
            d="M-13-29Q-46-28-84 9T-117 62M-18-22Q-65 4-97 55M-32 1Q-46 28-83 51"
            strokeWidth="2.3"
          />
          <path
            d="M-119 60Q-84 59-49 26Q-24 0-12-30Q-16 18-65 55Q-112 78-119 60Z"
            fill="#172923"
          />
          <path d="M-84 4q-20 20-24 35" stroke="#fff5be" strokeWidth="4" />
          <path d="M-10-55Q-17-78-30-79" strokeWidth="3" />
          <ellipse
            cx="-32"
            cy="-80"
            rx="6"
            ry="3"
            fill="#172923"
            transform="rotate(22 -32 -80)"
          />
        </g>
        <path
          id="spark"
          d="M0-13Q1-1 10 0Q1 1 0 13Q-1 1-10 0Q-1-1 0-13Z"
          fill="#172923"
        />
      </defs>
      <circle cx="254" cy="118" r="112" fill="url(#dots)" />
      <path
        d="M-14 184Q37 141 83 165C145 199 69 219 85 164Q101 117 204 155"
        stroke="#172923"
        strokeDasharray="5 7"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <g transform="translate(251 113) rotate(26) scale(.94)">
        <ellipse rx="26" ry="59" cy="9" fill="#172923" />
        {[0, 1, 2, 3, 4].map((i) => (
          <path
            key={i}
            d={`M${-22 + i * 2} ${12 + i * 10}q${22 - i * 2} 12 ${44 - i * 4} 0`}
            stroke="#e8ab23"
            strokeWidth="2.6"
          />
        ))}
        <use href="#wing" />
        <use href="#wing" transform="scale(-1 1)" />
        <ellipse cy="-49" rx="17" ry="16" fill="#172923" />
        <path
          d="M-24-23Q-24-49 0-44Q24-49 24-23Q0-7-24-23Z"
          fill="#287865"
          stroke="#172923"
          strokeWidth="4"
        />
        <path
          d="M-15-30Q-14-39-3-39M-9-56l4-2"
          stroke="#fff3bd"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path d="m-13-16 13 13 13-13" fill="#ffc638" />
      </g>
      <use href="#spark" x="122" y="56" />
      <use href="#spark" x="385" y="71" />
      <use href="#spark" transform="translate(359 184) scale(.65)" />
      <use href="#spark" transform="translate(92 95) scale(.58)" />
    </svg>
  );
}
