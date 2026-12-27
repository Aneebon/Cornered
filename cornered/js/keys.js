// What every key and mouse button does, and the player's own choices. Nothing in here draws or plays.
// id, what it is called in the list, the key it starts on, and the heading it sits under.
export const ACTIONS = [
  ['fwd', 'Walk forward', 'KeyW', 'Moving'], ['back', 'Walk back', 'KeyS', 'Moving'], ['strafeL', 'Step left', 'KeyA', 'Moving'], ['strafeR', 'Step right', 'KeyD', 'Moving'],
  ['sprint', 'Sprint, loudly', 'ShiftLeft', 'Moving'], ['crouch', 'Crouch. In a sprint, slide', 'KeyC', 'Moving'], ['silent', 'Silent walk, on or off', 'KeyX', 'Moving'], ['jump', 'Jump, climb, or vault at a run', 'Space', 'Moving'], ['left', 'Lean left', 'KeyQ', 'Moving'], ['right', 'Lean right', 'KeyE', 'Moving'],
  ['fire', 'Shoot, or slash', 'Mouse0', 'Fighting'], ['aim', 'Aim, or stab', 'Mouse2', 'Fighting'], ['reload', 'Reload', 'KeyR', 'Fighting'], ['jab', 'Punch. Keep pressing for more', 'KeyV', 'Fighting'], ['gun', 'Pistol', 'Digit1', 'Fighting'], ['blade', 'Knife', 'Digit2', 'Fighting'], ['shot', 'Shotgun, once you have it', 'Digit3', 'Fighting'], ['can', 'Suppressor, on or off', 'KeyB', 'Fighting'], ['bottle', 'Throw a bottle to distract', 'KeyG', 'Fighting'], ['bang', 'Throw a flashbang', 'KeyZ', 'Fighting'],
  ['use', 'Open, search, take, untie', 'KeyT', 'Everything else'], ['heal', 'Use a health pack', 'KeyH', 'Everything else'], ['torch', 'Gun light', 'KeyF', 'Everything else'], ['map', 'Map: small, large, off', 'KeyM', 'Everything else'], ['view', 'Camera: your eyes, or over the shoulder', 'KeyN', 'Everything else'], ['pause', 'Pause. Esc always works too', 'KeyP', 'Everything else'],
];
const LABEL = Object.fromEntries(ACTIONS.map(a => [a[0], a[1].split(/[,.:]/)[0]])), SPARE = { ArrowUp: 'fwd', ArrowDown: 'back', ArrowLeft: 'strafeL', ArrowRight: 'strafeR' };
const NAMES = { Space: 'Space', ShiftLeft: 'Shift', ControlLeft: 'Ctrl', AltLeft: 'Alt', Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', Mouse3: 'Mouse back', Mouse4: 'Mouse forward', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', CapsLock: 'Caps', Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace' };
export const norm = c => c.replace(/^(Shift|Control|Alt)Right$/, '$1Left');
export class Keys {
  constructor(saved) { this.map = {}; this.names = null; for (const [id, , code] of ACTIONS) this.map[id] = typeof saved?.[id] === 'string' ? saved[id] : code; this.index(); }
  index() { this.by = {}; for (const id in this.map) this.by[this.map[id]] = id; for (const c in SPARE) this.by[c] ||= SPARE[c]; }
  // Only what differs from the defaults is worth saving.
  get changes() { return Object.fromEntries(ACTIONS.filter(([id, , c]) => this.map[id] !== c).map(([id]) => [id, this.map[id]])); }
  action(code) { return this.by[norm(code)] || null; }
  // Null if the key can be used; otherwise why not.
  refuse(code) { return /^(Escape|Meta|OS|ContextMenu|F\d|PrintScreen|Pause|ScrollLock|Audio|Media|Browser|Launch|Unidentified|$)/.test(code) ? 'The browser keeps that key for itself. Pick another.' : null; }
  holder(id, code) { code = norm(code); return Object.keys(this.map).find(k => k !== id && this.map[k] === code) || null; }
  set(id, code) { this.map[id] = norm(code); this.index(); }
  swap(id, code) { const other = this.holder(id, code); if (other) this.map[other] = this.map[id]; this.set(id, code); return other; }
  reset() { for (const [id, , c] of ACTIONS) this.map[id] = c; this.index(); }
  label(id) { return LABEL[id]; }
  // The keyboard's own letters where the browser will say what they are, so an AZERTY board reads right.
  name(code) { return NAMES[code] || (this.names?.get(code) || code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ')).toUpperCase(); }
  of(id) { return this.name(this.map[id]); }
  // Puts the player's own keys into a sentence: "{use} opens doors".
  fill(t) { return String(t).replace(/\{(\w+)\}/g, (m, id) => id in this.map ? this.of(id) : m); }
}
