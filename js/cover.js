// 첫 화면: 휠을 돌리면 토끼가 떨어졌다 만나고, 배경이 다음 브랜드 색으로 바뀝니다.
const cover = document.querySelector(".cover");
const wave = cover.querySelector(".cover__wave");
const wheel = cover.querySelector(".wheel");
const disc = cover.querySelector(".wheel__disc");
const spinButton = cover.querySelector(".cover__spin");
const themes = ["crimson", "ink", "cream"];
const still = matchMedia("(prefers-reduced-motion: reduce)");
let theme = themes.indexOf(cover.dataset.theme);

const land = () => cover.classList.toggle("is-picked");

async function spin() {
  if (cover.classList.contains("is-spinning")) return;
  theme = (theme + 1) % themes.length;
  if (still.matches) {
    land();
    cover.dataset.theme = themes[theme];
    return;
  }
  cover.classList.add("is-spinning");

  // 결과 화면의 휠은 60도 돌아간 배치라 그 자리에 맞춰 멈춤
  const turn = cover.classList.contains("is-picked") ? 1020 : 1140;
  const rolling = disc.animate(
    [{ transform: "rotate(0deg)" }, { transform: `rotate(${turn}deg)` }],
    { duration: 1900, easing: "cubic-bezier(.2, .6, .1, 1)", fill: "forwards" });

  const box = cover.getBoundingClientRect();
  const hub = wheel.getBoundingClientRect();
  const x = hub.left + hub.width / 2 - box.left;
  const y = hub.top + hub.height / 2 - box.top;
  const reach = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
  wave.dataset.theme = themes[theme];
  wave.style.setProperty("--x", `${x}px`);
  wave.style.setProperty("--y", `${y}px`);
  const timing = { duration: 1100, delay: 450, easing: "cubic-bezier(.5, 0, .2, 1)", fill: "both" };
  wave.style.visibility = "visible";
  const spread = wave.animate(
    [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${reach}px at ${x}px ${y}px)` }], timing);
  const grooves = wave.animate(
    [{ opacity: 1 }, { opacity: 1, offset: .55 }, { opacity: 0 }],
    { duration: 1700, delay: 450, fill: "both", pseudoElement: "::after" });

  // 색이 글자를 지나갈 때 글자색도 바꿈 (배경은 다 덮인 뒤에)
  const recolour = cover.animate([], { duration: 950 });
  recolour.finished.then(() => {
    cover.style.setProperty("background", getComputedStyle(cover).backgroundColor);
    cover.dataset.theme = themes[theme];
  });

  await rolling.finished;
  land();
  rolling.cancel();
  cover.classList.remove("is-spinning");
  await Promise.all([spread.finished, grooves.finished]);
  if (cover.classList.contains("is-spinning")) return;
  cover.style.removeProperty("background");
  wave.style.visibility = "hidden";
  spread.cancel();
  grooves.cancel();
}

for (const button of [wheel, spinButton]) {
  button.hidden = false;
  button.addEventListener("click", spin);
}
cover.querySelector(".cover__logo").addEventListener("click", spin);

// 마우스를 따라 아이폰이 살짝 기울어짐
if (matchMedia("(hover: hover)").matches && !still.matches) {
  cover.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    cover.classList.add("is-live");
    const r = cover.getBoundingClientRect();
    cover.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3));
    cover.style.setProperty("--my", ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3));
  });
  cover.addEventListener("pointerleave", () => {
    cover.classList.remove("is-live");
  });
}
