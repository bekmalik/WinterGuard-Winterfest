// Original vector illustration. All positions are fixed so the server and browser agree.
export function WinterScene({ outage = false }: { outage?: boolean }) {
  return (
    <svg className="w-full" viewBox="0 0 600 285" fill="none" aria-hidden>
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#102440" />
          <stop offset="1" stopColor="#48799b" />
        </linearGradient>
        <radialGradient id="halo">
          <stop stopColor="#a7ecff" stopOpacity=".35" />
          <stop offset="1" stopColor="#a7ecff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path fill="url(#sky)" d="M0 0H600V285H0Z" />
      <circle cx="445" cy="73" r="108" fill="url(#halo)" />
      <circle cx="445" cy="73" r="30" fill="#dbf8ff" />
      <path fill="#416683" d="M0 138 130 49 211 123 282 66 312 83 350 57 498 144 550 87 600 127V230H0Z" />
      <path
        fill="#adcdda"
        d="m68 91 62-42 81 74-51-31-19 2-12-16-28 15 8-14zM249 93l33-27 30 17 38-26 81 48-74-29-9 8-10-5-25 14-31-14z"
      />
      <path fill="#264964" d="M0 127 88 86 225 158 350 101 385 132 600 73V231H0Z" />
      <path fill="#122b47" d="M0 141Q160 168 258 159T600 110V252H0Z" />
      {Array.from({ length: 48 }, (_, i) => (
        <path
          key={i}
          transform={
            "translate(" + i * 13 + " " + (158 - ((i * 13) % 21)) + ") scale(" + (0.5 + (i % 7) / 11) + ")"
          }
          d="M0 -10 -9 8 -4 8 -14 25 -6 25 -18 43H18L6 25H13L4 8H9Z"
          fill="#10243c"
        />
      ))}
      <path fill="#91b6cc" d="M0 200Q124 180 268 204T600 178V285H0Z" />
      {[
        [180, 118, 4],
        [252, 89, 6],
        [338, 135, 3],
        [448, 105, 5],
      ].map(([x, y, rows], i) => (
        <g key={i} transform={"translate(" + x + " " + y + ")"}>
          <path d={"M0 0H63V" + (rows * 15 + 24) + "H0Z"} fill="#162f4a" stroke="#6492ae" />
          <path d={"M63 0 78 7V" + (rows * 15 + 20) + "L63 " + (rows * 15 + 24) + "Z"} fill="#0b1d32" />
          <path d="M-2 0H65L79 7" stroke="#d9f4ff" strokeWidth="4" />
          {Array.from({ length: rows * 4 }, (_, j) => (
            <rect
              key={j}
              x={7 + (j % 4) * 13}
              y={10 + Math.floor(j / 4) * 15}
              width="7"
              height="9"
              rx="1"
              style={{ transition: "fill .6s" }}
              fill={(j * 7 + i) % 5 < 2 || outage ? "#27405a" : "#ffcf85"}
            />
          ))}
        </g>
      ))}
      <g stroke="#091a31" strokeWidth="3">
        <path d="M46 210 83 71 120 210M83 71V54M42 93H124M30 118H136M58 168 98 118M108 168 69 118M52 188H114" />
        <path
          d="M0 105Q28 108 42 93M0 129Q20 130 30 118M124 93Q184 127 245 100M136 118Q182 143 245 115"
          strokeWidth="1.5"
        />
      </g>
      <path d="M0 241Q159 207 309 224T600 198V285H0Z" fill="#547594" />
      <path d="M0 250Q137 227 278 244T600 222" stroke="#243e5a" strokeWidth="18" />
      <path d="M0 250Q137 227 278 244T600 222" stroke="#dae7ee" strokeWidth="1.5" strokeDasharray="17 12" />
      {Array.from({ length: 106 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 79) % 600}
          cy={(i * i * 17) % 281}
          r={0.6 + (i % 3) * 0.4}
          fill="white"
          opacity=".65"
        />
      ))}
      <g transform="translate(342 208)">
        <path fill="#ecf6ff" d="M0 0H45L58 16H68V32H0Z" />
        <path fill="#355776" d="M36 5H44L52 16H36Z" />
        <path stroke="#e36145" strokeWidth="5" d="M0 21H68" />
        <circle cx="14" cy="32" r="7" fill="#07101f" />
        <circle cx="54" cy="32" r="7" fill="#07101f" />
        <rect x="28" y="-5" width="9" height="5" fill="#ff9370" />
      </g>
    </svg>
  );
}
