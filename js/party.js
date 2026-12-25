/** Siegestanz: der gezeichnete Coach als ganze Figur mit Konfetti. */
const COLORS = ['#f5c542', '#e0605a', '#5a9e3f', '#4b7fd1', '#b48ad8'];

export function dance(name) {
  const head = document.querySelector('.avatar svg .head')?.innerHTML;
  if (!head || document.getElementById('party')) return;
  const box = document.createElement('dialog');
  box.id = 'party';
  const confetti = Array.from({ length: 40 }, (_, i) =>
    `<i style="left:${(i * 37) % 100}%;background:${COLORS[i % 5]};animation-delay:${(i % 13) / -5}s;animation-duration:${2 + (i % 5) / 3}s"></i>`).join('');
  const limb = (cls, d, skin, end) => `<g class="${cls}"><path d="${d}" fill="none" stroke="${skin}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>${end}</g>`;
  const face = (transform) => `<g transform="${transform}"><g class="face">${head}</g></g>`;
  const shoe = (x) => `<ellipse cx="${x}" cy="311" rx="17" ry="8" fill="#eee"/>`;
  const hand = (x, y) => `<circle cx="${x}" cy="${y}" r="11" fill="#f1c0a0"/>`;
  box.innerHTML = `${confetti}
    <h2>Sieg${name ? `, ${name}` : ''}! 🎉</h2>
    <svg class="dancer" viewBox="0 -30 240 360" aria-label="Der Coach tanzt">
      <ellipse cx="120" cy="318" rx="62" ry="8" fill="#000" opacity=".25"/>
      <g class="show front"><g class="jump"><g class="spin"><g class="hips">
        ${limb('leg left', 'M104 222 L92 266 L90 308', '#3a4a6b', shoe(84))}
        ${limb('leg right', 'M136 222 L148 266 L150 308', '#3a4a6b', shoe(156))}
        <g class="torso">
          ${limb('arm left', 'M86 148 L52 164 L36 130', '#1c1b1f', hand(35, 125))}
          ${limb('arm right', 'M154 148 L188 164 L204 130', '#1c1b1f', hand(205, 125))}
          <path d="M80 138 Q120 126 160 138 L148 228 L92 228 Z" fill="#1c1b1f"/>
          <rect x="108" y="118" width="24" height="18" fill="#e3a984"/>
          ${face('translate(40 -5) scale(.8)')}
        </g>
      </g></g></g></g>
      <g class="show back">
        <path d="M94 250 L70 278 L76 308 M146 250 L170 278 L164 308" fill="none" stroke="#3a4a6b" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
        ${shoe(72)}${shoe(168)}
        <g class="upper">
          <path d="M94 150 L58 214 L72 262 M146 150 L182 214 L168 262" fill="none" stroke="#1c1b1f" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>
          ${hand(72, 266)}${hand(168, 266)}
          <path d="M84 138 Q120 122 156 138 L146 222 L94 222 Z" fill="#26252b"/>
          ${face('translate(74 22) rotate(14 80 100) scale(.76)')}
        </g>
        <g class="booty">
          <path d="M92 214 L148 214 Q178 236 166 262 Q152 284 120 266 Q88 284 74 262 Q62 236 92 214 Z" fill="#465a80"/>
          <path d="M120 222 Q116 244 120 266 M93 218 L147 218" fill="none" stroke="#2c3954" stroke-width="3" stroke-linecap="round"/>
          <path d="M87 236 h18 v14 l-9 6 -9 -6 Z M135 236 h18 v14 l-9 6 -9 -6 Z" fill="none" stroke="#8fa3c8" stroke-width="2"/>
        </g>
        <g class="lines" fill="none" stroke="#f5c542" stroke-width="4" stroke-linecap="round">
          <path d="M52 232 Q42 248 52 264"/><path d="M36 226 Q22 248 36 270"/><path d="M188 232 Q198 248 188 264"/><path d="M204 226 Q218 248 204 270"/>
        </g>
      </g>
    </svg>
    <p class="move"></p>
    <form method="dialog"><button class="primary">Weiter</button></form>`;
  box.onclose = () => box.remove();
  document.body.append(box);
  box.showModal();
}
