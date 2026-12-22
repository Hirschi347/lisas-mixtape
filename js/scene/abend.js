// Hochsommer-Abend (Lisas Zimmer): tiefe Sonne fällt durchs Fenster, Staub tanzt im Licht, die Ecken liegen im Schatten.
//
// Leistung (Handy!): eine einzige zusätzliche Lichtquelle ohne Schattenwurf (das Fenster steckt als Bild im Licht),
// eine Punktwolke und EIN bildschirmfüllendes Rechteck in derselben 3D-Szene – keine zweite Render-Runde und keine
// weitere HTML-Ebene (die kostete in tests/bildrate.mjs messbar Bilder).
import * as THREE from 'three';

function zufall(seed) {
  let a = seed | 0;
  return () => { a = (a * 1664525 + 1013904223) | 0; return ((a >>> 8) & 0xffff) / 65536; };
}

/** Das Licht hinter dem Fenster: helle Scheiben, Sprossen und ein paar Blätter davor, alles weichgezeichnet. */
function fensterBild() {
  const N = 512, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d'), r = zufall(12);
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  for (const [x, y, w, h] of [[8, 110, 152, 290], [180, 110, 152, 290], [352, 110, 152, 290]]) {
    const s = 13, pw = (w - s) / 2, ph = (h - 2 * s) / 3;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
      const v = g.createLinearGradient(0, y, 0, y + h);
      v.addColorStop(0, '#ffd9a0'); v.addColorStop(1, '#ff9a4c');
      g.fillStyle = v; g.fillRect(x + i * (pw + s), y + j * (ph + s), pw, ph);
    }
  }
  // Zweige vor dem Fenster
  g.fillStyle = 'rgba(0,0,0,0.72)';
  for (let i = 0; i < 70; i++) {
    const x = r() * N, y = 100 + r() * r() * 300;
    g.save(); g.translate(x, y); g.rotate(r() * Math.PI);
    g.beginPath(); g.ellipse(0, 0, 16 + r() * 13, 5 + r() * 5, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
  // weich machen: klein und wieder groß zeichnen (ctx.filter kann Safari nicht)
  const k = document.createElement('canvas');
  k.width = k.height = 170;
  const kg = k.getContext('2d');
  kg.imageSmoothingQuality = 'high'; kg.drawImage(c, 0, 0, 170, 170);
  g.imageSmoothingQuality = 'high'; g.drawImage(k, 0, 0, N, N);
  k.width = k.height = 0;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * @param {THREE.Object3D} root  Raum
 * @param {{sonne:string, sonneStaerke:number, dunst:string, dunstStaerke:number, ecken:number, staub:number}} A Werte aus design.json → farben.abend
 */
export function createAbend(root, A) {
  const sonne = new THREE.SpotLight(A.sonne, A.sonneStaerke, 0, 0.5, 0.35, 0);
  sonne.position.set(17, 14.5, 20);
  sonne.target.position.set(2.6, 10.4, -1.5);
  sonne.map = fensterBild();
  root.add(sonne, sonne.target);

  // Staub: langsam treibende Körnchen, die im Licht aufglimmen
  const r = zufall(77), n = Math.max(0, Math.round(A.staub)), pos = new Float32Array(n * 3), art = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = -9 + r() * 23; pos[i * 3 + 1] = 6.5 + r() * 8; pos[i * 3 + 2] = -1 + r() * 4.2;
    art[i * 2] = r(); art[i * 2 + 1] = r();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('art', new THREE.BufferAttribute(art, 2));
  const zeit = { value: 0 };
  const staub = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { zeit, farbe: { value: new THREE.Color(A.dunst).convertLinearToSRGB() }, px: { value: 1 } },
    vertexShader: `attribute vec2 art; uniform float zeit, px; varying float glimm;
      void main() {
        vec3 p = position; float w = art.x * 6.283;
        p.x += sin(zeit * .11 + w) * .5; p.y += sin(zeit * .07 + w * 3.) * .45; p.z += cos(zeit * .09 + w * 2.) * .3;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(px * (.012 + .022 * art.y) / -mv.z, 1.5, px * .009);
        glimm = (.25 + .75 * pow(.5 + .5 * sin(zeit * (.3 + art.y * .5) + w * 5.), 2.)) * smoothstep(.7, 1.6, -mv.z);
      }`,
    fragmentShader: `uniform vec3 farbe; varying float glimm;
      void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(farbe, glimm * .55 * smoothstep(1., .1, d)); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  staub.frustumCulled = false; staub.renderOrder = 900; staub.raycast = () => {};
  staub.onBeforeRender = (rend) => { const c = rend.getContext(); staub.material.uniforms.px.value = c.drawingBufferHeight; };
  root.add(staub);

  // Abendstimmung über dem ganzen Bild: Ergebnis = Bild × Alpha (dunkle Ecken) + RGB (goldener Dunst und Sonnenstrahlen)
  const u = { zeit, dunst: { value: new THREE.Color(A.dunst).convertLinearToSRGB() }, dunstStaerke: { value: A.dunstStaerke }, ecken: { value: A.ecken }, ruhe: { value: 1 } };
  const schleier = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 48, 48), new THREE.ShaderMaterial({
    uniforms: u,
    // Gerechnet wird nur an den Gitterpunkten, dazwischen wird überblendet – spart auf dem Handy viel Zeit
    vertexShader: `varying vec4 stimmung; uniform vec3 dunst; uniform float zeit, dunstStaerke, ecken, ruhe;
      void main() {
        vec2 p = position.xy;
        float rand = smoothstep(.45, 1.5, length(p * vec2(.95, .9) - vec2(.12, .08)));
        // Strahlen fächern von rechts oben auf
        vec2 q = p - vec2(1.5, 1.35);
        float w = atan(q.y, q.x), weg = length(q);
        float s = sin(w * 17. + zeit * .05) * .5 + sin(w * 29. - zeit * .08) * .3 + sin(w * 7. + zeit * .03) * .4;
        float strahl = smoothstep(.05, 1., s) * (1. - smoothstep(.5, 3.3, weg));
        float schein = 1. - smoothstep(.2, 3., weg);
        stimmung = vec4(dunst * dunstStaerke * ruhe * (schein * .55 + strahl * .6), 1. - ecken * ruhe * rand);
        gl_Position = vec4(p, 0., 1.);
      }`,
    fragmentShader: 'varying vec4 stimmung; void main() { gl_FragColor = stimmung; }',
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  }));
  schleier.frustumCulled = false; schleier.renderOrder = 1000; schleier.raycast = () => {};
  root.add(schleier);

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    sonne, staub, schleier,
    /** Beim Gestalten und in der Hand weniger Stimmung, damit Farben gut erkennbar bleiben. */
    tick(dt, ansicht) {
      if (!still) zeit.value += dt;
      const ziel = ansicht === 'studio' || ansicht === 'hand' ? 0.55 : 1;
      u.ruhe.value += (ziel - u.ruhe.value) * Math.min(1, dt * 3);
    },
  };
}
