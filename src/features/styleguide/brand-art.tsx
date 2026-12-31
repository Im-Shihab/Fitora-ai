export function BrandMark() {
  return <svg viewBox="0 0 36 36" fill="none" aria-hidden="true" className="h-9 w-9">
    <path d="M3 3h30l-5.5 7H12l-2.5 5H26l-5.5 7H7l-5 11h8l3-7h8l-5 7H2L15 3Z" fill="currentColor" />
  </svg>;
}

export function EditorialArt() {
  return (
    <svg viewBox="0 0 480 300" fill="none" aria-hidden="true" className="editorial-art">
      <defs>
        <linearGradient id="ribbon" x1="92" y1="32" x2="363" y2="251" gradientUnits="userSpaceOnUse">
          <stop stopColor="#f1ff9b" /><stop offset=".29" stopColor="#c9e65d" />
          <stop offset=".56" stopColor="#819d36" /><stop offset=".76" stopColor="#e2f77b" /><stop offset="1" stopColor="#a3bd43" />
        </linearGradient>
        <linearGradient id="fold" x1="153" y1="206" x2="314" y2="75" gradientUnits="userSpaceOnUse">
          <stop stopColor="#728930" /><stop offset=".48" stopColor="#d7ee70" /><stop offset="1" stopColor="#f0ff9b" />
        </linearGradient>
        <clipPath id="ribbon-clip">
          <path d="M68 202C80 143 118 67 185 42c51-19 110-3 151 39 40 42 58 99 93 134-49 6-82-9-117-46-36-38-59-68-95-67-41 2-61 49-79 93-13 32-37 51-70 58 12-16 15-32 0-51Z" />
        </clipPath>
      </defs>
      <g opacity=".19" stroke="#e6d9e1" strokeWidth=".7">
        {Array.from({length: 10}, (_, i) => <ellipse key={i} cx="245" cy="155" rx={105 + i * 15} ry={49 + i * 8} transform="rotate(-23 245 155)" />)}
      </g>
      <path d="M68 202C80 143 118 67 185 42c51-19 110-3 151 39 40 42 58 99 93 134-49 6-82-9-117-46-36-38-59-68-95-67-41 2-61 49-79 93-13 32-37 51-70 58 12-16 15-32 0-51Z" fill="url(#ribbon)" />
      <g clipPath="url(#ribbon-clip)" opacity=".38" stroke="#45591d" strokeWidth=".8">
        {Array.from({length: 19}, (_, i) => <path key={i} d={`M${58+i*3} 260 C ${88+i*3} ${105+i*2}, ${154+i*3} ${23+i*3}, ${240+i*3} ${43+i*3} S ${358+i*3} ${169+i*3}, 440 ${205+i*3}`} />)}
      </g>
      <path d="M138 195c18-44 38-91 79-93 28-1 47 15 69 38-29-15-53-12-76 9-24 23-40 61-69 84-23 18-47 24-73 20 33-7 57-26 70-58Z" fill="url(#fold)" />
      <path d="M74 247c63-13 78-80 124-107 27-16 58-14 83-4" stroke="#f1ffac" strokeOpacity=".65" />
      <path d="M367 38h18m-9-9v18M43 159h12m-6-6v12" stroke="#d5ee69" strokeWidth="1.3" />
    </svg>
  );
}

