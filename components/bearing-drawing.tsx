/** Decorative section drawing of a bearing. No dimensions or fit claims. */
export function BearingDrawing() {
  return (
    <svg aria-hidden="true" viewBox="0 0 400 300" className="h-full w-full" fill="none">
      <defs>
        <linearGradient id="race" x1="0" x2="1" y1="0" y2="0.75">
          <stop stopColor="#797b7c" /><stop offset=".27" stopColor="#fff"/>
          <stop offset=".54" stopColor="#adb0b2"/><stop offset=".8" stopColor="#fff"/>
          <stop offset="1" stopColor="#9fa1a2"/>
        </linearGradient>
        <linearGradient id="flank" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#222"/><stop offset=".22" stopColor="#555"/>
          <stop offset=".4" stopColor="#ededed"/><stop offset=".57" stopColor="#858686"/>
          <stop offset=".82" stopColor="#333"/><stop offset="1" stopColor="#777"/>
        </linearGradient>
        <radialGradient id="ball" cx=".32" cy=".24" r=".74">
          <stop stopColor="white"/><stop offset=".2" stopColor="#ddd"/>
          <stop offset=".78" stopColor="#333"/><stop offset="1" stopColor="#888"/>
        </radialGradient>
        <pattern id="lines" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
          <path d="M0 0V5" stroke="#222" strokeWidth="1"/>
        </pattern>
      </defs>
      <g stroke="#292929" strokeWidth="1">
        <path d="M15 149H386 M201 10V292" strokeDasharray="8 4 2 4"/>
        <path d="M16 71h90l30 30M273 217l25 25h87M17 258h80l47-47"/>
        <circle cx="201" cy="149" r="139" strokeDasharray="1 6" />
      </g>
      <g transform="translate(178,150) rotate(26) scale(.83,1)" stroke="#171717">
        <path d="M0 -125 H54 A125 125 0 0 1 54 125 H0Z" fill="url(#flank)" strokeWidth="2"/>
        {[8, 44, 49].map(x => <path key={x} d={`M${x} -125a125 125 0 0 1 0 250`} />)}
        <circle r="125" fill="#252525" strokeWidth="2"/>
        <circle r="111" stroke="url(#race)" strokeWidth="25"/>
        <circle r="116" stroke="url(#lines)" strokeWidth="12"/>
        {[99,104,120,124].map(r => <circle key={r} r={r}/>)}
        <circle r="82" stroke="#999" strokeWidth="8" strokeDasharray="5 5"/>
        {Array.from({ length: 14 }, (_, i) => (
          <circle key={i} cx={Number((82*Math.cos(i*Math.PI/7)).toFixed(3))}
            cy={Number((82*Math.sin(i*Math.PI/7)).toFixed(3))} r="16.5" fill="url(#ball)"/>
        ))}
        <circle r="55" stroke="url(#race)" strokeWidth="20"/>
        <circle r="61"/><circle r="49"/>
        <circle r="45" fill="url(#flank)"/>
        <path d="M27 -36A45 45 0 0 1 27 36 A45 45 0 0 1 27 -36" fill="#ff6425" />
      </g>
      <g fill="#161616">
        <circle cx="16" cy="71" r="3"/><circle cx="385" cy="242" r="3"/>
        <circle cx="17" cy="258" r="3"/>
      </g>
    </svg>
  );
}
