// Das Bild der Startseite: ein Kamm, der dem Preis folgt, unter dem Himmel der gewählten Stunde. Sonne und Mond stehen, wo sie dann wirklich
// stehen, die Wolken ziehen mit dem Wind der Vorhersage. Bekommt nur Zahlen (app.js) und kennt keine Bedienung.
'use strict';

// ---- Farbe: Stützstellen nach Sonnenhöhe, gemischt in OKLab ----
const Farbe = (() => {
  const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  const lab = hex => {
    const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
  };
  const hex = ([L, a, b]) => {
    const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    return '#' + [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]
      .map(c => Math.round(255 * Math.min(1, Math.max(0, c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055))).toString(16).padStart(2, '0')).join('');
  };
  //            Sonne°  Zenit      Mitte      Horizont   beschienen Schatten   Tiefe      Dunst
  const HELL = [[-16, '#081230', '#14255a', '#3d5795', '#8aa3d8', '#2c4078', '#0c1638', '#7d95cc'],
    [-9, '#0c193f', '#1c3068', '#6070a6', '#8e9fd2', '#34457f', '#101c44', '#8c9acb'],
    [-5, '#12224f', '#2b427f', '#b08aa0', '#c9a6b8', '#465389', '#172552', '#b7a0b9'],
    [-1, '#182f61', '#2f4b86', '#eba79b', '#f0c3c4', '#5d6b9e', '#20325f', '#d9afc0'],
    [4, '#1c427b', '#305d97', '#f3cfc6', '#f5e4e9', '#7c92bd', '#294570', '#e2d1de'],
    [10, '#1f4e8f', '#3265a1', '#dfe6ea', '#faf7f6', '#8fabd0', '#305280', '#e6ebf1'],
    [20, '#205397', '#3267a5', '#d2e4f1', '#ffffff', '#96b4d8', '#335887', '#e6eff6']].map(([e, ...c]) => [e, c.map(lab)]);
  const DUNKEL = HELL.map(([e, c]) => [e, c.map(([L, a, b], i) => [L * [.72, .8, .86, .86, .78, .62, .84][i], a * .95, b * .95])]);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  return { hex, palette(el, dunkel) {
    const P = dunkel ? DUNKEL : HELL; let n = P.findIndex(p => p[0] > el); if (n < 0) return P.at(-1)[1]; if (!n) return P[0][1];
    let t = (el - P[n - 1][0]) / (P[n][0] - P[n - 1][0]); t = t * t * (3 - 2 * t) * .5 + t * .5;
    return P[n][1].map((c, i) => mix(P[n - 1][1][i], c, t));
  }, hell(farben, masse, y) {                                      // Helligkeit des Himmels in der Höhe y (0 bis 1): entscheidet über helle oder dunkle Schrift
    const o = Math.min(1, Math.max(0, y / masse[0])), u = Math.min(1, Math.max(0, (y - masse[0]) / (masse[1] - masse[0]))), a = o * o * (3 - 2 * o) * .6 + o * .4, b = u * u * (1.8 - .8 * u);
    return (farben[0][0] + (farben[1][0] - farben[0][0]) * a) * (1 - b) + farben[2][0] * b;
  } };
})();

// ---- Sonne und Mond über der Mitte Deutschlands ----
const Gestirn = ms => {
  const G = Math.PI / 180, n = ms / 864e5 + 2440587.5 - 2451545, sin = x => Math.sin(x * G), cos = x => Math.cos(x * G), e = 23.439 - 4e-7 * n, stern = 280.46062 + 360.98564737 * n + 10.45, br = 51.16;
  const ort = (l, b) => {
    const ra = Math.atan2(sin(l) * cos(e) - Math.tan(b * G) * sin(e), cos(l)) / G, dek = Math.asin(sin(b) * cos(e) + cos(b) * sin(e) * sin(l)) / G, w = stern - ra;
    return { hoehe: Math.asin(sin(br) * sin(dek) + cos(br) * cos(dek) * cos(w)) / G, tagbogen: Math.acos(Math.max(-1, Math.min(1, -Math.tan(br * G) * Math.tan(dek * G)))) / G, w: Math.atan2(sin(w), cos(w)) / G };
  };
  const g = 357.528 + .9856003 * n, ls = 280.46 + .9856474 * n + 1.915 * sin(g) + .02 * sin(2 * g), M = 134.963 + 13.064993 * n, F = 93.272 + 13.22935 * n, D = 297.85 + 12.190749 * n;
  const lm = 218.316 + 13.176396 * n + 6.289 * sin(M) + 1.274 * sin(2 * D - M) + .658 * sin(2 * D) - .186 * sin(g), bm = 5.128 * sin(F);
  return { sonne: ort(ls, 0), mond: ort(lm, bm), phase: ((lm - ls) % 360 + 360) % 360 };       // phase: 0 Neumond, 180 Vollmond
};

const SCHATTIERER = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 G; uniform float D, M, ZEIT;
uniform sampler2D T;         // Zeile 0: Kamm, Grenzen, Vorhersage; Zeile 1: geglättet; im Tagesblatt 2 bis 8: Farben je Spalte (dazu Nacht und Sonnenhöhe)
uniform vec3 F[7];           // Zenit, Mitte, Horizont, beschienen, Schatten, Tiefe, Dunst (OKLab)
uniform float V;             // 1: Tagesblatt, der Himmel läuft mit der Uhrzeit von links nach rechts
uniform vec4 H;              // Textende, Horizont, Grund, Landhöhe
uniform vec4 S;              // Sonne x, y, Sichtbarkeit, Höhe
uniform vec4 O;              // Mond x, y, Sichtbarkeit, Phase (rad)
uniform vec4 L;              // Licht x0, x1, Stärke
uniform vec4 X;              // Schrift: Unterkante der Uhrzeit, deren rechter Rand, rechter Rand darunter (dort keine Sterne)
uniform vec4 A;              // jetzt x, Ende x, Nacht, Wind
out vec4 aus;
vec3 C[7];
float hash(vec2 p){ vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float rausch(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * rausch(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
vec3 rgb(vec3 c){ float l = c.x + .3963377774*c.y + .2158037573*c.z, m = c.x - .1055613458*c.y - .0638541728*c.z, s = c.x - .0894841775*c.y - 1.291485548*c.z; l*=l*l; m*=m*m; s*=s*s;
  return max(vec3(0), vec3(4.0767416621*l - 3.3077115913*m + .2309699292*s, -1.2684380046*l + 2.6097574011*m - .3413193965*s, -.0041960863*l - .7034186147*m + 1.707614701*s)); }
vec3 srgb(vec3 c){ return mix(12.92*c, 1.055*pow(max(c, vec3(1e-5)), vec3(1./2.4)) - .055, step(.0031308, c)); }
vec4 sp(float x, int r){ float u = clamp(x + M, 0., G.x + 2.*M - 2.), i = floor(u); return mix(texelFetch(T, ivec2(int(i), r), 0), texelFetch(T, ivec2(int(i)+1, r), 0), u - i); }
float abstand(float y, float a, float b, float c){                  // Abstand zur Linie durch drei benachbarte Spalten, unter ihr positiv: auch an steilen Flanken und Spitzen gleichmäßig
  vec2 q = vec2(0., y - b), l = vec2(-1., a - b), r = vec2(1., c - b);
  return sign(q.y) * min(length(q - l * clamp(dot(q, l) / dot(l, l), 0., 1.)), length(q - r * clamp(dot(q, r) / dot(r, r), 0., 1.)));
}
vec3 himmel(vec2 p){
  float o = clamp(p.y / H.x, 0., 1.), u = clamp((p.y - H.x) / (H.y - H.x), 0., 1.);
  return mix(mix(C[0], C[1], o*o*(3.-2.*o)*.6 + o*.4), C[2], u*u*(1.8 - .8*u));
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, G.y * D - gl_FragCoord.y) / D;
  float nacht = A.z, hoehe = S.w;
  if (V > 0.) { for (int k = 0; k < 7; k++) C[k] = sp(p.x, 2 + k).xyz; nacht = sp(p.x, 2).w; hoehe = sp(p.x, 3).w; } else C = F;
  vec4 c = sp(p.x, 0);                                             // Kamm, unten, oben, Vorhersage
  vec4 cl = sp(p.x - 1., 0), cr = sp(p.x + 1., 0); float du = abstand(p.y, cl.y, c.y, cr.y), don = abstand(p.y, cl.z, c.z, cr.z);      // zur unteren und oberen Grenze
  float px = 1. / D, d = p.y - c.x, dk = abstand(p.y, cl.x, c.x, cr.x), ende = smoothstep(-10., 150., p.x - A.y), gold = L.z;
  vec3 h = himmel(p), f;
  // Himmel
  float wolke = fbm(vec2(p.x * .0026 - ZEIT * .010 * (.3 + A.w), p.y * .021 + 3.)), band = smoothstep(H.x - 4., H.x + 90., p.y) * (1. - smoothstep(H.y - 20., H.y + 120., p.y));
  h = mix(h, C[6], smoothstep(.40, .86, wolke) * band * (.08 + .28 * A.w));
  f = rgb(h);
  float rs = length(p - S.xy), rm = length(p - O.xy);
  vec3 sf = mix(vec3(1., .47, .34), vec3(1., .93, .84), smoothstep(0., 12., S.w));
  f += sf * S.z * (.40 * exp(-rs / 40.) * mix(.1, 1., smoothstep(H.x - 14., H.x + 46., p.y)) + .26 * exp(-rs / 170.) * mix(.08, 1., smoothstep(H.x - 24., H.x + 110., p.y))) + mix(sf, vec3(1.), .55) * S.z * exp(-rs * rs / 230.) * .55;
  if (nacht > 0.) {
    vec2 z = p / 5.; vec2 iz = floor(z), fz = fract(z) - .5; float st = hash(iz + 7.);
    if (st > .972) { vec2 v = (vec2(hash(iz + 1.3), hash(iz + 4.7)) - .5) * .6; float gr = (st - .972) / .028; gr *= gr; f += vec3(.84, .90, 1.) * nacht * (1. - smoothstep(H.y - 210., H.y - 20., p.y)) * smoothstep(.10 + .13 * gr, .0, length(fz - v)) * (.10 + .80 * gr * gr) * (1. - .85 * c.w * smoothstep(-1., 1., don)) * max(smoothstep(0., 60., p.x - (p.y < X.x ? X.y : X.z)), smoothstep(H.x - 4., H.x + 40., p.y)); }
  }
  if (O.z > 0.) {
    float R = G.x < 700. ? 12. : 15.; vec2 q = (p - O.xy) / R; float rr = dot(q, q);
    float voll = .5 - .5 * cos(O.w);
    f += vec3(.60, .74, 1.) * O.z * voll * (.20 * exp(-rm / 16.) + .12 * exp(-rm / 110.));
    if (rr < 1.15) {
      vec3 n = vec3(q, sqrt(max(0., 1. - rr))); vec3 li = vec3(sin(O.w), 0., -cos(O.w));
      float hell = smoothstep(-.06, .16, dot(n, li)), see = smoothstep(.30, .72, fbm(q * 1.15 + vec2(8.3, 1.9))) * .52 + (fbm(q * 4.5 + 2.) - .5) * .10;
      vec3 m = vec3(.76, .80, .92) * (1.06 - see) * (.80 + .20 * n.z);
      f = 1. - (1. - min(f, vec3(1.))) * (1. - min(m, vec3(1.)) * hell * O.z * smoothstep(1. + .9 / R, 1. - .9 / R, sqrt(rr)));
    }
  }
  // Dunst über dem Kamm: 80-%-Bereich der Vorhersage
  if (c.w > 0. && dk < 1.) {
    float hoch = max(c.x - c.z, 1.), t = clamp(-d / hoch, 0., 1.), innen = smoothstep(-.75, .75, don);
    float zug = fbm(vec2(p.x * .012 - ZEIT * .03 * (.3 + A.w), p.y * .03 + 9.));
    float al = c.w * innen * mix(.58, .30, t) * (.90 + .20 * zug) * (1. - ende);
    f = mix(f, rgb(mix(C[6], C[4], .30 * (1. - t))), al);
    f += rgb(C[6]) * c.w * (1. - ende) * .20 * smoothstep(1.4, 0., abs(don));
  }
  // Land
  float land = smoothstep(-.6 * px, .6 * px, dk);
  if (land > 0.) {
    float ri = clamp((mix(O.x, S.x, smoothstep(-8., -2., hoehe)) - p.x) / (G.x * .22), -1., 1.), schein = mix(mix(.25, .9, O.z * (.5 - .5 * cos(O.w))), 1., smoothstep(-8., 0., hoehe));
    float wand = ri * (14. * (1. - exp(-d / 26.)) + d * .42) * clamp(G.x / 900., .16, 1.);
    vec4 b = sp(p.x + wand, 1), b2 = sp(p.x + wand + 2., 1); vec3 nei = (b2.xyz - b.xyz) * .5;
    float n = mix(mix(nei.x, nei.y, smoothstep(0., 34., d)), nei.z, smoothstep(26., 150., d)); n /= sqrt(1. + n * n * 1.5);      // steile Flanken leuchten nicht härter als flache
    float seite = smoothstep(-.55, .75, n * ri * 2.2 * clamp(G.x / 900., .5, 1.) + .12), bw = min(112., H.w * .36), bo = clamp((p.y - H.z + bw) / (bw - 12.), 0., 1.), boden = bo*bo*bo*(bo*(bo*6.-15.)+10.) * mix(.97, .45, nacht), tief = 1. - (1. - clamp(d / (H.w * .78), 0., 1.)) * (1. - boden);
    vec3 l = mix(C[4], C[3], seite * schein * mix(.80, .0, smoothstep(0., .62, tief)));
    l = mix(l, C[5], tief * (1.6 - .6 * tief));
    l = mix(l, C[3], .55 * schein * exp(-d / 5.) * (.35 + .65 * seite) * (1. - .7 * boden));
    float unter = c.y - c.x;                                       // unter dem Kamm bis zur unteren Grenze ebenfalls Dunst
    if (c.w > 0.) { float w = c.w * (1. - .8 * boden) * (1. - ende), q = du; l = mix(l, C[6], w * (.40 * smoothstep(.75, -.75, q) + .42 * smoothstep(1.5, 0., abs(q)) * smoothstep(1., 5., unter))); }
    float alt = smoothstep(26., -26., p.x - A.x);                  // Vergangenes liegt blasser
    l = mix(l, mix(h, C[4], .5), alt * mix(.42 * exp(-d / 24.), .55 * exp(-d / 150.), V));
    vec3 lf = rgb(l);
    float rw = clamp(H.w * .2, 26., 48.), we = .6 + d * .10, kern = smoothstep(L.x - we, L.x + we, p.x) * smoothstep(L.y + we, L.y - we, p.x);
    vec3 warm = mix(vec3(.58, .70, 1.), vec3(1., .62, .20), gold);
    float dx = max(0., max(L.x - p.x, p.x - L.y)), gr0 = length(vec2(dx, d * .8)), schacht = kern * (.34 * exp(-d / 9.) + .40 * exp(-d * d / (rw * rw))) + .42 * exp(-gr0 / 15.) + .16 * exp(-gr0 / 46.);
    lf = mix(lf, warm, clamp(schacht * mix(.62, 1., gold), 0., .95) * (1. - .72 * smoothstep(H.z - 16., H.z + 5., p.y)));
    lf = mix(lf, rgb(mix(h, C[4], .25 + .35 * tief)), ende * (1. - smoothstep(.15, 1., tief)));
    f = mix(f, lf, land);
  }
  // Der Grat trägt den Preis und ist die klarste Linie im Bild: hell in der Nacht, dunkel vor dem hellen Himmel des Tages
  f = mix(f, rgb(mix(mix(C[3], vec3(1., 0., 0.), .5), C[5], smoothstep(.70, .84, C[2].x))), .9 * (1. - ende) * smoothstep(1.35, .45, abs(dk + .2)));
  // Das Licht
  float xk = clamp(p.x, L.x, L.y);
  float xm = .5 * (L.x + L.y), gr = length(vec2(max(0., abs(p.x - xm) - .5 * (L.y - L.x) + 3.), p.y - mix(sp(xk, 1).x, sp(xm, 0).x, .35)));
  f += mix(vec3(.22, .28, .42), vec3(1., .60, .20), gold) * mix(.5, 1., gold) * (.46 * exp(-gr / 9.) + .24 * exp(-gr / 30.)) + vec3(1., .72, .40) * gold * .045 * exp(-gr / 120.);
  f = mix(f, mix(vec3(.92, .95, 1.), vec3(1., .95, .78), gold), smoothstep(2.4, 1.2, length(vec2(p.x - xk, dk))) * smoothstep(28., 36., L.y - L.x));      // unter dem Griff keine Linie: Sie schaute an ihm vorbei
  if (V == 0.) f = mix(rgb(C[0]), f, smoothstep(0., 48., p.y));      // ganz oben genau die Farbe der Statusleiste: keine Naht
  f = srgb(f / (1. + max(0., max(f.r, max(f.g, f.b)) - 1.) ));
  f += (hash(gl_FragCoord.xy + fract(ZEIT)) - .5) * .011;
  aus = vec4(f, 1.);
}`;

// verloren: Der Browser hat den Grafikspeicher entzogen (oft im Hintergrund), wieder: Er ist zurück, alles muss neu gezeichnet werden
const Landschaft = (leinwand, verloren, wieder) => {
  const gl = leinwand.getContext('webgl2', { alpha: false, antialias: false });
  if (!gl) return null;                                             // ohne WebGL zeichnet app.js dasselbe Bild als SVG
  let U = null;
  const baue = () => {
    const prog = gl.createProgram();
    for (const [art, text] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }'], [gl.FRAGMENT_SHADER, SCHATTIERER]]) {
      const s = gl.createShader(art); gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { if (!gl.isContextLost()) console.error(gl.getShaderInfoLog(s)); return false; }
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    U = Object.fromEntries(['G', 'D', 'M', 'ZEIT', 'F', 'V', 'H', 'S', 'O', 'L', 'A', 'X'].map(n => [n, gl.getUniformLocation(prog, n)]));
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [n, v] of [['MIN_FILTER', gl.NEAREST], ['MAG_FILTER', gl.NEAREST], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${n}`], v);
    gl.bindVertexArray(gl.createVertexArray()); return true;
  };
  if (!baue()) return null;
  leinwand.addEventListener('webglcontextlost', e => { e.preventDefault(); U = null; verloren(); });
  leinwand.addEventListener('webglcontextrestored', () => { if (baue()) wieder(); });
  return (z, neu) => {
    if (!U) return;
    const w = Math.round(z.B * z.dpr), h = Math.round(z.H * z.dpr);
    if (leinwand.width !== w || leinwand.height !== h) { leinwand.width = w; leinwand.height = h; }
    gl.viewport(0, 0, w, h);
    if (neu) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, z.n, z.verlauf ? 9 : 2, 0, gl.RGBA, gl.FLOAT, z.spalten);
    gl.uniform2f(U.G, z.B, z.H); gl.uniform1f(U.D, z.dpr); gl.uniform1f(U.M, z.rand); gl.uniform1f(U.ZEIT, z.zeit); gl.uniform1f(U.V, z.verlauf ? 1 : 0);
    gl.uniform3fv(U.F, z.farben.flat());
    gl.uniform4f(U.H, ...z.masse); gl.uniform4f(U.S, ...z.sonne); gl.uniform4f(U.O, ...z.mond); gl.uniform4f(U.L, ...z.licht); gl.uniform4f(U.A, ...z.lage); gl.uniform4f(U.X, ...z.schrift, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
};
