// 반복 영상: 화면에 보일 때만 재생. 버튼이 있으면 그 버튼으로 멈출 수 있음
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.querySelectorAll('video[data-loop]').forEach((video) => {
  const button = video.parentElement.querySelector('.play');
  let wanted = !still;
  const label = () => { if (button) button.textContent = wanted ? 'Pause' : 'Play'; };
  label();
  if (button) {
    button.hidden = false;
    button.addEventListener('click', () => {
      wanted = !wanted;
      label();
      wanted ? video.play() : video.pause();
    });
  }
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && wanted) {
      video.play().catch((error) => {
        if (error.name === 'AbortError') return; // 재생 전에 화면 밖으로 나간 경우
        if (button) { wanted = false; label(); }
      });
    } else video.pause();
  }, { threshold: 0.2 }).observe(video);
});

// 썸네일 영상: 마우스를 올리거나 키보드로 선택했을 때만 재생
if (!still) document.querySelectorAll('video[data-hover]').forEach((video) => {
  const link = video.closest('a');
  const play = () => video.play().catch(() => {});
  const stop = () => { if (!link.matches(':hover, :focus-visible')) video.pause(); };
  link.addEventListener('mouseenter', play);
  link.addEventListener('mouseleave', stop);
  link.addEventListener('focus', () => { if (link.matches(':focus-visible')) play(); });
  link.addEventListener('blur', stop);
});
