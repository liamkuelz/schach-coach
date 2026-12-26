/** Gezeichnete, animierte Coach-Figur (SVG). Stimmungen: happy, wow, think, sad. */

import config from './config.js';

const eye = (x, side) => `
  <g class="eye">
    <path d="M${x - 10.5} 98 Q${x - 1} 89.5 ${x + 10.5} 96.5 Q${x + 1} 104.5 ${x - 10.5} 98 Z" fill="#fbf8f5"/>
    <circle cx="${x}" cy="97" r="4.9" fill="#6f9488"/>
    <circle cx="${x}" cy="97" r="4.9" fill="none" stroke="#3f5a52" stroke-width="1"/>
    <circle cx="${x}" cy="97" r="2.3" fill="#171412"/>
    <circle cx="${x + 1.8}" cy="95.2" r="1.5" fill="#fff"/>
    <path d="M${x - 11.5} 98 Q${x - 1} 88 ${x + 11.5} 96" fill="none" stroke="#3d281c" stroke-width="2.6" stroke-linecap="round"/>
  </g>`;

const SVG = `
<svg viewBox="0 0 200 200" aria-hidden="true">
  <g class="body">
    <path d="M4 200 Q10 170 50 161 L80 152 L120 152 L150 161 Q190 170 196 200 Z" fill="#1c1b1f"/>
    <path d="M28 186 Q40 170 66 164 M172 186 Q160 170 134 164" fill="none" stroke="#2f2d34" stroke-width="3" stroke-linecap="round"/>
    <path d="M78 130 L77 158 Q100 176 123 158 L122 130 Z" fill="#e3a984"/>
    <path d="M78 138 Q100 170 122 138 L122 150 Q100 171 78 150 Z" fill="#bd8263" opacity=".55"/>
    <path d="M76 154 Q100 176 124 154" fill="none" stroke="#35333a" stroke-width="5" stroke-linecap="round"/>
  </g>
  <g class="head">
    <path d="M57 108 Q44 96 46 72 Q40 52 56 40 Q62 20 88 22 Q104 10 124 20 Q148 20 152 44 Q164 58 154 76 Q158 96 143 108 Z" fill="#4a3324"/>
    <path d="M62 94 Q50 88 52 101 Q54 116 64 117 Z" fill="#e9b18e"/>
    <path d="M138 94 Q150 88 148 101 Q146 116 136 117 Z" fill="#e9b18e"/>
    <path d="M56 101 Q59 105 60 111 M144 101 Q141 105 140 111" fill="none" stroke="#c4886a" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M61 72 Q62 46 100 46 Q138 46 139 72 L139 108 Q139 129 131 142 L117 155 Q112 159 104 159.5 L96 159.5 Q88 159 83 155 L69 142 Q61 129 61 108 Z" fill="#f1c0a0"/>
    <path d="M61 100 Q63 128 74 142 Q84 155 96 157 Q78 138 72 112 Z" fill="#dc9f7f" opacity=".4"/>
    <ellipse cx="73" cy="116" rx="8" ry="4.5" fill="#e8877a" opacity=".16"/>
    <ellipse cx="127" cy="116" rx="8" ry="4.5" fill="#e8877a" opacity=".16"/>
    <path d="M63 121 Q65 134 72 141 L84 154 Q90 158.5 100 158.5 Q110 158.5 116 154 L128 141 Q135 134 137 121" fill="none" stroke="#c4886a" stroke-width="1.3" stroke-linecap="round" opacity=".4"/>
    ${eye(82)}${eye(118)}
    <g class="brows" fill="#4b3222">
      <path class="brow left" d="M68 89 Q77 82.5 94 85.5 Q95 88.5 93 90 Q80 87.5 69 91.5 Z"/>
      <path class="brow right" d="M132 89 Q123 82.5 106 85.5 Q105 88.5 107 90 Q120 87.5 131 91.5 Z"/>
    </g>
    <path d="M96.5 94 Q96 107 93.5 115" fill="none" stroke="#d49a7c" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M93 118 Q96 121 100 121.5 Q104 121 107 118" fill="none" stroke="#b97a5d" stroke-width="2" stroke-linecap="round"/>
    <g class="mouth m-happy">
      <path d="M84 132 Q101 136.5 118 129.5 Q113 143.5 101 144 Q89 143.5 84 132 Z" fill="#7d3330"/>
      <path d="M86.5 133 Q101 136.8 115.5 131.3 L112.5 136.5 Q101 140 89.5 136.8 Z" fill="#fdfaf6"/>
      <path d="M84 132 Q93 130 101 132 Q109 129 118 129.5" fill="none" stroke="#c46e66" stroke-width="2" stroke-linecap="round"/>
      <path d="M90 141 Q101 147.5 112 140.5" fill="none" stroke="#d4847a" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M119.5 126.5 Q122 129.5 120.5 133" fill="none" stroke="#c98f72" stroke-width="1.4" stroke-linecap="round"/>
    </g>
    <g class="mouth m-wow">
      <path d="M80 129 Q100 133 120 129 Q116 151 100 151 Q84 151 80 129 Z" fill="#7d3330"/>
      <path d="M83 130.5 Q100 134 117 130.5 L115 136 Q100 139 85 136 Z" fill="#fdfaf6"/>
      <ellipse cx="100" cy="145" rx="9" ry="4" fill="#d9746c"/>
    </g>
    <path class="mouth m-think" d="M89 137 Q101 136 114 133" fill="none" stroke="#a8554f" stroke-width="3.2" stroke-linecap="round"/>
    <path class="mouth m-sad" d="M87 141 Q100 131 113 141" fill="none" stroke="#a8554f" stroke-width="3.2" stroke-linecap="round"/>
    <g class="mouth m-talk"><ellipse cx="100" cy="137" rx="12" ry="8" fill="#7d3330"/><path d="M91 132.5 Q100 129 109 132.5 L107 135 L93 135 Z" fill="#fdfaf6"/></g>
    <path d="M94 151 Q100 153 106 151" fill="none" stroke="#d49a7c" stroke-width="1.4" stroke-linecap="round"/>
    <g class="hair">
      <path d="M59 102 Q50 90 52 74 Q44 58 55 44 Q55 30 74 27 Q86 12 108 16 Q128 8 140 24 Q158 30 153 48 Q164 62 153 76 Q153 92 141 105 Q143 88 137 76 Q134 84 126 82 Q130 76 128 68 Q116 80 100 80 Q110 74 111 66 Q96 81 76 79 Q84 75 87 68 Q76 74 68 76 Q62 86 59 102 Z" fill="#5f422c"/>
      <path d="M64 50 Q78 24 112 24 Q136 22 146 40 Q126 30 110 38 Q92 46 66 66 Z" fill="#6f4f35"/>
      <g fill="none" stroke="#9a764f" stroke-width="2.4" stroke-linecap="round">
        <path d="M72 48 Q88 28 114 27"/><path d="M82 58 Q100 40 128 34"/><path d="M106 62 Q122 48 142 50"/><path d="M68 62 Q72 54 80 49"/>
      </g>
      <g fill="none" stroke="#3f2a1b" stroke-width="1.7" stroke-linecap="round">
        <path d="M128 68 Q120 60 122 50"/><path d="M111 66 Q108 60 114 52"/><path d="M87 68 Q90 60 100 54"/><path d="M146 52 Q152 66 146 80"/><path d="M58 60 Q56 76 60 88"/>
      </g>
    </g>
  </g>
</svg>`;

// Ohne Personalisierung: ein Springer statt der Liam-Figur
const PLAIN = '<svg viewBox="0 0 200 200" aria-hidden="true"><text x="100" y="148" font-size="140" text-anchor="middle" fill="#2b2730">♞\uFE0E</text></svg>';

export function mountAvatars(root = document) {
  for (const el of root.querySelectorAll('.avatar')) {
    el.innerHTML = config.personal ? SVG : PLAIN;
    el.dataset.mood ||= 'happy';
  }
}

/** Welche Miene passt zum Zug? `mine` = Zug der Spielerin */
export function moodFor(cls, mine) {
  if (cls === 'brilliant' || cls === 'great') return mine ? 'wow' : 'think';
  if (['mistake', 'blunder', 'miss'].includes(cls)) return mine ? 'sad' : 'happy';
  if (cls === 'inaccuracy') return 'think';
  return 'happy';
}

const timers = new WeakMap();

/** Lässt die Figur für die Länge des Textes den Mund bewegen. */
export function talk(el, text) {
  clearTimeout(timers.get(el));
  el.classList.add('talking');
  timers.set(el, setTimeout(() => el.classList.remove('talking'), Math.min(7000, 400 + text.length * 45)));
}

export function hush(el) {
  clearTimeout(timers.get(el));
  el.classList.remove('talking');
}
