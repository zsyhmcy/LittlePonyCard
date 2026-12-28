// 两张薄膜共用一圈封边，内侧由卡片撑起。没有 WebGL 时沿用 CSS 模型。
const pouch = document.querySelector('.pouch');
const gl = pouch.getContext('webgl', { antialias: true, alpha: true });

const vertexShader = `
  attribute vec2 uv;
  uniform float angle;
  uniform float side;
  varying vec2 printUV;
  varying vec3 normal;
  varying vec3 position;

  // 袋宽为 1。中部平缓，贴近卡片四角时突然收紧，外缘压合。
  vec3 surface(vec2 p) {
    vec2 q = p * 2.0 - 1.0;
    float x = abs(q.x);
    float y = abs(q.y);
    float seal = smoothstep(0.865, 0.93, y);
    float body = (1.0 - smoothstep(0.78, 1.0, x))
               * (1.0 - smoothstep(0.69, 0.91, y));
    float bulge = 0.052 + 0.033 * (1.0 - x*x) * (1.0 - y*y);
    float shoulder = smoothstep(0.56, 0.76, y) * (1.0 - seal);
    float fold = sin(18.0*q.x + 8.0*q.y + 2.0*sin(5.0*q.x))
               + 0.45*sin(37.0*q.x - 16.0*q.y);
    float crease = sin(32.0*q.y + 12.0*x + 2.0*sin(9.0*q.y));
    float depth = body * bulge + 0.008 * shoulder * fold
                + 0.005 * smoothstep(0.64, 0.9, x) * crease;
    depth *= (1.0 - smoothstep(0.9, 1.0, x)) * (1.0 - seal);
    depth += 0.002 * seal * sin(q.x * 13.0 + q.y * 3.0);
    float width = 1.0 - 0.04 * (1.0 - seal) * (0.6 + 0.4*cos(6.0*q.y));
    float lip = seal * (0.006*sin(6.0*q.x) + 0.002*sin(17.0*q.x));
    return vec3(0.5*q.x*width, -q.y*0.8333 + lip, depth);
  }

  vec3 rotate(vec3 p) {
    float c = cos(angle), s = sin(angle);
    vec3 turned = vec3(c*p.x + s*p.z, p.y, c*p.z - s*p.x);
    return vec3(turned.x, turned.y*0.998 - turned.z*0.063,
                turned.z*0.998 + turned.y*0.063);
  }

  void main() {
    vec3 p = surface(uv);
    vec3 dx = surface(uv + vec2(0.003, 0.0)) - surface(uv - vec2(0.003, 0.0));
    vec3 dy = surface(uv + vec2(0.0, 0.003)) - surface(uv - vec2(0.0, 0.003));
    normal = rotate(normalize(cross(dy, dx)) * vec3(1.0, 1.0, side));
    position = rotate(p * vec3(1.0, 1.0, side));
    printUV = vec2(side > 0.0 ? uv.x : 1.0 - uv.x, uv.y);
    gl_Position = vec4(position.xy / vec2(0.6, 0.9333), -position.z,
                       1.0 - position.z * 0.23);
  }
`;

const fragmentShader = `
  precision highp float;
  uniform sampler2D artwork;
  uniform float angle;
  varying vec2 printUV;
  varying vec3 normal;
  varying vec3 position;

  void main() {
    vec2 uv = printUV;
    float end = min(uv.y, 1.0 - uv.y);
    float rib = sin(uv.x * 420.0);
    if (end < 0.004 + 0.002 * rib) discard;
    vec3 color = texture2D(artwork, vec2(uv.x, (uv.y - 0.05) / 0.9)).rgb;
    if (end < 0.05) {
      color = vec3(0.70, 0.87, 0.88) + 0.09 * rib;
      color += 0.12 * cos(uv.x*15.0 + uv.y*5.0);
      color -= 0.16 * smoothstep(0.035, 0.049, end);
    }
    vec3 n = normalize(normal);
    vec3 eye = normalize(vec3(0.0, 0.0, 4.3) - position);
    vec3 light = normalize(vec3(-0.55, 0.75, 1.0));
    float diffuse = max(0.0, dot(n, light));
    float gloss = pow(max(0.0, dot(n, normalize(eye + light))), 48.0);
    float rim = pow(1.0 - max(0.0, dot(n, eye)), 3.0);
    float sweep = dot(position.xy, vec2(1.0, 0.48)) + 0.76*sin(angle*2.0);
    float shine = exp(-sweep*sweep*65.0) * 0.11;
    color *= 0.66 + diffuse * 0.4;
    color += gloss * 0.31 + rim * 0.34 + shine;
    gl_FragColor = vec4(color, 1.0);
  }
`;

function compile(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader));
  }
  return shader;
}

function loadTexture(path) {
  const image = new Image();
  image.src = path;
  return image.decode().then(() => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    return texture;
  });
}

function createMesh() {
  const columns = 64;
  const rows = 96;
  const vertices = [];
  const indices = [];
  for (let y = 0; y <= rows; y++) {
    for (let x = 0; x <= columns; x++) {
      vertices.push(x / columns, y / rows);
      if (x === columns || y === rows) continue;
      const a = y * (columns + 1) + x;
      const b = a + columns + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  return indices.length;
}

// 静态站点直接使用 WebP。file:// 下 WebGL 需要内嵌贴图。
async function getPackTextures() {
  if (location.protocol !== 'file:') {
    return ['../assets/pack/fx03-pack-web.webp', '../assets/pack/fx03-back-web.webp'];
  }
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '../assets/pack/offline-textures.js';
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  return pouchTextures;
}

async function showPouch() {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexShader));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentShader));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program));
  }
  gl.useProgram(program);
  const count = createMesh();
  const uv = gl.getAttribLocation(program, 'uv');
  gl.enableVertexAttribArray(uv);
  gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.DEPTH_TEST);
  const side = gl.getUniformLocation(program, 'side');
  const angle = gl.getUniformLocation(program, 'angle');
  const textures = await getPackTextures();
  const [front, back] = await Promise.all(textures.map(loadTexture));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const showcase = document.querySelector('.showcase');
  let frame;
  function render(time) {
    if (document.hidden || showcase.open) return;
    const phase = (time % 5000) / 5000;
    const turn = Math.max(0, 2 * phase - 1);
    const rotation = (1 - Math.cos(turn * Math.PI)) / 2;
    const yaw = (Math.floor(time / 5000) % 2 + rotation) * Math.PI;
    gl.uniform1f(angle, reduced.matches ? 0 : yaw - 0.21 + 0.09 * Math.sin(phase * 2 * Math.PI));
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const [direction, texture] of [[1, front], [-1, back]]) {
      gl.uniform1f(side, direction);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    }
    if (!reduced.matches) frame = requestAnimationFrame(render);
  }
  function resize() {
    cancelAnimationFrame(frame);
    const scale = Math.min(devicePixelRatio, 2);
    pouch.width = Math.round(pouch.clientWidth * scale);
    pouch.height = Math.round(pouch.clientHeight * scale);
    gl.viewport(0, 0, pouch.width, pouch.height);
    render(performance.now());
  }
  pouch.hidden = false;
  new ResizeObserver(resize).observe(pouch);
  reduced.addEventListener('change', resize);
  document.addEventListener('visibilitychange', resize);
  new MutationObserver(resize).observe(showcase, { attributes: true, attributeFilter: ['open'] });
  pouch.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame);
    pouch.hidden = true;
  });
}

if (gl) showPouch().catch(error => console.warn('使用备用卡包模型', error));
