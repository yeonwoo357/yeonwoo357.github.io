// Idea 슬라이드: 드래그, 스와이프, 버튼, 방향키로 넘깁니다.
const smooth = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

for (const root of document.querySelectorAll(".carousel")) {
  const track = root.querySelector(".carousel__track");
  const slides = [...track.children];
  const [prev, next] = root.querySelectorAll(".carousel__nav button");
  const count = root.querySelector(".carousel__count");
  let current = -1;
  let target = 0;
  let drag = null;
  let settle = 0;

  const center = (s) => s.offsetLeft + s.offsetWidth / 2 - track.clientWidth / 2;
  const nearest = (x) =>
    slides.reduce((best, s, i) =>
      Math.abs(center(s) - x) < Math.abs(center(slides[best]) - x) ? i : best, 0);

  const show = (i) => {
    if (i === current) return;
    current = i;
    slides.forEach((s, n) => s.classList.toggle("is-current", n === i));
    count.textContent = `${i + 1} / ${slides.length}`;
    prev.disabled = i === 0;
    next.disabled = i === slides.length - 1;
  };

  const go = (i, behavior = smooth) => {
    target = Math.max(0, Math.min(slides.length - 1, i));
    track.scrollTo({ left: center(slides[target]), behavior });
    show(target);
  };

  // 멈춘 뒤에 현재 화면을 확정하고 자석처럼 붙는 스크롤을 다시 켬
  const settleSoon = (wait) => {
    clearTimeout(settle);
    settle = setTimeout(() => {
      if (drag) return;
      track.classList.remove("is-dragging");
      target = nearest(track.scrollLeft);
      show(target);
    }, wait);
  };
  track.addEventListener("scroll", () => settleSoon(120));

  prev.addEventListener("click", () => go(target - 1));
  next.addEventListener("click", () => go(target + 1));
  track.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    go(target + step);
  });

  // 터치는 브라우저 기본 스와이프를 쓰고, 마우스만 직접 처리
  track.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    drag = { x: e.clientX, left: track.scrollLeft, moved: 0 };
    track.setPointerCapture(e.pointerId);
    track.classList.add("is-dragging");
  });
  track.addEventListener("pointermove", (e) => {
    if (!drag) return;
    drag.moved = e.clientX - drag.x;
    track.scrollLeft = drag.left - drag.moved;
  });
  const release = (e) => {
    if (!drag) return;
    const { moved } = drag;
    drag = null;
    if (Math.abs(moved) < 6) {
      // 옆 화면을 클릭하면 그 화면으로 이동
      const hit = slides.findIndex((s) => {
        const r = s.getBoundingClientRect();
        return e.clientX >= r.left && e.clientX <= r.right;
      });
      go(hit < 0 ? target : hit);
    } else {
      const landed = nearest(track.scrollLeft);
      go(landed === target && Math.abs(moved) > 40 ? target - Math.sign(moved) : landed);
    }
    settleSoon(300);
  };
  track.addEventListener("pointerup", release);
  track.addEventListener("pointercancel", release);

  addEventListener("resize", () => go(target, "auto"));
  root.querySelector(".carousel__nav").hidden = false;
  show(0);
}
