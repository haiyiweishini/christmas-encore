(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const blend = (a, b, t) => a + (b - a) * t;
  const ease = (a, b, t) => {
    const v = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return v * v * (3 - 2 * v);
  };

  const albums = [
    { artist: 'IU', title: 'The Winning', image: 'assets/album-iu.jpg', edge: 0x742f42,
      bearing: -123, radius: 2.49, pitch: -.24, yawOffset: -.08, roll: .09, size: 1.12, away: [-1.47, 2.63, -.55] },
    { artist: 'IU', title: '花书签', image: 'assets/album-iu-flower-1.jpg', edge: 0x506754,
      bearing: -29, radius: 2.43, pitch: -.22, yawOffset: .14, roll: .12, size: 1.20, away: [-2.83, 1.54, -1.12] },
    { artist: 'IU', title: '花书签 2', image: 'assets/album-iu-flower-2.jpg', edge: 0x806747,
      bearing: -85, radius: 2.52, pitch: -.48, yawOffset: .11, roll: -.16, size: 1.08, away: [-2.45, -1.36, -.95] },
    { artist: 'IU', title: '花书签 3', image: 'assets/album-iu-flower-3.jpg', edge: 0x7d343b,
      bearing: -153, radius: 2.55, pitch: -.34, yawOffset: -.12, roll: .10, size: 1.00, away: [-.02, 2.86, -1.45] },
    { artist: 'IU', title: 'Love Poem', image: 'assets/album-iu-love-poem.jpg', edge: 0x435777,
      bearing: 29, radius: 2.56, pitch: -.16, yawOffset: -.10, roll: -.16, size: 1.21, away: [1.57, 2.83, -1.27] },
    { artist: '薛之谦', title: '初学者', image: 'assets/album-xue.jpg', edge: 0x453c48,
      bearing: 137, radius: 2.50, pitch: -.35, yawOffset: .09, roll: -.09, size: 1.07, away: [2.49, .36, -.66], awayNarrow: [2.57, .74, -.66] },
    { artist: '薛之谦', title: '天外来物', image: 'assets/album-xue-extraterrestrial.jpg', edge: 0x2d3d58,
      bearing: 54, radius: 2.43, pitch: -.21, yawOffset: -.17, roll: .12, size: 1.17, away: [2.69, 1.69, -1.31] },
    { artist: '薛之谦', title: '守村人', image: 'assets/album-xue-guardian.jpg', edge: 0x666254,
      bearing: 86, radius: 2.55, pitch: -.62, yawOffset: -.17, roll: -.12, size: 1.04, away: [1.12, -1.78, 1.04] },
    { artist: '周杰伦', title: '七里香', image: 'assets/album-jay.jpg', edge: 0x87715b, width: .536,
      bearing: 171, radius: 2.47, pitch: -.22, yawOffset: .18, roll: .13, size: 1.11, away: [-.63, -1.83, 1.10], awayNarrow: [-1.67, -1.83, 1.10] },
  ];
  window.berryAlbums = albums;

  window.createConcertSouvenirs = (THREE, root) => {
    let seed = 418316;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const material = (color, shininess = 20, other = {}) => new THREE.MeshPhongMaterial({
      color, shininess, specular: 0x776b76, ...other,
    });
    const round = new THREE.SphereGeometry(1, 22, 15);
    const cylinder = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 22);
    const black = material(0x211c22, 17);
    const ivory = material(0xffead5, 48);
    const steel = material(0xd3d8db, 110);
    function mount(geometry, mat, parent, x = 0, y = 0, z = 0) {
      const object = new THREE.Mesh(geometry, mat);
      object.position.set(x, y, z);
      parent.add(object);
      return object;
    }
    function oval(parent, mat, size, x, y, z) {
      const object = mount(round, mat, parent, x, y, z);
      object.scale.set(...size);
      return object;
    }
    function box(parent, mat, width, height, depth, x, y, z) {
      return mount(new THREE.BoxGeometry(width, height, depth), mat, parent, x, y, z);
    }
    function paintedTexture(size, paint) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      paint(ctx, size);
      return new THREE.CanvasTexture(canvas);
    }
    function stitch(parent, coordinates, tone, thickness) {
      const path = new THREE.CatmullRomCurve3(coordinates.map(p => new THREE.Vector3(...p)));
      mount(new THREE.TubeGeometry(path, 12, thickness, 5, false), tone, parent);
    }
    function photoToy(filename, width, height) {
      const toy = new THREE.Group();
      const geometry = new THREE.PlaneGeometry(width, height, 16, 16);
      const positions = geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i) / width * 2;
        const y = positions.getY(i) / height * 2;
        positions.setZ(i, .065 * (1 - x * x) * (1 - y * y));
      }
      new THREE.TextureLoader().load(filename, map => {
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 4;
        const photo = new THREE.MeshBasicMaterial({ map, alphaTest: .32, toneMapped: false, color: 0xe2d7cd });
        mount(geometry, photo, toy);
      });
      return toy;
    }

    const crystals = paintedTexture(192, (ctx, size) => {
      const colour = ctx.createLinearGradient(0, size * .76, size, size * .15);
      colour.addColorStop(0, '#aab0c4');
      colour.addColorStop(.47, '#7b7ab3');
      colour.addColorStop(.59, '#3a81b2');
      colour.addColorStop(1, '#136893');
      ctx.fillStyle = colour;
      ctx.fillRect(0, 0, size, size);
      const reflections = ['#e4eaf0','#e7cde9','#93c6ec','#e6dfcc','#447cae','#b2e3f6'];
      for (let i = 0; i < 1530; i++) {
        const x = random() * size;
        const y = random() * size;
        const radius = .6 + random() * 1.9;
        ctx.globalAlpha = .28 + random() * .64;
        ctx.fillStyle = reflections[Math.floor(random() * reflections.length)];
        ctx.beginPath();
        ctx.moveTo(x, y - radius);
        ctx.lineTo(x + radius * .88, y);
        ctx.lineTo(x, y + radius);
        ctx.lineTo(x - radius * .9, y);
        ctx.closePath();
        ctx.fill();
      }
    });
    if (crystals) crystals.colorSpace = THREE.SRGBColorSpace;
    function guitar() {
      const group = new THREE.Group();
      const outline = new THREE.Shape();
      outline.moveTo(-.066,.237);
      outline.bezierCurveTo(-.224,.297,-.300,.219,-.275,.099);
      outline.bezierCurveTo(-.252,.003,-.319,-.038,-.302,-.180);
      outline.bezierCurveTo(-.280,-.355,-.100,-.407,.044,-.397);
      outline.bezierCurveTo(.206,-.379,.285,-.303,.279,-.166);
      outline.bezierCurveTo(.275,-.059,.207,-.055,.215,.030);
      outline.bezierCurveTo(.218,.094,.267,.156,.214,.224);
      outline.bezierCurveTo(.179,.260,.143,.185,.085,.189);
      outline.closePath();
      const body = new THREE.ExtrudeGeometry(outline, { depth: .080, bevelEnabled: true, bevelSize: .010, bevelThickness: .012, bevelSegments: 3, curveSegments: 17 });
      body.translate(0, 0, -.056);
      const uv = body.getAttribute('uv');
      const positions = body.getAttribute('position');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (positions.getX(i) + .33) / .66, (positions.getY(i) + .42) / .73);
      mount(body, [material(0xffffff, 84, { map: crystals }), ivory], group);
      const rosewood = material(0x54342d, 32);
      box(group, rosewood, .113, .620, .042, .008, .473, .017);
      box(group, black, .140, .057, .019, .009, .050, .043);
      box(group, black, .134, .052, .019, .009, -.071, .043);
      box(group, steel, .166, .046, .016, .008, -.151, .042);
      for (let i = 0; i < 14; i++) {
        const y = .195 + (i / 14) ** 1.35 * .568;
        box(group, steel, .108, .004, .002, .008, y, .041);
        if (i % 4 === 1) oval(group, ivory, [.009,.009,.003], .008, y + .019, .043);
      }
      oval(group, material(0x86b6d4, 86), [.083,.120,.028], .021,.839,.020).rotation.z = -.16;
      for (let i = 0; i < 6; i++) {
        box(group, steel, .0019, .921, .0019, -.032 + i * .016, .310, .053);
        oval(group, steel, [.020,.010,.012], -.050 + (i % 2) * .121, .766 + Math.floor(i / 2) * .053, .026);
      }
      oval(group, steel, [.032,.032,.012], .164, -.207, .039);
      oval(group, black, [.022,.022,.016], .128, -.272, .041);
      return group;
    }

    function ike() {
      const object = new THREE.Group();
      mount(cylinder(.079,.062,.454), ivory, object, 0,-.139,0);
      const lilac = material(0xb0a4cf, 72);
      mount(cylinder(.119,.079,.086), lilac, object, 0,.116,0);
      mount(cylinder(.120,.120,.025), lilac, object, 0,.163,0);
      mount(cylinder(.063,.061,.030), ivory, object, 0,-.368,0);
      const mint = material(0xb4d969, 69, { emissive: 0x5a7b24, emissiveIntensity: .36 });
      oval(object, mint, [.026,.020,.009], 0,-.061,.074);
      const shell = material(0xd9d1eb, 103, { transparent: true, opacity: .22, depthWrite: false });
      oval(object, shell, [.140,.144,.140], 0,.292,0);
      const heart = new THREE.Shape();
      heart.moveTo(0,-.091);
      heart.bezierCurveTo(-.042,-.051,-.116,-.004,-.092,.046);
      heart.bezierCurveTo(-.066,.087,-.021,.074,0,.041);
      heart.bezierCurveTo(.026,.081,.074,.085,.094,.042);
      heart.bezierCurveTo(.116,-.006,.042,-.056,0,-.091);
      const inner = new THREE.Path();
      inner.moveTo(0,-.059);
      inner.bezierCurveTo(.034,-.033,.079,.004,.070,.033);
      inner.bezierCurveTo(.059,.058,.019,.054,0,.018);
      inner.bezierCurveTo(-.015,.052,-.059,.059,-.071,.033);
      inner.bezierCurveTo(-.083,.006,-.035,-.032,0,-.059);
      heart.holes.push(inner);
      mount(new THREE.ExtrudeGeometry(heart, { depth: .017, bevelSize: .004, bevelThickness: .004, bevelSegments: 2, curveSegments: 12 }), mint, object, 0,.304,.004);
      box(object, mint, .012,.065,.018, -.017,.304,.014);
      stitch(object, [[.006,.333,.023],[.007,.282,.023],[.022,.281,.023],[.035,.333,.023]], mint, .006);
      return object;
    }

    function xueLightstick() {
      const group = new THREE.Group();
      const grip = material(0x574846, 90);
      const bronze = material(0xb66c21, 85, { emissive: 0x7e3710, emissiveIntensity: .55 });
      const gold = material(0xffc066, 96, { emissive: 0xff8028, emissiveIntensity: .48 });
      const tube = material(0xffecce, 85, { emissive: 0xffc982, emissiveIntensity: .73 });
      mount(cylinder(.063,.045,.292), grip, group, 0,-.253,0);
      mount(cylinder(.048,.051,.030), steel, group, 0,-.399,0);
      mount(new THREE.IcosahedronGeometry(.073, 1), bronze, group, 0,-.475,0);
      oval(group, steel, [.019,.023,.008], 0,-.202,.061);
      oval(group, grip, [.011,.014,.004], 0,-.202,.068);
      const capsule = new THREE.CapsuleGeometry(.078, .43, 8, 20);
      capsule.scale(1,1,.48);
      mount(capsule, tube, group, 0,.245,0);
      const wing = new THREE.Shape();
      wing.moveTo(0,-.139);
      wing.bezierCurveTo(-.06,-.073,-.14,-.072,-.195,-.054);
      wing.bezierCurveTo(-.228,-.017,-.152,.023,-.154,.113);
      wing.bezierCurveTo(-.144,.188,-.068,.060,0,.036);
      wing.bezierCurveTo(.068,.060,.144,.188,.154,.113);
      wing.bezierCurveTo(.152,.023,.228,-.017,.195,-.054);
      wing.bezierCurveTo(.14,-.072,.06,-.073,0,-.139);
      const guard = new THREE.ExtrudeGeometry(wing, { depth: .039, bevelEnabled: true, bevelThickness: .015, bevelSize: .012, bevelSegments: 3, curveSegments: 12 });
      mount(guard, steel, group, 0,0,-.021);
      const accent = mount(guard, gold, group, 0,-.028,.043);
      accent.scale.set(.57,.65,.38);
      return group;
    }

    const sleeveHeight = .593;
    const sleeveDepth = .048;
    const sleeveTextures = new THREE.TextureLoader();
    function sleeve(file, colour, width) {
      const display = new THREE.Group();
      const edge = material(colour, 60);
      const art = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
      const cover = sleeveTextures.load(file, texture => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        art.needsUpdate = true;
      }, undefined, () => mountCoverFallback());
      art.map = cover;
      const paper = material(0x46363b, 19);
      mount(new THREE.BoxGeometry(width, sleeveHeight, sleeveDepth), [edge,edge,edge,edge,art,paper], display);
      function mountCoverFallback() {
        art.map = null;
        art.color.setHex(colour);
        art.needsUpdate = true;
      }
      return display;
    }

    function placeSleeve({ image, edge, width = sleeveHeight, bearing, radius, pitch, yawOffset, roll, size, away, awayNarrow }) {
      const angle = THREE.MathUtils.degToRad(bearing);
      const turn = angle + yawOffset;
      const elevation = size * (
        Math.cos(pitch) * (Math.abs(Math.sin(roll)) * width + Math.cos(roll) * sleeveHeight)
        + Math.abs(Math.sin(pitch)) * sleeveDepth
      ) * .5;
      // Match the platform top so the cases can rest at different tilts.
      const home = [radius * Math.sin(angle), -2.36 + elevation, radius * Math.cos(angle)];
      return { object: sleeve(image, edge, width), home, away, awayNarrow, turn, pitch, lean: roll, size, album: true };
    }

    const items = [
      { object:guitar(), home:[-2.13,-1.94,.62], away:[-2.13,-.65,.62], turn:-.32, pitch:-.17, lean:.46, size:.86 },
      { object:ike(), home:[-1.98,-2.00,1.92], away:[2.12,1.07,-.18], turn:-.07, pitch:-.06, lean:-.17, size:.95 },
      { object:photoToy('assets/toy-pretzel.webp',.49,.70), home:[.04,-2.03,2.30], away:[-1.13,-1.55,1.22], turn:.05, lean:.12, size:.91, photo:true },
      { object:photoToy('assets/toy-goodees.webp',.58,.55), home:[.55,-2.10,2.53], away:[.67,-1.51,1.56], turn:-.11, lean:-.11, size:.86, photo:true },
      { object:photoToy('assets/toy-goodees-cap.webp',.48,.55), home:[-1.63,-2.09,-1.79], away:[-1.86,1.54,-.55], turn:.13, lean:.07, size:.89, photo:true },
      { object:xueLightstick(), home:[2.20,-1.89,1.03], away:[1.87,-1.38,1.36], turn:.36, pitch:-.26, lean:-.44, size:.89 },
      ...albums.map(placeSleeve),
    ];
    items.forEach(item => root.add(item.object));
    return (scatter, time, intro, narrow, viewer) => {
      const strength = ease(.83, .98, intro);
      const facing = -Math.atan2(Math.sin(root.rotation.y), Math.cos(root.rotation.y));
      const homeRadius = narrow ? .90 : 1;
      const cameraAngle = Math.atan2(viewer.position.x, viewer.position.z);
      const relative = root.rotation.y - cameraAngle;
      const side = Math.sin(relative);
      const forward = Math.cos(relative);
      const overhead = ease(.40, .85, viewer.elevation);
      const canopy = 1 - ease(.30, .78, scatter);
      items.forEach(({ object, home, away, awayNarrow = away, turn, pitch = 0, lean, size, album, photo }, index) => {
        const delay = index % 8 * .014;
        const opened = ease(.28 + delay, .86 + delay, scatter);
        object.visible = strength > .02;
        if (!object.visible) return;
        const oscillation = time * .34 + index * 1.71;
        const lift = album ? Math.sin(opened * Math.PI) * .34 : 0;
        const destination = narrow ? awayNarrow : away;
        object.position.set(
          blend(home[0] * homeRadius,destination[0] * (narrow ? .80 : 1),opened) + opened * Math.sin(oscillation) * .073,
          blend(home[1],destination[1],opened) + lift + opened * Math.sin(oscillation * 1.32) * .094,
          blend(home[2] * homeRadius,destination[2] * (narrow && album ? .85 : 1),opened)
        );
        const sway = opened * Math.sin(oscillation * .89);
        const bearingToCamera = cameraAngle + facing - turn;
        const turnToCamera = Math.atan2(Math.sin(bearingToCamera), Math.cos(bearingToCamera));
        const yaw = photo ? turn + facing + sway * .09 : album ? turn + opened * turnToCamera : turn + sway * .33;
        const airbornePitch = album ? -viewer.elevation + .10 + lean * .40 : .17;
        object.rotation.set(blend(pitch, airbornePitch, opened), yaw, lean, 'YXZ');
        object.scale.setScalar(strength * size * (album ? blend(1, .84, opened) : 1));
        if (album) {
          // A sleeve behind the canopy would otherwise show through the gaps between particles.
          const { x, z } = object.position;
          const across = Math.abs(x * forward + z * side);
          const depth = z * forward - x * side;
          const hiddenByTree = ease(.60, 1.55, -depth) * (1 - ease(1.10, 1.90, across));
          const opacity = 1 - hiddenByTree * (1 - overhead) * canopy;
          object.visible = opacity > .02;
          const transparent = opacity < .999;
          for (const mat of object.children[0].material) {
            mat.opacity = opacity;
            if (mat.transparent !== transparent) {
              mat.transparent = transparent;
              mat.depthWrite = !transparent;
              mat.needsUpdate = true;
            }
          }
        }
      });
    };
  };
})();
