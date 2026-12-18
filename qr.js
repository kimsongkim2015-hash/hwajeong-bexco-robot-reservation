// QR Code version 5, error correction L, byte mode, mask 0.
function drawShareQr(target, value) {
  const bytes = new TextEncoder().encode(value);
  if (bytes.length > 106) throw Error("주소가 너무 깁니다.");
  const bits = [];
  const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  put(4, 4); put(bytes.length, 8);
  for (const b of bytes) put(b, 8);
  put(0, Math.min(4, 864 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => a * 2 + b, 0));
  for (let p = 0; data.length < 108; p++) data.push(p % 2 ? 0x11 : 0xec);
  function mul(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11d);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }
  const divisor = Array(26).fill(0);
  divisor[25] = 1;
  let root = 1;
  for (let i = 0; i < 26; i++) {
    for (let j = 0; j < 26; j++) {
      divisor[j] = mul(divisor[j], root);
      if (j + 1 < 26) divisor[j] ^= divisor[j + 1];
    }
    root = mul(root, 2);
  }
  const rem = Array(26).fill(0);
  for (const b of data) {
    const factor = b ^ rem.shift();
    rem.push(0);
    for (let j = 0; j < 26; j++) rem[j] ^= mul(divisor[j], factor);
  }
  const words = data.concat(rem);
  const size = 37;
  const grid = Array.from({length:size}, () => Array(size).fill(false));
  const fixed = Array.from({length:size}, () => Array(size).fill(false));
  function set(x, y, v) {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    grid[y][x] = !!v; fixed[y][x] = true;
  }
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3,3],[size-4,3],[3,size-4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      set(cx + dx, cy + dy, d !== 2 && d !== 4);
    }
  }
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
    set(30 + dx, 30 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  const format = 0x77c4, bit = i => (format >>> i) & 1;
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8,7,bit(6)); set(8,8,bit(7)); set(7,8,bit(8));
  for (let i = 9; i < 15; i++) set(14-i,8,bit(i));
  for (let i = 0; i < 8; i++) set(size-1-i,8,bit(i));
  for (let i = 8; i < 15; i++) set(8,size-15+i,bit(i));
  set(8,size-8,true);
  let pos = 0, up = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let i = 0; i < size; i++) {
      const y = up ? size - 1 - i : i;
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        if (fixed[y][x]) continue;
        const value = pos < words.length * 8 ? (words[pos >>> 3] >>> (7 - (pos & 7))) & 1 : 0;
        grid[y][x] = !!(value ^ ((x + y) % 2 === 0 ? 1 : 0));
        pos++;
      }
    }
    up = !up;
  }
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 45 45");
  svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "예약 페이지 공유 QR");
  const bg = document.createElementNS(ns, "rect");
  bg.setAttribute("width","45"); bg.setAttribute("height","45"); bg.setAttribute("fill","white");
  svg.append(bg);
  let path = "";
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++)
    if (grid[y][x]) path += `M${x+4},${y+4}h1v1h-1z`;
  const shape = document.createElementNS(ns, "path");
  shape.setAttribute("d",path); shape.setAttribute("fill","#111");
  svg.append(shape); target.replaceChildren(svg);
}
