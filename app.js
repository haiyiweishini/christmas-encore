(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const app = byId('app');
  const stage = byId('stage');
  const markerLayer = byId('markers');
  const editorial = app.querySelector('.editorial');
  const canvas = byId('canvas');
  const drawer = byId('event-drawer');
  const detail = byId('detail');
  const albums = byId('album-gallery');
  const modalOpen = () => drawer.open || detail.open || albums.open;
  const player = byId('video');
  const cover = byId('cover');
  const play = byId('play');
  const sound = byId('enable-sound');
  const handHint = detail.querySelector('.detail-hand-hint');
  const eventScreen = byId('event-screen');
  const albumGrid = byId('album-grid');
  const albumExpand = byId('album-expand');
  const albumImage = byId('album-large');
  const albumTitle = byId('album-gallery-title');
  const defaultView = { zoom: 1, elevation: .049, panX: 0, panY: 0 };
  const view = { ...defaultView };
  const targetView = { ...defaultView };
  const limit = (value, min, max) => Math.min(max, Math.max(min, value));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 680px)').matches;
  const { polar } = window.berryStageMath;
  const concertPositions = galleryPositions();
  const concerts = window.berryConcerts.map((item, index) => ({
    ...item, ...(window.berryConcerts.length > 5 ? concertPositions[index] : { home: polar(...item.home) }),
  }));
  const concertCount = concerts.length === 20 ? '二十' : concerts.length;
  byId('intro-copy').textContent =
    '把' + concertCount + '场演唱会的歌声，挂进一棵圣诞树。';

  function galleryPositions() {
    const layers = [[-1.52, 6], [-.62, 6], [.24, 5], [1.15, 3]];
    let index = 0;
    return layers.flatMap(([y, count], layer) => Array.from({ length: count }, (_, row) => {
      const slotIndex = index++;
      const a = (row / count) * Math.PI * 2 + layer * .54;
      const radius = 2.17 * Math.pow((2.8 - y) / 5.16, .82) + .24;
      const lane = slotIndex % 2;
      const slot = Math.floor(slotIndex / 2) * Math.PI * .2 + lane * .29;
      return {
        home: polar(a, radius, y),
        away: polar(slot, lane ? 2.52 : 3.05, (lane ? 1.28 : -.63) + Math.sin(slot) * .39),
      };
    }));
  }

  const tips = Object.fromEntries(['skip', 'formation', 'formation-label', 'scene-hint', 'caption', 'message', 'camera', 'portrait', 'clean', 'leave-clean'].map(id => [id, byId(id)]));
  let renderer;
  let currentEvent = null;
  let playbackRequest = 0;
  let handTarget = -1;
  const pointers = new Map();
  let pinchSpan = 0;
  let pinchCenter = null;
  let lastStageTap = null;
  let lastFrame = 0;
  let startFrame = null;
  let animateIntro = !reduced;
  let scatter = 0;
  let goal = 0;
  let angle = -.09;
  let velocity = 0;
  let focus = 0;
  let lastDismiss = 0;
  let messageTimeout;
  let lastPointerDrag = -1000;
  let stabilise = false;
  let stageLight = '';
  let hoveredConcert = -1;
  let focusedConcert = -1;
  let guideUntil = 0;
  let guideSeen = false;
  let markerPositions = [];
  let ticketLayout;
  let priorFrames = new Set();
  try { guideSeen = sessionStorage.getItem('berry-stage-photo-guide') === 'seen'; } catch { /* file previews still guide once */ }

  function showMessage(message) {
    clearTimeout(messageTimeout);
    tips.message.textContent = message;
    tips.message.hidden = false;
    messageTimeout = setTimeout(() => { tips.message.hidden = true; }, 5500);
  }

  function endIntro() {
    animateIntro = false;
    if (!guideSeen) guideUntil = performance.now() + 10000;
    tips.skip.hidden = true;
    tips['scene-hint'].hidden = false;
    tips.formation.disabled = !renderer;
    setFormation(goal);
  }

  function setFormation(open) {
    goal = open ? 1 : 0;
    if (goal) guideUntil = 0;
    app.dataset.formation = goal ? 'scattered' : 'tree';
    tips['formation-label'].textContent = goal ? '聚拢' : '散开';
    tips.formation.setAttribute('aria-pressed', String(Boolean(goal)));
    tips.caption.textContent = goal ? '现场相框' : '点一颗浆果，重回现场';
    updateSceneHint();
  }

  function updateSceneHint() {
    if (capture) tips['scene-hint'].textContent = goal ? '左右挥手转舞台 · 拇指食指捏合选中 · 握拳聚拢' :
      '张手停稳再散开 · 左右挥手转树 · 拇指食指捏合选中';
    else tips['scene-hint'].textContent = goal ? '拖动找场，点相框看现场。' : small ?
      '横滑转树 · 上滑俯视 · 双击回全景' : '拖动转树 · 滚轮缩放';
  }

  function resetPlayer() {
    playbackRequest++;
    player.pause();
    if (player.hasAttribute('src')) {
      player.removeAttribute('src');
      player.load();
    }
    player.muted = false;
    player.hidden = true;
    sound.hidden = true;
  }

  function replay() {
    if (!renderer) return;
    setFormation(0);
    angle = -.09;
    velocity = 0;
    Object.assign(targetView, defaultView);
    scatter = 0;
    startFrame = null;
    if (reduced) return endIntro();
    animateIntro = true;
    tips.skip.hidden = false;
    tips['scene-hint'].hidden = true;
    tips.formation.disabled = true;
    tips.caption.textContent = '舞台即将亮起';
  }

  function openEvent(item) {
    if (drawer.open) drawer.close();
    resetPlayer();
    currentEvent = item;
    guideSeen = true;
    guideUntil = 0;
    try { sessionStorage.setItem('berry-stage-photo-guide', 'seen'); } catch { /* current page still remembers */ }
    velocity = 0;
    stabilise = true;
    byId('detail-date').textContent = item.date;
    byId('detail-title').textContent = item.title;
    byId('detail-place').textContent = item.title === item.artist ? item.place : item.artist + ' · ' + item.place;
    cover.src = item.image;
    cover.alt = item.artist + ' · 现场照片';
    cover.hidden = false;
    player.poster = item.image;
    play.hidden = !item.video;
    eventScreen.classList.toggle('portrait-media', Boolean(item.portraitImage));
    byId('play-label').textContent = '播放现场视频';
    byId('detail-note').textContent = item.song ? '《' + item.song + '》 · 现场原声' : item.video ? '现场照片与原声视频' : '现场照片';
    handHint.hidden = !capture;
    if (!detail.open) detail.showModal();
  }

  function switchConcert(step) {
    if (!currentEvent || concerts.length < 2) return;
    const index = (concerts.indexOf(currentEvent) + step + concerts.length) % concerts.length;
    openEvent(concerts[index]);
  }

  function restorePlayer() {
    if (!currentEvent) return;
    player.hidden = true;
    sound.hidden = true;
    play.hidden = false;
    cover.hidden = false;
    eventScreen.classList.toggle('portrait-media', Boolean(currentEvent.portraitImage));
    byId('play-label').textContent = '重试播放';
    byId('detail-note').textContent = '当前无法开始播放，可以重试或浏览照片。';
  }

  async function startPlayback(fromHand = false) {
    if (!currentEvent?.video) return;
    const request = ++playbackRequest;
    const { video, portraitVideo } = currentEvent;
    if (player.getAttribute('src') !== video) player.src = video;
    else if (player.error) player.load();
    cover.hidden = true;
    player.hidden = false;
    play.hidden = true;
    sound.hidden = !player.muted;
    eventScreen.classList.toggle('portrait-media', Boolean(portraitVideo));
    try { await player.play(); }
    catch (error) {
      if (request !== playbackRequest) return;
      if (fromHand && error?.name === 'NotAllowedError') {
        player.muted = true;
        try {
          await player.play();
          if (request === playbackRequest) sound.hidden = false;
          return;
        } catch { /* Keep the touch play button available. */ }
      }
      if (request === playbackRequest) {
        player.muted = false;
        restorePlayer();
        if (fromHand && error?.name === 'NotAllowedError') {
          byId('detail-note').textContent = '点「播放现场视频」开启原声。';
          byId('play-label').textContent = '播放现场视频';
        }
      }
    }
  }
  play.addEventListener('click', () => {
    player.muted = false;
    void startPlayback();
  });
  sound.addEventListener('click', () => {
    player.muted = false;
    sound.hidden = true;
    void startPlayback();
  });
  player.addEventListener('volumechange', () => { sound.hidden = player.hidden || !player.muted; });
  player.addEventListener('error', () => {
    if (currentEvent?.video && player.getAttribute('src') === currentEvent.video) restorePlayer();
  });
  detail.addEventListener('close', () => {
    currentEvent = null;
    resetPlayer();
    lastDismiss = performance.now();
    stabilise = false;
  });
  byId('close-detail').addEventListener('click', () => detail.close());
  byId('close-drawer').addEventListener('click', () => drawer.close());
  detail.addEventListener('click', event => { if (event.target === detail) detail.close(); });
  drawer.addEventListener('click', event => { if (event.target === drawer) drawer.close(); });
  byId('events').addEventListener('click', () => {
    velocity = 0;
    drawer.showModal();
  });

  function showAlbumList() {
    albumTitle.textContent = '专辑封面';
    albumGrid.hidden = false;
    albumExpand.hidden = true;
  }
  let selectedAlbumCard;
  for (const { artist, title, image } of window.berryAlbums) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'album-card';
    const art = document.createElement('img');
    art.src = image;
    art.alt = artist + '《' + title + '》封面';
    art.loading = 'lazy';
    const name = document.createElement('strong');
    name.textContent = title;
    const performer = document.createElement('small');
    performer.textContent = artist;
    card.append(art, name, performer);
    card.addEventListener('click', () => {
      selectedAlbumCard = card;
      albumTitle.textContent = artist + '《' + title + '》';
      albumImage.src = image;
      albumImage.alt = art.alt;
      albumGrid.hidden = true;
      albumExpand.hidden = false;
      byId('album-return').focus();
    });
    albumGrid.append(card);
  }
  byId('record-sleeves').addEventListener('click', () => {
    velocity = 0;
    showAlbumList();
    albums.showModal();
  });
  byId('close-albums').addEventListener('click', () => albums.close());
  byId('album-return').addEventListener('click', () => {
    showAlbumList();
    selectedAlbumCard?.focus();
  });
  albums.addEventListener('click', event => { if (event.target === albums) albums.close(); });

  function createMarker(item, index) {
    const button = document.createElement('button');
    button.className = 'marker';
    button.type = 'button';
    button.hidden = true;
    const performer = item.artist;
    button.setAttribute('aria-label', [item.date, performer, ...(item.title === performer ? [] : [item.title]), item.place].join(' '));
    const note = document.createElement('span');
    note.className = 'marker-note';
    note.setAttribute('aria-hidden', 'true');
    const frame = document.createElement('span');
    frame.className = 'frame';
    const image = document.createElement('img');
    image.loading = 'lazy';
    image.decoding = 'async';
    image.classList.toggle('thumbnail-top', Boolean(item.thumbnailTop));
    image.src = item.image;
    image.alt = '';
    const label = document.createElement('span');
    label.className = 'frame-label';
    const title = document.createElement('strong');
    title.className = 'frame-artist';
    title.textContent = performer;
    const meta = document.createElement('span');
    meta.className = 'frame-meta';
    const date = document.createElement('time');
    date.className = 'frame-date';
    date.dateTime = item.date.replaceAll('.', '-');
    date.textContent = item.date;
    const place = document.createElement('span');
    place.className = 'frame-place';
    place.textContent = item.place;
    meta.append(date, place);
    label.append(title, meta);
    frame.append(image, label);
    button.append(note, frame);
    button.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') hoveredConcert = index; });
    button.addEventListener('pointerleave', () => { if (hoveredConcert === index) hoveredConcert = -1; });
    button.addEventListener('focus', () => { focusedConcert = index; });
    button.addEventListener('blur', () => { if (focusedConcert === index) focusedConcert = -1; });
    button.addEventListener('pointerdown', () => { velocity = 0; stabilise = true; });
    button.addEventListener('click', () => {
      if (performance.now() - lastPointerDrag < 230 || performance.now() - lastDismiss < 240) return;
      openEvent(item);
    });
    markerLayer.append(button);
    return button;
  }

  for (const item of concerts) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'event-row';
    const thumb = document.createElement('img');
    thumb.loading = 'lazy';
    thumb.decoding = 'async';
    thumb.classList.toggle('thumbnail-top', Boolean(item.thumbnailTop));
    thumb.src = item.image;
    thumb.alt = '';
    const label = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = item.title;
    const dated = document.createElement('small');
    dated.textContent = [item.date, ...(item.title === item.artist ? [] : [item.artist]), item.place].join(' · ');
    label.append(title, dated);
    row.append(thumb, label);
    row.addEventListener('click', () => openEvent(item));
    byId('event-list').append(row);
  }
  const markButtons = concerts.map(createMarker);

  function fallback() {
    renderer = null;
    app.classList.add('fallback');
    canvas.hidden = true;
    markButtons.forEach(button => { button.hidden = true; });
    endIntro();
    byId('replay').hidden = true;
    tips.camera.hidden = true;
    tips['scene-hint'].textContent = '当前可从场次列表浏览。';
    tips.caption.textContent = '场次仍可查看';
    window.__ready = true;
  }

  function resize() {
    if (!renderer) return;
    const bounds = stage.getBoundingClientRect();
    const { width, height } = bounds;
    if (width <= 0 || height <= 0) return;
    const narrow = width <= 680;
    renderer.resize(width, height, narrow);
    markerLayer.classList.toggle('compact-frames', narrow);
    const cardWidth = narrow ? limit(width * .30, 98, 110) : limit(width * .115, 146, 174);
    markerLayer.style.setProperty('--frame-width', cardWidth + 'px');
    const sampleIndex = concerts.reduce((longest, item, index) =>
      item.place.length > concerts[longest].place.length ? index : longest, 0);
    const sample = markButtons[sampleIndex].cloneNode(true);
    sample.hidden = false;
    sample.className = 'marker photo';
    sample.style.cssText = 'left:0;top:0;visibility:hidden;pointer-events:none';
    sample.setAttribute('aria-hidden', 'true');
    sample.firstElementChild.hidden = true;
    markerLayer.append(sample);
    // Reserve the actual photo and ticket caption height before placing the floating cards.
    const frame = sample.querySelector('.frame').getBoundingClientRect();
    sample.remove();
    const headline = editorial.getBoundingClientRect();
    ticketLayout = {
      narrow, halfWidth: frame.width / 2, halfHeight: frame.height / 2,
      topLimit: narrow ? Math.max(115, headline.bottom - bounds.top + 10) : 81,
      leftLimit: narrow ? 7 : Math.max(width * .29, headline.right - bounds.left + 12),
    };
  }

  function placeMarkers(intro, positions, active, guide) {
    const { clientWidth: width, clientHeight: height } = stage;
    const pictures = scatter > .69;
    const { narrow, halfWidth, halfHeight, topLimit, leftLimit } = ticketLayout;
    const canSee = (p, targetDepth) => p.depth > targetDepth &&
      p.x > 22 && p.x < width - 22 && p.y > 48 && p.y < height - 50;
    const cards = new Set();
    const front = [];
    if (pictures) {
      const minDepth = width <= 360 ? -.08 : .31;
      const verticalGap = narrow ? 10 : 15;
      const candidates = positions.map((p, index) => ({ ...p, index }))
        .filter(p => canSee(p, minDepth) &&
          p.x > leftLimit + halfWidth && p.x < width - halfWidth - 7 &&
          p.y > topLimit + halfHeight &&
          p.y < height - 58 - halfHeight)
        .sort((a, b) => b.depth - a.depth + .24 * (Number(priorFrames.has(b.index)) - Number(priorFrames.has(a.index))));
      for (const candidate of candidates) {
        if (front.some(p => Math.abs(p.x - candidate.x) < halfWidth * 2 + 13 &&
          Math.abs(p.y - candidate.y) < halfHeight * 2 + verticalGap)) continue;
        front.push(candidate);
        cards.add(candidate.index);
        if (front.length >= (narrow ? 3 : 4)) break;
      }
    }
    priorFrames = cards;
    markButtons.forEach((button, index) => {
      const pos = positions[index];
      const { x, y, depth } = pos;
      const large = cards.has(index);
      const covered = pictures && !large && front.some(p =>
        Math.abs(x - p.x) < halfWidth + 24 && Math.abs(y - p.y) < halfHeight + 24);
      const visible = intro > .95 && !covered && canSee(pos, pictures ? -.28 : .20);
      button.hidden = !visible;
      if (!visible) return;
      button.classList.toggle('photo', large);
      button.classList.toggle('distant', pictures && !large);
      const explained = !pictures && active === index && !modalOpen() && !app.classList.contains('clean');
      const note = button.firstElementChild;
      note.hidden = !explained;
      if (explained) {
        const label = index === guide ? '点开看照片和现场视频' : concerts[index].title;
        if (note.textContent !== label) note.textContent = label;
        button.classList.toggle('label-left', x > width * (width <= 680 ? .5 : .56));
      }
      button.style.left = x + 'px';
      button.style.top = y + 'px';
      button.style.zIndex = String(Math.round(depth * 20 + (large ? 185 : 85)));
      button.style.setProperty('--scale', large ? String(Math.min(1, .81 + depth * .12)) : '1');
    });
    if (capture) updateHandTarget(width, height);
  }

  function tick(now) {
    if (!renderer) return;
    const delta = lastFrame ? Math.min(.048, (now - lastFrame) * .001) : 0;
    lastFrame = now;
    if (startFrame === null) startFrame = now;
    const time = now * .001;
    const intro = animateIntro ? Math.min(1, (now - startFrame) / 5000) : 1;
    if (animateIntro && intro === 1) endIntro();
    const light = (.34 + .66 * Math.min(1, Math.max(0, (intro - .70) / .25))).toFixed(2);
    if (stageLight !== light) {
      app.style.setProperty('--stage-light', light);
      stageLight = light;
    }
    scatter = reduced ? goal : scatter + (goal - scatter) * (1 - Math.exp(-delta * (goal ? 2.8 : 3.35)));
    if (Math.abs(scatter - goal) < .002) scatter = goal;
    if (!pointers.size && !modalOpen() && !stabilise) {
      angle += velocity * delta;
      velocity *= Math.exp(-delta * 5.7);
    }
    focus += ((detail.open ? 1 : 0) - focus) * (1 - Math.exp(-delta * 9));
    const movement = reduced ? 1 : 1 - Math.exp(-delta * 18);
    view.zoom += (targetView.zoom - view.zoom) * movement;
    view.elevation += (targetView.elevation - view.elevation) * movement;
    view.panX += (targetView.panX - view.panX) * movement;
    view.panY += (targetView.panY - view.panY) * movement;
    const readyToExplain = intro > .95 && scatter < .22 && !app.classList.contains('clean') && !modalOpen();
    let guide = -1;
    if (readyToExplain && now < guideUntil && !pointers.size) {
      const { clientWidth: w, clientHeight: h } = stage;
      let best = Infinity;
      markerPositions.forEach((p, index) => {
        if (p.depth < .45 || p.x < 44 || p.x > w - 44 || p.y < h * .30 || p.y > h * .76) return;
        const rank = Math.abs(p.x - w * .61) + Math.abs(p.y - h * .53);
        if (rank < best) { best = rank; guide = index; }
      });
    }
    const active = readyToExplain ? (
      hoveredConcert >= 0 ? hoveredConcert : focusedConcert >= 0 ? focusedConcert : guide
    ) : -1;
    const emphasis = reduced || active !== guide ? .57 : .44 + .18 * Math.sin(time * 2.7);
    renderer.render({ time: reduced ? 0 : time, intro, scatter, angle, focus, view, highlighted: active, emphasis });
    markerPositions = concerts.map((item, index) => renderer.project(item, scatter, reduced ? 0 : time, index));
    placeMarkers(intro, markerPositions, active, guide);
    if (!window.__ready) window.__ready = true;
    requestAnimationFrame(tick);
  }

  function pinchGeometry() {
    const [a, b] = pointers.values();
    return { span: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) * .5, y: (a.y + b.y) * .5 };
  }

  function zoomBy(factor) {
    targetView.zoom = limit(targetView.zoom * factor, .57, 1.68);
  }

  function raiseView(delta) {
    targetView.elevation = limit(targetView.elevation + delta, -.175, 1.34);
  }

  stage.addEventListener('pointerdown', event => {
    if (!renderer || modalOpen() || pointers.size >= 2 || (event.pointerType !== 'touch' && event.button !== 0)) return;
    if (pointers.size && event.pointerType !== 'touch') return;
    const { pointerId, clientX: x, clientY: y } = event;
    pointers.set(pointerId, { x, y, firstX: x, firstY: y, moved: false, t: performance.now() });
    velocity = 0;
    if (pointers.size === 2) {
      pinchCenter = pinchGeometry();
      pinchSpan = pinchCenter.span;
      lastStageTap = null;
      for (const [id, point] of pointers) {
        point.moved = true;
        stage.setPointerCapture(id);
      }
      lastPointerDrag = performance.now();
    }
  });
  stage.addEventListener('pointermove', event => {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    const now = performance.now();
    let dx = event.clientX - pointer.x;
    let dy = event.clientY - pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (pointers.size === 2) {
      const next = pinchGeometry();
      if (pinchSpan > 14 && next.span > 14) {
        zoomBy(pinchSpan / next.span);
        targetView.panX = limit(targetView.panX + (next.x - pinchCenter.x) / stage.clientWidth, -.28, .28);
        targetView.panY = limit(targetView.panY + (next.y - pinchCenter.y) / stage.clientHeight, -.24, .24);
      }
      pinchCenter = next;
      pinchSpan = next.span;
      lastPointerDrag = now;
      pointer.t = now;
      event.preventDefault();
      return;
    }
    const moved = Math.hypot(pointer.x - pointer.firstX, pointer.y - pointer.firstY);
    const touch = event.pointerType === 'touch';
    if (moved > (touch ? 5 : 7) && !pointer.moved) {
      dx = pointer.x - pointer.firstX;
      dy = pointer.y - pointer.firstY;
      pointer.moved = true;
      lastStageTap = null;
      stage.setPointerCapture(event.pointerId);
    }
    if (pointer.moved) {
      const change = dx * (touch ? .012 : .0081);
      angle += change;
      velocity = reduced || touch ? 0 : limit(change * 1000 / Math.max(10, now - pointer.t), -4, 4);
      raiseView(-dy * (touch ? .0092 : .0067));
      lastPointerDrag = now;
      event.preventDefault();
    }
    pointer.t = now;
  });
  function finishDrag(event) {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    pointers.delete(event.pointerId);
    if (pointer.moved) lastPointerDrag = performance.now();
    if (pinchCenter || event.type === 'pointercancel' || performance.now() - pointer.t > 90) velocity = 0;
    if (pinchCenter) {
      pinchSpan = 0;
      pinchCenter = null;
      for (const remaining of pointers.values()) {
        remaining.firstX = remaining.x;
        remaining.firstY = remaining.y;
        remaining.moved = false;
      }
    } else if (!pointer.moved && event.type === 'pointerup' && event.pointerType === 'touch' && event.target === canvas) {
      const now = performance.now();
      if (lastStageTap && now - lastStageTap.t < 315 && Math.hypot(pointer.x - lastStageTap.x, pointer.y - lastStageTap.y) < 24) {
        Object.assign(targetView, defaultView);
        if (stage.clientWidth <= 680) targetView.zoom = 1.24;
        angle = -.09;
        lastStageTap = null;
      } else {
        lastStageTap = { x: pointer.x, y: pointer.y, t: now };
      }
    }
    stabilise = Boolean(detail.open);
  }
  addEventListener('pointerup', finishDrag);
  addEventListener('pointercancel', finishDrag);
  stage.addEventListener('lostpointercapture', event => {
    // Safari and Chromium can transfer implicit capture from a child to the stage.
    if (event.target === stage && !stage.hasPointerCapture(event.pointerId)) finishDrag(event);
  });
  stage.addEventListener('wheel', event => {
    if (!renderer || modalOpen()) return;
    event.preventDefault();
    const speed = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1;
    zoomBy(Math.exp(limit(event.deltaY * speed, -300, 300) * .00135));
  }, { passive: false });

  function setClean(enabled) {
    app.classList.toggle('clean', enabled);
    tips.clean.setAttribute('aria-pressed', String(enabled));
    tips['leave-clean'].hidden = !enabled;
  }
  tips.clean.addEventListener('click', () => setClean(!app.classList.contains('clean')));
  tips['leave-clean'].addEventListener('click', () => setClean(false));
  tips.portrait.addEventListener('click', () => {
    const next = app.classList.toggle('portrait');
    tips.portrait.setAttribute('aria-pressed', String(next));
    resize();
  });
  tips.skip.addEventListener('click', endIntro);
  byId('replay').addEventListener('click', replay);
  tips.formation.addEventListener('click', () => setFormation(!goal));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !modalOpen()) setClean(false);
    if (event.repeat || modalOpen() || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.toLowerCase() === 'r') replay();
    if (event.key.toLowerCase() === 'h') setClean(!app.classList.contains('clean'));
    if (event.key === 'ArrowLeft') angle -= .16;
    if (event.key === 'ArrowRight') angle += .16;
    if (event.key === 'ArrowUp') raiseView(.085);
    if (event.key === 'ArrowDown') raiseView(-.085);
    if (event.key === '+' || event.key === '=') zoomBy(.90);
    if (event.key === '-') zoomBy(1.11);
  });

  let stream = null;
  let tracker = null;
  let capture = null;
  let timer = null;
  let candidate = '';
  let since = 0;
  let holdPoint = null;
  let gestureUsed = false;
  let swipeStart = null;
  let lastHandFrame = 0;
  let lastHandAction = -Infinity;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const fingers = [[8, 6], [12, 10], [16, 14], [20, 18]];
  const holdTime = { open: 820, fist: 630, pinch: 190 };

  function palmPosition(hand) {
    return {
      x: (hand[0].x + hand[5].x + hand[17].x) / 3,
      y: (hand[0].y + hand[5].y + hand[17].y) / 3,
    };
  }

  function classify(points, position) {
    const centre = points[0];
    const palm = distance(points[9], centre);
    if (palm <= .025) return '';
    const extended = fingers.map(([tip, joint]) =>
      distance(points[tip], centre) > distance(points[joint], centre) * 1.17);
    const thumb = points[4];
    const index = points[8];
    const pinchGap = Math.hypot(thumb.x - index.x, thumb.y - index.y);
    const pinchLimit = palm * (candidate === 'pinch' ? .56 : .45);
    if (pinchGap < pinchLimit && Math.abs(thumb.z - index.z) < palm * .60) {
      const otherFingersOpen = extended.slice(1).filter(Boolean).length >= 2;
      const indexReachesOut = distance(index, points[5]) > palm * .45 &&
        distance(index, points[12]) > palm * .48;
      if (otherFingersOpen || indexReachesOut) return 'pinch';
    }
    const count = extended.filter(Boolean).length;
    if (count === 4) return 'open';
    if (count > 1 || position.y > .75 || position.y < .14 || position.x < .13 || position.x > .87) return '';
    const visible = [0, 4, 8, 12, 16, 20].every(index => {
      const point = points[index];
      return point.x > .025 && point.x < .975 && point.y > .025 && point.y < .94;
    });
    const folded = fingers.filter(([tip, joint]) =>
      distance(points[tip], centre) < distance(points[joint], centre) * 1.02).length;
    return visible && folded >= 3 && distance(points[4], points[9]) < palm * 1.05 ? 'fist' : '';
  }

  function highlightHandTarget(index) {
    if (index === handTarget) return;
    if (handTarget >= 0) markButtons[handTarget].classList.toggle('hand-target', false);
    handTarget = index;
    if (handTarget >= 0) markButtons[handTarget].classList.add('hand-target');
  }

  function updateHandTarget(width, height) {
    if (modalOpen() || animateIntro) return highlightHandTarget(-1);
    const centre = width * (width <= 680 ? .5 : .635);
    const middle = height * .49;
    let best = Infinity;
    let target = -1;
    markerPositions.forEach(({ x, y }, index) => {
      const button = markButtons[index];
      if (button.hidden) return;
      const score = Math.hypot(x - centre, (y - middle) * .62) +
        (button.classList.contains('distant') ? 100 : 0) - (index === handTarget ? 13 : 0);
      if (score < best) {
        target = index;
        best = score;
      }
    });
    highlightHandTarget(target);
  }

  function swipeByHand({ x, y }, now) {
    if (!swipeStart || now - swipeStart.time > 620) swipeStart = { x, y, time: now };
    const dx = swipeStart.x - x;
    if (now - lastHandAction < 650 || Math.abs(dx) < .13 || Math.abs(dx) < Math.abs(y - swipeStart.y) * 1.65) return false;
    lastHandAction = now;
    swipeStart = null;
    gestureUsed = true;
    if (detail.open) switchConcert(dx < 0 ? 1 : -1);
    else if (!modalOpen()) {
      const turn = -Math.sign(dx);
      angle += turn * (reduced ? .72 : .16);
      if (!reduced) velocity = turn * 3.2;
    }
    return true;
  }

  function useGesture(gesture) {
    if (gesture === 'open') {
      if (!modalOpen()) setFormation(true);
    } else if (gesture === 'fist') {
      const openDialog = [detail, drawer, albums].find(dialog => dialog.open);
      if (openDialog) openDialog.close();
      else setFormation(false);
    } else if (detail.open) {
      if (!player.hidden && !player.paused) player.pause();
      else void startPlayback(true);
    } else if (!modalOpen() && handTarget >= 0) {
      openEvent(concerts[handTarget]);
    }
  }

  function resetHandCandidate() {
    candidate = '';
    holdPoint = null;
    swipeStart = null;
    gestureUsed = false;
  }

  function evaluateHand() {
    if (!capture || capture.readyState < 2 || animateIntro) return;
    const now = performance.now();
    if (pointers.size || now - lastPointerDrag < 220) {
      resetHandCandidate();
      return;
    }
    if (now - lastHandFrame > 320) resetHandCandidate();
    lastHandFrame = now;
    try {
      const frame = tracker.detectForVideo(capture, now);
      const hand = frame.landmarks[0];
      const position = hand && palmPosition(hand);
      const next = hand ? classify(hand, position) : '';
      if (candidate !== next) {
        candidate = next;
        since = now;
        holdPoint = position;
        gestureUsed = false;
        swipeStart = null;
      }
      if (candidate === 'open' && swipeByHand(position, now)) return;
      if ((candidate === 'open' || candidate === 'fist') &&
          Math.hypot(position.x - holdPoint.x, position.y - holdPoint.y) > (candidate === 'fist' ? .028 : .038)) {
        holdPoint = position;
        since = now;
      }
      const selecting = candidate === 'pinch' && !modalOpen();
      if (candidate && !gestureUsed && now - since >= holdTime[candidate] &&
          now - lastHandAction >= (selecting ? 260 : 650)) {
        if (selecting && (handTarget < 0 || markButtons[handTarget].hidden)) {
          updateHandTarget(stage.clientWidth, stage.clientHeight);
          if (handTarget < 0) {
            if (now - since >= 850) {
              gestureUsed = true;
              showMessage('先左右挥手，把一场演唱会转进画面，再捏合打开。');
            }
            return;
          }
        }
        gestureUsed = true;
        if (candidate === 'open' && (modalOpen() || goal)) return;
        if (candidate === 'fist' && !modalOpen() && !goal) return;
        lastHandAction = now;
        useGesture(candidate);
      }
    } catch {
      stopCamera();
      showMessage('手势识别已暂停，可以继续点击操作。');
    }
  }
  function stopCamera() {
    clearInterval(timer);
    timer = null;
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    capture = null;
    resetHandCandidate();
    lastHandFrame = 0;
    lastHandAction = -Infinity;
    highlightHandTarget(-1);
    handHint.hidden = true;
    updateSceneHint();
    tips.camera.textContent = '开启手势';
    tips.camera.setAttribute('aria-pressed', 'false');
  }
  async function loadTracker() {
    if (tracker) return;
    const base = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
    const { FilesetResolver, HandLandmarker } = await import(base + '/vision_bundle.mjs');
    const vision = await FilesetResolver.forVisionTasks(base + '/wasm');
    tracker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task' },
      runningMode: 'VIDEO', numHands: 1,
    });
  }
  tips.camera.addEventListener('click', async () => {
    if (stream) return stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) return showMessage('当前入口无法使用摄像头。你仍可用按钮展开和聚拢。');
    tips.camera.disabled = true;
    tips.camera.textContent = '准备手势…';
    let initTimeout;
    try {
      const deadline = new Promise((_, reject) => { initTimeout = setTimeout(() => reject(new Error('Hand model timeout')), 16000); });
      await Promise.race([loadTracker(), deadline]);
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 } } });
      capture = document.createElement('video');
      capture.muted = true;
      capture.playsInline = true;
      capture.srcObject = stream;
      await capture.play();
      timer = setInterval(evaluateHand, 112);
      tips.camera.textContent = '关闭手势';
      tips.camera.setAttribute('aria-pressed', 'true');
      updateSceneHint();
      showMessage('张手停稳散开，握拳停稳聚拢。左右挥动转树，拇指食指捏合选中。');
    } catch {
      stopCamera();
      showMessage('手势暂时无法开启。舞台按钮、鼠标和触屏仍可使用。');
    } finally {
      clearTimeout(initTimeout);
      tips.camera.disabled = false;
    }
  });
  addEventListener('pagehide', stopCamera);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    stopCamera();
    fallback();
  });

  try {
    renderer = window.createBerryStage(canvas, concerts, small);
    app.dataset.particles = String(renderer.particleCount);
    setFormation(false);
    if (animateIntro) tips.caption.textContent = '舞台即将亮起';
    else endIntro();
    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    resize();
    document.fonts.ready.then(() => {
      resize();
      requestAnimationFrame(tick);
    });
  } catch (error) {
    console.warn('Berry stage renderer:', error.message);
    fallback();
  }
})();
