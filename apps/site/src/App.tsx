import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';

import { Channel } from './Channel';

const REPO_URL = 'https://github.com/effx13/fixdcinside';

const CONTAINER = 'mx-auto w-full max-w-page px-4 sm:px-6 lg:px-8';
const CARD = 'rounded-[20px] bg-paper-2 p-6 sm:p-7';
const SECTION_TITLE = 'text-section leading-[1.18] font-extrabold tracking-[-0.03em]';

const URL_SHAPES = [
  {
    name: '정식 갤러리',
    sub: 'gall.',
    path: '/board/view/?id=cat&no=1234567',
    note: '주소 창에 보이는 그대로 씁니다.',
    span: 'lg:col-span-2',
  },
  {
    name: '마이너 갤러리',
    sub: 'gall.',
    path: '/mgallery/board/view/?id=dog&no=1234567',
    note: '/mgallery로 시작하는 주소입니다.',
    span: 'lg:col-span-2',
  },
  {
    name: '미니, 인물 갤러리',
    sub: 'gall.',
    path: '/mini/board/view/?id=cat&no=1234567',
    note: '인물 갤러리는 /mini 자리에 /person이 옵니다.',
    span: 'lg:col-span-2',
  },
  {
    name: '모바일 주소',
    sub: 'm.',
    path: '/board/dog/1234567',
    note: 'm.dcinside.com 링크도 똑같이 fix만 붙입니다.',
    span: 'lg:col-span-3',
  },
  {
    name: '짧은 주소',
    sub: '',
    path: '/cat/1234567',
    note: '갤러리 아이디와 글 번호만 적어도 됩니다.',
    span: 'lg:col-span-3',
  },
];

/** Lets a long path wrap before its query and between parameters, not inside a number. */
function withBreaks(path: string) {
  return path.split(/(?=[?&])/).map((part, index) => (
    <span key={index}>
      {index > 0 && <wbr />}
      {part}
    </span>
  ));
}

const OTHER_APPS = ['텔레그램', '슬랙', '카카오톡', 'X', '페이스북', '왓츠앱', '마스토돈', '미스키'];

const revealDelay = (index: number): CSSProperties & Record<'--i', number> => ({ '--i': index });

function Wordmark() {
  return (
    <a
      aria-label="FixDcinside 홈"
      className="flex items-center gap-2.5 font-extrabold tracking-[-0.02em]"
      href="/"
    >
      <img alt="" height="32" src="/icon.svg" width="32" />
      FixDcinside
    </a>
  );
}

function Step({ index, title, children }: { index: number; title: string; children: ReactNode }) {
  return (
    <li className={`${CARD} flex flex-col gap-3`} data-reveal style={revealDelay(index)}>
      <span className="text-2xl font-extrabold text-accent-text tabular-nums">{index + 1}</span>
      <h3 className="text-xl font-bold">{title}</h3>
      {children}
    </li>
  );
}

export function App() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    for (const element of document.querySelectorAll('[data-reveal]')) observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <header
        className={`sticky top-0 z-50 border-b transition-colors duration-200 ${
          scrolled ? 'border-rule bg-paper/80 backdrop-blur-md' : 'border-transparent'
        }`}
      >
        <div className={`${CONTAINER} flex h-16 items-center justify-between`}>
          <Wordmark />
          <nav aria-label="주요 메뉴">
            <ul className="flex items-center gap-1 text-[0.9375rem] text-ink-2">
              <li className="hidden sm:block">
                <a
                  className="rounded-lg px-3 py-2 transition-colors duration-200 hover:bg-paper-2"
                  href="#how"
                >
                  사용법
                </a>
              </li>
              <li className="hidden sm:block">
                <a
                  className="rounded-lg px-3 py-2 transition-colors duration-200 hover:bg-paper-2"
                  href="#urls"
                >
                  지원 주소
                </a>
              </li>
              <li>
                <a
                  className="rounded-lg px-3 py-2 transition-colors duration-200 hover:bg-paper-2"
                  href={REPO_URL}
                >
                  GitHub
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </header>

      <main>
        <section
          aria-labelledby="hero-title"
          className="bg-[radial-gradient(60%_70%_at_85%_0%,var(--color-accent-wash),transparent_70%),radial-gradient(40%_45%_at_0%_55%,var(--color-accent-wash),transparent_70%)]"
        >
          <div
            className={`${CONTAINER} grid items-start gap-10 pt-10 pb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16 lg:pt-14 lg:pb-28`}
          >
            <div className="flex flex-col items-start gap-6">
              <h1 className="text-display leading-[1.16] font-extrabold tracking-[-0.03em]" id="hero-title">
                <span className="lg:whitespace-nowrap">dcinside 앞에 fix만 붙이면</span>
                <br />
                디시 글이 <span className="text-accent-text">제대로</span> 보입니다
              </h1>
              <p className="max-w-[34ch] text-lg text-ink-2 sm:text-xl">
                <code className="font-mono text-[0.9em]">gall.dcinside.com</code>을{' '}
                <code className="font-mono text-[0.9em]">gall.fixdcinside.com</code>으로. 세 글자만 붙이면
                디스코드 미리보기에 제목, 본문, 사진이 뜹니다.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  className="inline-flex h-12 items-center rounded-xl bg-accent px-6 font-bold whitespace-nowrap text-accent-ink transition-colors duration-200 hover:bg-accent-hover active:translate-y-px"
                  href="#how"
                >
                  사용법 보기
                </a>
                <a
                  className="inline-flex h-12 items-center rounded-xl border border-rule px-6 font-bold whitespace-nowrap transition-colors duration-200 hover:bg-paper-2 active:translate-y-px"
                  href={REPO_URL}
                >
                  GitHub에서 보기
                </a>
              </div>
            </div>
            <Channel />
          </div>
        </section>

        <section aria-labelledby="how-title" className={`${CONTAINER} py-20 lg:py-28`} id="how">
          <h2 className={SECTION_TITLE} id="how-title">
            주소에 fix 세 글자만 붙이면 됩니다
          </h2>
          <ol className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)]">
            <Step index={0} title="링크 복사">
              <p className="text-ink-2">디시에서 글이나 갤러리 목록의 주소를 그대로 복사합니다.</p>
            </Step>
            <Step index={1} title="fix 붙이기">
              <p className="rounded-xl bg-paper p-4 font-mono text-[0.8125rem] leading-7 break-words">
                <span className="block text-muted">
                  https://gall.dcinside.com/board/view/
                  <wbr />
                  ?id=cat&amp;
                  <wbr />
                  no=1234567
                </span>
                <span className="block">
                  https://gall.<ins className="font-bold text-accent-text no-underline">fix</ins>
                  dcinside.com/board/view/
                  <wbr />
                  ?id=cat&amp;
                  <wbr />
                  no=1234567
                </span>
              </p>
              <p className="text-ink-2">나머지 주소는 한 글자도 건드리지 않습니다.</p>
            </Step>
            <Step index={2} title="디스코드에 붙여넣기">
              <p className="text-ink-2">미리보기가 뜨고, 링크를 누른 사람은 원래 디시 글로 갑니다.</p>
            </Step>
          </ol>
        </section>

        <section aria-labelledby="urls-title" className="border-y border-rule" id="urls">
          <div className={`${CONTAINER} py-20 lg:py-28`}>
            <h2 className={SECTION_TITLE} id="urls-title">
              갤러리 종류를 가리지 않습니다
            </h2>
            <p className="mt-4 max-w-[52ch] text-lg text-ink-2">
              글 주소도, 목록 주소도 받습니다. 목록을 넣으면 최근 글 여섯 개가 미리보기에 뜹니다.
            </p>
            <ul className="mt-10 grid gap-4 lg:grid-cols-6">
              {URL_SHAPES.map((shape, index) => (
                <li
                  className={`${CARD} flex flex-col gap-3 ${shape.span}`}
                  data-reveal
                  key={shape.name}
                  style={revealDelay(index)}
                >
                  <h3 className="text-xl font-bold">{shape.name}</h3>
                  <p className="font-mono text-[0.8125rem] leading-6 break-words">
                    <span className="text-muted">{shape.sub}</span>
                    <span className="font-bold text-accent-text">fix</span>
                    <span className="text-muted">dcinside.com</span>
                    {withBreaks(shape.path)}
                  </p>
                  <p className="text-ink-2">{shape.note}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="apps-title" className={`${CONTAINER} py-20 lg:py-28`} id="apps">
          <h2 className={SECTION_TITLE} id="apps-title">
            디스코드 말고도 미리보기가 뜹니다
          </h2>
          <div className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <div
              className="flex flex-col gap-3 rounded-[20px] bg-accent p-6 text-accent-ink sm:p-8"
              data-reveal
            >
              <h3 className="text-2xl font-bold">디스코드</h3>
              <p className="max-w-[40ch] text-lg">
                마스토돈 글 형식으로 답해서 작성자, 본문, 사진 최대 네 장, 시각이 붙은 푸터까지 나옵니다.
              </p>
            </div>
            <div className={`${CARD} flex flex-col gap-4 sm:p-8`} data-reveal style={revealDelay(1)}>
              <h3 className="text-2xl font-bold">그 밖의 앱</h3>
              <p className="text-ink-2">제목, 본문 앞부분, 첫 사진이나 동영상 하나가 나옵니다.</p>
              <ul className="flex flex-wrap gap-2 text-sm">
                {OTHER_APPS.map((app) => (
                  <li className="rounded-full border border-rule px-3 py-1" key={app}>
                    {app}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-rule">
        <div
          className={`${CONTAINER} flex flex-col gap-4 py-10 text-sm text-muted sm:flex-row sm:items-center sm:justify-between`}
        >
          <div className="flex flex-col gap-3 text-ink">
            <Wordmark />
          </div>
          <p className="max-w-none">
            디시인사이드와 무관한 비공식 프로젝트입니다. 원문의 저작권은 각 작성자에게 있습니다.
          </p>
          <a className="font-bold text-ink underline underline-offset-4" href={REPO_URL}>
            GitHub
          </a>
        </div>
      </footer>
    </>
  );
}
