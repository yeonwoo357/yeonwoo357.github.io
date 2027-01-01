// Solution 의 휴대폰: 가운데에 온 화면만 조작 영상을 자동 재생하고, 지금 누르는 항목을 옆 설명에서 진하게 보여 줍니다.
// Safari 는 저전력 모드에서 영상의 자동 재생을 막으므로, 막히면 같은 파일을 직접 풀어 그립니다.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FPS = 30;
let blocked = false;
let inView = false; // Solution 섹션이 조금이라도 화면에 들어와 있는지
let tables = null;

// 영상 파일을 직접 풀어 캔버스에 한 장면씩 그림. onTime 으로 지금 보이는 시각을 알려 줌
const drawVideo = async (canvas, src, onTime, alive) => {
  tables ??= fetch(new URL('frames.json?v=2', src)).then((r) => r.json());
  const [table, bytes] = await Promise.all([tables, fetch(src).then((r) => r.arrayBuffer())]);
  const { codec, setup, width, height, packets } = table[src.match(/(\w+)\.mp4/)[1]];
  if (!alive()) return;
  const paper = canvas.getContext('2d');
  const total = packets.length;
  const ready = [];
  let next = 0;
  let base = null;
  let failed = null;
  const decoder = new VideoDecoder({ output: (frame) => ready.push(frame), error: (e) => { failed = e; } });
  decoder.configure({ codec, description: Uint8Array.from(atob(setup), (c) => c.charCodeAt(0)), codedWidth: width, codedHeight: height });
  try {
    while (alive() && !failed) {
      while (ready.length + decoder.decodeQueueSize < 5) {
        const [at, size, order, key] = packets[next % total];
        const loop = Math.floor(next / total);
        decoder.decode(new EncodedVideoChunk({ type: key ? 'key' : 'delta', timestamp: Math.round((loop * total + order) * 1e6 / FPS), data: new Uint8Array(bytes, at, size) }));
        next += 1;
      }
      const now = await new Promise(requestAnimationFrame);
      if (!alive()) break; // 기다리는 사이 화면을 벗어났으면 그만
      if (!ready.length) continue;
      const first = ready[0].timestamp / 1000;
      // 처음이거나 다른 탭에 다녀와 많이 밀렸으면 지금부터 이어서
      if (base === null || now - base - first > 300) base = now - first;
      let frame = null;
      while (ready.length && ready[0].timestamp / 1000 <= now - base + 4) { frame?.close(); frame = ready.shift(); }
      if (!frame) continue;
      // 캔버스를 화면의 실제 픽셀 수에 맞춰 흐려지지 않게
      const wide = Math.min(width, Math.round((canvas.clientWidth || canvas.width) * devicePixelRatio));
      if (canvas.isConnected && canvas.width !== wide) { canvas.width = wide; canvas.height = Math.round(wide * height / width); }
      paper.imageSmoothingQuality = 'high';
      paper.drawImage(frame, 0, 0, canvas.width, canvas.height);
      onTime((frame.timestamp / 1e6) % (total / FPS));
      frame.close();
    }
  } finally {
    ready.forEach((frame) => frame.close());
    if (decoder.state !== 'closed') decoder.close();
  }
  if (failed) throw failed;
};

const demos = calm ? [] : [...document.querySelectorAll('.demo')].map((phone) => {
  const slide = phone.closest('li');
  const video = phone.querySelector('video');
  const items = [...slide.querySelectorAll('.ui li')];
  const cues = video.dataset.cues.split(',').map(Number);
  video.muted = true;

  let leaving = 0;
  let picture = null;

  const wantsPlay = () => inView && slide.classList.contains('is-current') && !leaving;
  const mark = (n) => items.forEach((item, i) => {
    item.classList.toggle('is-now', i === n);
    item.classList.toggle('is-off', n >= 0 && i !== n);
  });
  const follow = (time) => mark(cues.findLastIndex((t) => time >= t - .05));

  const dropPicture = () => {
    picture?.remove();
    picture = null;
  };
  const showPicture = async () => {
    if (picture) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'demo__moving';
    canvas.width = Math.min(video.width, Math.round(video.clientWidth * devicePixelRatio));
    canvas.height = Math.round(canvas.width * video.height / video.width);
    picture = canvas;
    const alive = () => picture === canvas;
    try {
      await drawVideo(canvas, video.src, (time) => {
        if (!canvas.isConnected) { video.after(canvas); phone.classList.add('is-playing'); }
        if (!leaving) follow(time);
      }, alive);
    } catch {
      // 오래된 Safari: 영상 파일을 움직이는 이미지로 보여 줌 (항목 표시는 생략)
      if (!alive()) return;
      canvas.remove();
      picture = new Image();
      picture.className = 'demo__moving';
      picture.alt = '';
      picture.src = video.src;
      mark(-1);
      phone.classList.add('is-playing');
      video.after(picture);
    }
  };

  const start = () => {
    if (blocked) return showPicture();
    video.play().catch((error) => {
      if (error.name !== 'NotAllowedError') return;
      blocked = true;
      demos.forEach((update) => update());
    });
  };
  const reset = () => {
    clearTimeout(leaving);
    leaving = 0;
    dropPicture();
    video.pause();
    video.currentTime = 0;
    phone.classList.remove('is-playing', 'is-leaving');
  };

  const update = () => {
    if (!slide.classList.contains('is-current')) {
      if (!phone.classList.contains('is-playing')) return dropPicture();
      if (leaving) return;
      phone.classList.add('is-leaving');
      mark(-1);
      leaving = setTimeout(reset, 350);
      return;
    }
    if (leaving) reset();
    if (wantsPlay()) start();
    else { video.pause(); dropPicture(); }
  };

  video.addEventListener('playing', () => {
    if (wantsPlay()) { phone.classList.add('is-playing'); follow(video.currentTime); }
  });
  video.addEventListener('timeupdate', () => { if (!blocked && wantsPlay()) follow(video.currentTime); });
  new MutationObserver(update).observe(slide, { attributeFilter: ['class'] });
  return update;
});

// 제목이든 휴대폰이든 섹션이 화면에 들어오는 순간 바로 재생
const seen = new Set();
const watcher = new IntersectionObserver((entries) => {
  entries.forEach(({ target, isIntersecting }) => (isIntersecting ? seen.add(target) : seen.delete(target)));
  if (inView === seen.size > 0) return;
  inView = seen.size > 0;
  demos.forEach((update) => update());
});
document.querySelectorAll('#solution, .carousel:has(.demo)').forEach((part) => watcher.observe(part));
document.addEventListener('visibilitychange', () => { if (!document.hidden) demos.forEach((update) => update()); });
