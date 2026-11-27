/* The same point groups form the tree and occupy the surrounding stage. */
(() => {
  'use strict';
  const TAU = 2 * Math.PI;
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const smooth = (lo, hi, value) => {
    const p = clamp((value - lo) / (hi - lo));
    return p * p * (3 - 2 * p);
  };
  const mix = (a, b, v) => a + (b - a) * v;
  const polar = (angle, radius, y) => [Math.sin(angle) * radius, y, Math.cos(angle) * radius];
  const radiusAt = y => 2.17 * Math.pow(clamp((2.8 - y) / 5.16), .82);

  const vertex = `
    attribute vec3 aColor;
    attribute vec3 aAway;
    attribute float aSize;
    attribute float aSeed;
    attribute float aKind;
    attribute float aConcert;
    uniform float uTime;
    uniform float uIntro;
    uniform float uScatter;
    uniform float uDPR;
    uniform float uFocus;
    uniform float uConcert;
    uniform float uEmphasis;
    varying vec3 vColor;
    varying float vAlpha;
    varying float vKind;
    void main() {
      float height = clamp((position.y + 2.35) / 5.7, 0.0, 1.0);
      float start = 0.09 + height * 0.53 + aSeed * 0.10;
      float arrival = smoothstep(start, start + 0.22, uIntro);
      float opening = clamp(uScatter * (1.2 - aKind * 0.06), 0.0, 1.0);
      opening = smoothstep(0.0, 1.0, opening);
      float spread = max(1.0 - arrival, opening);
      vec3 distant = aAway;
      float curl = (1.0 - arrival) * (1.0 - uIntro) * 1.4;
      distant.xz = mat2(cos(curl), -sin(curl), sin(curl), cos(curl)) * distant.xz;
      float floatTime = uTime * (0.24 + aSeed * 0.25) + aSeed * 57.0;
      distant += vec3(sin(floatTime), cos(floatTime * 1.37), sin(floatTime * 1.18)) * 0.10;
      vec3 p = mix(position, distant, spread);
      float arc = sin(spread * 3.14159);
      p.x += arc * sin(aSeed * 41.0 + height * 7.0) * 0.76;
      p.y += arc * (0.20 + aSeed * 0.38);
      p.z += arc * cos(aSeed * 41.0 + height * 7.0) * 0.52;
      vec4 eye = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * eye;
      float sparkle = 0.84 + sin(uTime * (0.7 + aSeed * 2.1) + aSeed * 115.0) * 0.16;
      float warmth = smoothstep(0.70, 0.94, uIntro);
      vec3 world = (modelMatrix * vec4(p, 1.0)).xyz;
      float key = smoothstep(-1.8, 2.6, world.x * .68 + world.y * .46 + world.z * .30);
      float rim = smoothstep(-.25, 1.5, -world.x * .82 - world.z * .42);
      float selected = (1.0 - step(.25, abs(aConcert - uConcert))) * uEmphasis * (1.0 - opening);
      gl_PointSize = clamp(aSize * uDPR * 10.8 / max(2.0, -eye.z) * (1.0 + opening * 0.14), 0.9, 25.0);
      vec3 lighting = mix(vec3(.90,.93,1.02), vec3(1.25,1.12,.90), key * warmth);
      lighting += vec3(.17,.04,.24) * rim * warmth;
      vColor = aColor * lighting * mix(0.73, 1.08, warmth) * mix(1.0, sparkle, step(3.5, aKind));
      vColor += vec3(.31,.16,.12) * selected;
      float approach = arrival + arc * 0.48 + opening;
      float visible = clamp(0.06 + approach * 0.88, 0.0, 0.97);
      float nearCamera = smoothstep(1.75, 5.0, -eye.z);
      float substance = 1.0 - (1.0 - step(0.5, aKind)) * opening * 0.54;
      vAlpha = visible * nearCamera * substance * mix(1.0, 0.50, uFocus);
      vKind = aKind;
    }
  `;
  const fragment = `
    varying vec3 vColor;
    varying float vAlpha;
    varying float vKind;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      if (d > 0.98) discard;
      float alpha = 1.0 - smoothstep(0.22, 0.97, d);
      if (vKind > 3.5) {
        float core = 1.0 - smoothstep(0.06, 0.35, d);
        alpha = max(core, alpha * 0.47);
        gl_FragColor = vec4(vColor * (1.0 + core * 0.43), alpha * vAlpha);
      } else {
        if (alpha * vAlpha < 0.072) discard;
        gl_FragColor = vec4(vColor, vAlpha * alpha);
      }
    }
  `;

  function makeParticleData(small, anchorPoints) {
    let state = 20261126;
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    const main = { pos: [], away: [], color: [], size: [], seed: [], kind: [], concert: [] };
    const lights = { pos: [], away: [], color: [], size: [], seed: [], kind: [], concert: [] };
    const counts = small ? .55 : 1;
    const concertDetail = Math.min(1, 5.5 / Math.max(anchorPoints.length, 1));
    const lighting = (base, amount) => base.map(c => clamp(c * amount));
    function append(position, color, size, kind, destination, concert = -1) {
      const y = position[1];
      const azimuth = Math.atan2(position[0], position[2]);
      const lane = (random() - .5) * .62;
      const spreadingAngle = azimuth + y * .27 + lane;
      const radius = kind === 1 ? 2.6 + random() * 1.5 : 1.18 + Math.pow(random(), .62) * 4.85;
      const rise = kind === 1 ? y * .68 + Math.sin(azimuth) * 1.15 + lane : y * .66 + (random() - .5) * 4.8;
      const data = kind >= 4 ? lights : main;
      data.pos.push(...position);
      data.away.push(...(destination || polar(spreadingAngle, radius, rise)));
      data.color.push(...color);
      data.size.push(size);
      data.seed.push(random());
      data.kind.push(kind);
      data.concert.push(concert);
    }
    function sphere(center, shape, color, samples, kind, destination, drift = .22, concert = -1) {
      const fruit = concert >= 0;
      for (let i = 0; i < samples * counts * (fruit ? concertDetail : 1); i++) {
        const y = random() * 2 - 1;
        const theta = random() * TAU;
        const h = Math.sqrt(1 - y * y);
        const x = Math.sin(theta) * h;
        const z = Math.cos(theta) * h;
        const rough = .87 + random() * .16;
        const surfaceLight = Math.max(0, x * .51 + y * .67 + z * .52);
        const illumination = (kind === 2 ? .58 : .41) + surfaceLight * .70;
        const patch = .94 + .11 * Math.cos(theta * 16 + y * 21);
        const lit = lighting(color, illumination * patch);
        if (fruit) {
          const sheen = Math.pow(surfaceLight, 13) * .49;
          lit[0] = mix(lit[0], 1, sheen);
          lit[1] = mix(lit[1], .72, sheen);
          lit[2] = mix(lit[2], .72, sheen);
        }
        append([
          center[0] + shape[0] * x * rough,
          center[1] + shape[1] * y * rough,
          center[2] + shape[2] * z * rough,
        ], lit, (fruit ? 1.85 : 1.35) + random() * 1.55, kind,
          destination?.map((c, axis) => c + [x, y, z][axis] * drift * (.84 + random() * .56)), concert);
      }
    }

    for (let i = 0; i < 38400 * counts; i++) {
      const h = Math.pow(random(), 1.47);
      const y = -2.32 + h * 5.12;
      const angle = random() * TAU;
      const tuft = Math.cos(angle * 9 + y * 12) * .08 + Math.cos(y * 24 + angle * 4) * .071;
      const r = radiusAt(y) * (.33 + .66 * Math.pow(random(), .27)) * (1 + tuft);
      const flare = Math.max(0, Math.sin(angle) * .38 + Math.cos(angle) * .54 + .4 * h);
      const leaf = lighting([.27, .61, .39], (.43 + .74 * flare) * (.45 + .64 * random()));
      append(polar(angle, r, y + (random() - .5) * .14), leaf, 1.28 + random() * 2.05, 0);
    }
    const swags = [
      { y: 1.76, sag: .30, width: .24, phase: -.04, rise: 1.32 },
      { y: .91, sag: .45, width: .35, phase: .29, rise: 1.02 },
      { y: -.16, sag: .48, width: .36, phase: -.16, rise: -.67 },
      { y: -1.10, sag: .53, width: .41, phase: .13, rise: -1.04 },
    ];
    const arcPosition = (angle, band, across) => {
      const orbital = angle * .98 + band.y * .29;
      const r = (band.rise > 0 ? 3.27 : 4.16) + across * .45 + .22 * Math.sin(orbital * 2.4);
      return polar(orbital, r, band.rise + Math.sin(orbital + .26) * 1.16 + across * .39);
    };
    for (const band of swags) {
      for (let side = 0; side < 3; side++) {
        const center = band.phase + side * TAU / 3;
        for (let i = 0; i < 2400 * counts; i++) {
          const along = random();
          const across = random();
          const belly = Math.pow(Math.sin(along * Math.PI), .91);
          const angle = center + (along - .5) * (1.78 + band.width * .36);
          const fold = Math.cos(across * 35 + along * 3.6 + Math.sin(along * 12) * .85);
          const y = band.y - belly * (band.sag + across * band.width) + .045 * across;
          const r = radiusAt(y) * 1.005 + .13 + .074 * belly + fold * .026;
          const shine = .43 + .38 * Math.max(0, Math.cos(angle - .62)) + .35 * (fold + 1) * .5;
          append(polar(angle, r, y), lighting([.84, .31, .56], shine), 1.45 + random() * 1.40, 1, arcPosition(angle, band, across));
        }
      }
    }
    for (const band of swags.slice(1)) {
      for (let side = 0; side < 3; side++) {
        const center = band.phase - .25 + side * TAU / 3;
        const pearls = 16 + Math.round((1.1 - band.y) * 4);
        for (let eye = 0; eye < pearls; eye++) {
          const t = eye / (pearls - 1);
          const angle = center + (t - .5) * 1.37;
          const y = band.y - .18 - Math.pow(Math.sin(t * Math.PI), .92) * (band.sag + .44);
          const d = band.y > .5 ? .049 : .060;
          sphere(polar(angle, radiusAt(y) + .21, y), [d, d, d], [1, .94, .83], 56, 2, arcPosition(angle, band, -.70), .081);
        }
      }
    }
    const decorations = [[.62, .20, .39], [.50, .20, .56], [.73, .35, .58], [.56, .07, .27]];
    for (let n = 0; n < 42; n++) {
      const y = mix(-1.99, 2.29, Math.pow(random(), 1.35));
      const angle = n * 2.39996 + (random() - .5) * .15;
      const size = (.10 + .11 * random()) * (.78 + .27 * (1 - y / 3));
      const center = polar(angle, radiusAt(y) * .94 + size * .46, y);
      if (anchorPoints.some(anchor => Math.hypot(anchor.home[0] - center[0], anchor.home[1] - center[1], anchor.home[2] - center[2]) < .36)) continue;
      sphere(center, [size, size * .96, size], decorations[n % decorations.length], 182, 3);
    }
    const fruitColors = [[.94, .20, .35], [.79, .14, .34], [.98, .23, .42]];
    const fruitTiers = [
      [-.232, .071, 4], [-.157, .140, 7], [-.075, .199, 10],
      [.020, .218, 12], [.116, .190, 10], [.189, .137, 7],
    ];
    anchorPoints.forEach((anchor, index) => {
      const [x, y, z] = anchor.home;
      const color = fruitColors[index % fruitColors.length];
      const scale = .81;
      const shape = (rx, ry, rz) => [rx * scale, ry * scale, rz * scale];
      sphere(anchor.home, shape(.215, .251, .219), lighting(color, .72), 520, 3, anchor.away, .36, index);
      fruitTiers.forEach(([lift, ring, bulbs], row) => {
        for (let i = 0; i < bulbs; i++) {
          const angle = TAU * (i / bulbs + row * .058);
          const size = .069 + .019 * random();
          const tone = lighting(color, .79 + random() * .23);
          const lobe = [x + Math.sin(angle) * ring * scale, y + lift * scale + (random() - .5) * .02, z + Math.cos(angle) * ring * scale];
          sphere(lobe, shape(size, size * .96, size), tone, 154, 3, anchor.away, .39, index);
        }
      });
      for (let i = 0; i < 5; i++) {
        const angle = i * TAU / 5;
        const calyx = [x + Math.sin(angle) * .091 * scale, y + .245 * scale, z + Math.cos(angle) * .089 * scale];
        sphere(calyx, shape(.046, .031, .047), [.39, .57, .26], 98, 3, anchor.away, .25);
      }
      sphere([x - .016, y + .314 * scale, z - .017], shape(.031, .113, .031), [.39, .48, .24], 227, 3, anchor.away, .24);
    });
    for (let row = 0; row < 5; row++) {
      const circumference = [5, 8, 11, 12, 10][row];
      for (let column = 0; column < circumference; column++) {
        const angle = column * TAU / circumference + row * .62;
        const r = [.095, .164, .216, .229, .18][row];
        const center = polar(angle, r, 2.86 + row * .105);
        const shade = row === 4 ? [.94, .18, .29] : [.86, .11, .24];
        sphere(center, [.102, .088, .105], shade, 230, 3);
      }
    }
    for (let n = 0; n < 4000 * counts; n++) {
      const y = mix(-2.27, 2.76, Math.pow(random(), 1.24));
      const angle = random() * TAU;
      const r = radiusAt(y) * (.68 + random() * .34) + .028;
      append(polar(angle, r, y), lighting([1, .79, .47], .73 + random() * .34), 2.2 + Math.pow(random(), 3) * 6.2, 4);
    }
    return { main, lights };
  }

  function createGeo(THREE, group) {
    const geo = new THREE.BufferGeometry();
    for (const [key, name, size] of [
      ['pos', 'position', 3], ['away', 'aAway', 3], ['color', 'aColor', 3],
      ['size', 'aSize', 1], ['seed', 'aSeed', 1], ['kind', 'aKind', 1], ['concert', 'aConcert', 1],
    ]) geo.setAttribute(name, new THREE.Float32BufferAttribute(group[key], size));
    return geo;
  }

  function createOpeningSpiral(THREE, uniforms) {
    const vertices = 1160;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertices * 3), 3));
    const phases = Array.from({ length: vertices }, (_, i) => [(i * .618033989) % 1, (i * .754877667) % 1, (i * .569840291) % 1]).flat();
    geometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 3));
    const trail = new THREE.Points(geometry, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 aPhase;
        uniform float uIntro;
        uniform float uTime;
        uniform float uDPR;
        varying float vLight;
        void main() {
          float head = smoothstep(.13, .82, uIntro);
          float t = head - pow(aPhase.x, 1.3) * .24;
          float y = -2.34 + clamp(t,0.0,1.0) * 5.42;
          float ang = t * 20.6 - .43 + (aPhase.y - .5) * .38;
          float radius = 2.26 * pow(1.0 - clamp(t,0.0,1.0), .79) + .10;
          radius += (aPhase.z - .5) * (.23 + aPhase.x * .39);
          vec3 p = vec3(sin(ang) * radius, y + (aPhase.y - .5) * .19, cos(ang) * radius);
          vec4 eye = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * eye;
          gl_PointSize = clamp((2.7 + pow(1.0 - aPhase.x, 8.0) * 5.0) * uDPR * 10.0 / -eye.z, 1.0, 19.0);
          float life = smoothstep(.12,.23,uIntro) * (1.0 - smoothstep(.81,.96,uIntro));
          vLight = life * smoothstep(.0,.039,t) * (1.0 - aPhase.x * .74) * (.80 + .20 * sin(uTime * 5.0 + aPhase.z * 46.0));
        }
      `,
      fragmentShader: `
        varying float vLight;
        void main() {
          float d=length(gl_PointCoord-.5)*2.0;
          if (d>.99) discard;
          float core=1.0-smoothstep(.0,.52,d);
          float halo=1.0-smoothstep(.15,.98,d);
          gl_FragColor=vec4(mix(vec3(.99,.60,.27),vec3(1.0,.93,.71),core),vLight*(core*.68+halo*.25));
        }
      `,
    }));
    trail.frustumCulled = false;
    trail.renderOrder = 3;
    return trail;
  }

  function createStageAtmosphere(THREE, uniforms, small) {
    const points = [];
    const styles = [];
    for (let i = 0; i < 28; i++) {
      const angle = -1.43 + i * 2.87 / 27;
      points.push(Math.sin(angle) * 5.12, -2.43, -Math.cos(angle) * 4.5);
      styles.push(i % 4 === 0 ? 1 : .46, 1);
    }
    for (let i = 0; i < (small ? 136 : 286); i++) {
      const x = (i * .618033989) % 1;
      const y = (i * .569840291) % 1;
      const z = (i * .754877667) % 1;
      points.push((x - .5) * 14, (y - .52) * 7, z * 12 - 7);
      styles.push(.18 + .58 * z, 0);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute('aStyle', new THREE.Float32BufferAttribute(styles, 2));
    const atmosphere = new THREE.Points(geometry, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec2 aStyle;
        uniform float uIntro;
        uniform float uScatter;
        uniform float uTime;
        uniform float uDPR;
        varying vec2 vStyle;
        void main() {
          vec3 p = position;
          p.y += (1.0-aStyle.y)*sin(uTime*.29+position.x)*.28;
          p.x += (1.0-aStyle.y)*sin(uTime*.13+position.z)*.19;
          vec4 eye = modelViewMatrix*vec4(p,1.0);
          gl_Position = projectionMatrix*eye;
          gl_PointSize = clamp((2.0 + aStyle.x * 6.0 + aStyle.y * 13.0) * uDPR * 10.0 / -eye.z, 1.0, 27.0);
          float visible = mix(.31, 1.0, smoothstep(.54,.98,uIntro));
          float shimmer = .72 + .28 * sin(uTime * .36 + position.x * 5.1);
          float strength = mix(shimmer * mix(.33,.17,uScatter), .71, aStyle.y);
          vStyle = vec2(visible * strength * aStyle.x, aStyle.y);
        }
      `,
      fragmentShader: `
        varying vec2 vStyle;
        void main() {
          float d=length(gl_PointCoord-.5)*2.0;
          if(d>.99) discard;
          float pool=pow(1.0-d,2.4);
          float centre=1.0-smoothstep(.04,.28,d);
          vec3 shade=mix(vec3(.66,.41,.74),vec3(.94,.56,.29),vStyle.y);
          gl_FragColor=vec4(mix(shade,vec3(1.0,.89,.72),centre*.55),vStyle.x*(pool+centre*.36));
        }
      `,
    }));
    atmosphere.frustumCulled = false;
    atmosphere.renderOrder = 2;
    return atmosphere;
  }

  function lightStageObjects(THREE, scene) {
    scene.add(new THREE.AmbientLight(0xf1d4f8, 1.0));
    const sideLight = new THREE.DirectionalLight(0xffd5a1, 2.15);
    sideLight.position.set(3, 7, 5);
    scene.add(sideLight);
    const leftLight = new THREE.DirectionalLight(0xd9a8eb, .8);
    leftLight.position.set(-4, 1, -2);
    scene.add(leftLight);
  }

  function createStageMonitors(THREE, scene) {
    const profile = new THREE.Shape();
    profile.moveTo(-.25, 0);
    profile.lineTo(.25, 0);
    profile.lineTo(.25, .066);
    profile.lineTo(-.25, .252);
    profile.closePath();
    const cabinet = new THREE.ExtrudeGeometry(profile, {
      depth: .63, bevelEnabled: true, bevelSegments: 2, bevelSize: .023, bevelThickness: .016, curveSegments: 2,
    });
    cabinet.translate(0, .016, -.315);
    cabinet.rotateY(Math.PI * .5);
    const charcoal = new THREE.MeshPhongMaterial({ color: 0x26242c, specular: 0x665962, shininess: 27 });
    const grille = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec2 vUv;
        void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
      `,
      fragmentShader: `
        varying vec2 vUv;
        void main() {
          vec2 p=vUv*vec2(37.0,25.0);
          p.x+=mod(floor(p.y),2.0)*.5;
          float hole=1.0-smoothstep(.21,.39,length(fract(p)-.5));
          float brushed=.045*(1.0-vUv.y);
          gl_FragColor=vec4(mix(vec3(.106,.091,.116)+brushed,vec3(.030,.025,.039),hole),1.0);
        }
      `,
    });
    for (const side of [-1, 1]) {
      const monitor = new THREE.Group();
      monitor.add(new THREE.Mesh(cabinet, charcoal));
      const face = new THREE.Mesh(new THREE.PlaneGeometry(.592, .505), grille);
      face.rotation.x = -Math.PI * .5 - Math.atan2(.185, .5);
      face.position.y = .190;
      monitor.add(face);
      monitor.position.set(side * 2.31, -2.36, -1.49);
      monitor.scale.setScalar(.86);
      monitor.rotation.y = side * -.23;
      scene.add(monitor);
    }
  }

  window.createBerryStage = (canvas, anchorPoints, small) => {
    const THREE = window.THREE;
    const context = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' });
    if (!THREE || !context) throw new Error('WebGL 2 unavailable');
    const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
    renderer.setClearColor(0x120d14, 0);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, .2, 55);
    const root = new THREE.Group();
    scene.add(root);
    const data = makeParticleData(small, anchorPoints);
    const uniforms = {
      uTime: { value: 0 }, uIntro: { value: 0 }, uScatter: { value: 0 },
      uDPR: { value: 1 }, uFocus: { value: 0 }, uConcert: { value: -2 }, uEmphasis: { value: 0 },
    };
    for (const [index, group] of [data.main, data.lights].entries()) {
      const points = new THREE.Points(createGeo(THREE, group), new THREE.ShaderMaterial({
        vertexShader: vertex, fragmentShader: fragment, uniforms,
        transparent: true, depthWrite: index === 0,
        blending: index === 0 ? THREE.NormalBlending : THREE.AdditiveBlending,
      }));
      points.frustumCulled = false;
      points.renderOrder = index;
      root.add(points);
    }
    const opening = createOpeningSpiral(THREE, uniforms);
    root.add(opening);
    scene.add(createStageAtmosphere(THREE, uniforms, small));
    lightStageObjects(THREE, scene);
    const animateSouvenirs = window.createConcertSouvenirs(THREE, root);
    createStageMonitors(THREE, scene);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(15, 13), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: `varying vec2 vUv; void main(){
        float d=length((vUv-vec2(.5,.53))*vec2(1.2,1.0));
        float pool=1.0-smoothstep(.11,.49,d);
        float shadow=1.0-smoothstep(.06,.25,d);
        float hue=smoothstep(.20,.72,vUv.x);
        float line=(1.0-smoothstep(.0010,.0038,abs(d-.35)));
        float arc=line*smoothstep(.33,.57,vUv.y);
        vec3 stage=mix(vec3(.23,.13,.30),vec3(.43,.27,.22),hue);
        gl_FragColor=vec4(mix(stage,vec3(.09,.06,.09),shadow)+vec3(.13,.075,.07)*arc,
          pool*.38+shadow*.08+arc*.23);
      }`,
    }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2.51;
    floor.renderOrder = -1;
    scene.add(floor);

    const platform = new THREE.Mesh(new THREE.CylinderGeometry(2.89, 2.98, .17, 120), new THREE.ShaderMaterial({
      transparent: true,
      uniforms,
      vertexShader: `
        varying vec3 vP;
        varying vec3 vN;
        void main(){vP=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
      `,
      fragmentShader: `
        uniform float uIntro;
        uniform float uScatter;
        varying vec3 vP;
        varying vec3 vN;
        void main() {
          float top=smoothstep(.11,.95,vN.y);
          float warmth=smoothstep(-1.6,2.5,vP.x);
          float r=length(vP.xz);
          float grain=.006*sin(vP.x*94.0+sin(vP.z*49.0));
          float edge=(1.0-smoothstep(.007,.030,abs(r-2.78)))*top;
          float edgeWall=(1.0-top)*smoothstep(.036,.069,vP.y);
          float lamp=max(0.0,dot(normalize(vN),normalize(vec3(.72,.31,.62))));
          float angle=atan(vP.z,vP.x);
          float sector=fract((angle+3.142)*2.548);
          float section=smoothstep(.12,.18,sector)*(1.0-smoothstep(.82,.88,sector));
          float inlay=(1.0-smoothstep(.004,.013,abs(vP.y+.014)))*section*(1.0-top);
          float satin=pow(max(0.0,cos(vP.z*.58-vP.x*.37+.29)),5.0)*top*.048;
          float bearing=atan(vP.x,vP.z);
          float front=1.0-smoothstep(.95,1.20,abs(bearing));
          float fixture=(1.0-smoothstep(.007,.025,abs(vP.y-.004)))*section*(1.0-top)*front;
          float beat=(bearing+1.20)/2.40;
          float lit=smoothstep(beat-.09,beat+.05,uScatter*1.12);
          vec3 colour=mix(vec3(.071,.061,.100),vec3(.113,.091,.091),warmth);
          colour*=mix(.41+lamp*.46,1.0,top);
          vec3 metal=mix(vec3(.120,.100,.187),vec3(.296,.169,.097),warmth);
          colour+=metal*(edge*.83+edgeWall*.35+inlay*.70)+satin*vec3(.77,.58,.54);
          colour+=vec3(.52,.27,.10)*fixture*(.12+.68*lit)*smoothstep(.84,1.0,uIntro);
          float rearFalloff=mix(.19,1.0,smoothstep(-2.10,1.66,vP.z));
          gl_FragColor=vec4(colour+grain*top,rearFalloff);
        }
      `,
    }));
    platform.position.y = -2.445;
    platform.renderOrder = -.5;
    scene.add(platform);
    const riser = new THREE.Mesh(new THREE.CylinderGeometry(3.055, 3.10, .075, 120),
      new THREE.MeshPhongMaterial({ color: 0x18141d, specular: 0x41343c, shininess: 25 }));
    riser.position.y = -2.548;
    scene.add(riser);

    const pointer = new THREE.Vector3();
    let width = 1;
    let height = 1;
    let sizeTight = false;
    const resize = (w, h, tight) => {
      width = w;
      height = h;
      sizeTight = tight;
      camera.setViewOffset(width, height, sizeTight ? 0 : -width * .135, sizeTight ? -height * .057 : 0, width, height);
      const dpr = Math.min(window.devicePixelRatio || 1, tight ? 1.35 : 1.7);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      uniforms.uDPR.value = dpr;
    };
    const targetHeight = .13;
    const facing = new THREE.Vector3();
    const target = new THREE.Vector3();
    function render({ time, intro, scatter, angle, focus, view, highlighted, emphasis }) {
      uniforms.uTime.value = time;
      uniforms.uIntro.value = intro;
      uniforms.uScatter.value = scatter;
      uniforms.uFocus.value = focus;
      uniforms.uConcert.value = highlighted;
      uniforms.uEmphasis.value = emphasis;
      opening.visible = intro < .98;
      root.rotation.y = angle;
      const fullDistance = Math.max(12.75, (sizeTight ? 8.70 : 6.3) / camera.aspect);
      const distance = fullDistance * view.zoom + scatter * (sizeTight ? .68 : .93) - focus * .34;
      const verticalSpan = 2 * distance * Math.tan(camera.fov * Math.PI / 360);
      const lift = view.panY * verticalSpan;
      const sin = Math.sin(view.elevation);
      const cos = Math.cos(view.elevation);
      facing.set(0, sin, cos);
      target.set(-view.panX * verticalSpan * camera.aspect, targetHeight + lift * cos, -lift * sin);
      camera.position.copy(facing).multiplyScalar(distance).add(target);
      camera.lookAt(target);
      animateSouvenirs(scatter, time, intro, sizeTight, { position: camera.position, elevation: view.elevation });
      renderer.render(scene, camera);
    }
    function project(anchor, progress, time, index) {
      const moved = smooth(.0, 1.0, progress);
      const flutter = moved * (Math.sin(time * .52 + index * 2) * .062);
      pointer.set(
        mix(anchor.home[0], anchor.away[0], moved),
        mix(anchor.home[1], anchor.away[1], moved) + flutter,
        mix(anchor.home[2], anchor.away[2], moved)
      ).applyMatrix4(root.matrixWorld);
      const depth = pointer.dot(facing) - target.dot(facing);
      pointer.project(camera);
      return { x: (1 + pointer.x) * width * .5, y: (1 - pointer.y) * height * .5, depth };
    }
    return { render, resize, project, particleCount: data.main.size.length + data.lights.size.length };
  };
  window.berryStageMath = { polar };
})();
