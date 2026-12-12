export default function LobbyScene() {
  return (
    <svg className="lobby-scene" viewBox="0 0 500 290" fill="none" aria-hidden="true">
      <ellipse cx="257" cy="252" rx="208" ry="25" fill="#1c3545" opacity=".1" />
      <path d="m35 166 221-116 214 110-220 121L35 166Z" fill="#d5c9b0" />
      <path d="m35 155 221-116 214 110-220 121L35 155Z" fill="#f7efdb" />
      <path d="m158 92 218 112M94 124l220 112M176 231 388 115M111 197 325 80" stroke="white" strokeWidth="13" />
      <path d="m288 63 47 25-213 118-45-24L288 63Z" fill="#b9d47d" />
      <path d="m354 91 45 23-212 119-44-24L354 91Z" fill="#84d4e4" />
      {[[134, 112], [244, 77], [318, 156], [231, 210], [399, 140]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`}>
        <path d="m-22-20 27-15 28 15-27 16-28-16Z" fill="#fa9e72" />
        <path d="m-22-20 28 16v31l-28-16v-31Z" fill="#e6d5bd" />
        <path d="M6-4 33-20v31L6 27V-4Z" fill="#fff9ed" />
        <path d="M-22-20 5-44 33-20 6-4l-28-16Z" fill="#f18255" />
        <path d="M13 5v8m10-14v8M-13-7v7m10 0v7" stroke="#a69f93" strokeWidth="3" />
      </g>)}
      {[[107, 154], [177, 127], [280, 62], [278, 187], [193, 172], [374, 157]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`}>
        <path d="M0-5v17" stroke="#92734b" strokeWidth="4" />
        <path d="m0-35 15 13-3 19-17 8-11-18 5-17L0-35Z" fill={i % 2 ? '#9cbd38' : '#c4d943'} />
        <path d="m0-35-5 40-11-18 5-17L0-35Z" fill="#7ea235" />
      </g>)}
      <ellipse cx="251" cy="154" rx="30" ry="14" fill="#b3d310" opacity=".3" />
      <path d="M284 97c0 25-33 53-33 53s-33-28-33-53a33 33 0 0 1 66 0Z" fill="#cfff20" stroke="white" strokeWidth="6" />
      <circle cx="251" cy="96" r="11" fill="#354227" />
      <path d="m224 40-8-12m35 4V16m27 24 9-12" stroke="#b9dd11" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}
