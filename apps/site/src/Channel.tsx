import { type ReactNode, useEffect, useState } from 'react';

const PATH = '/board/view/?id=dog&no=1234567';

/** When each piece of the conversation shows up: three messages, then the embed. */
const SHOW_AT_MS = [250, 1050, 1850, 2400];
const ALL_SHOWN = SHOW_AT_MS.length;

function Reveal({ shown, children }: { shown: boolean; children: ReactNode }) {
  return (
    <div
      className={`transition-[opacity,transform] duration-[420ms] ease-out ${shown ? '' : 'translate-y-2 opacity-0'}`}
    >
      {children}
    </div>
  );
}

function Message({
  name,
  initial,
  time,
  children,
}: {
  name: string;
  initial: string;
  time: string;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-full bg-stage-2 text-sm font-bold text-stage-ink"
      >
        {initial}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2">
          <span className="font-bold">{name}</span>
          <span className="text-xs text-stage-muted">{time}</span>
        </p>
        {children}
      </div>
    </div>
  );
}

const linkText = 'font-mono text-[0.8125rem] break-all text-stage-link';

function Embed() {
  return (
    <div className="mt-3 flex max-w-md overflow-hidden rounded-lg bg-stage-2">
      <span aria-hidden="true" className="w-1 shrink-0 bg-brand" />
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3.5 text-sm">
        <p className="flex items-center gap-2 font-bold">
          <img alt="" className="size-5 rounded-full" height="20" src="/icon.svg" width="20" />
          ㅇㅇ (211.36)
        </p>
        <p className="font-bold">간식 숨긴 거 들킨 표정 ㅋㅋㅋ</p>
        <p className="text-stage-muted">
          소파 밑에 육포 숨겨 둔 거 찾아서 뭐라 하려는데 저러고 웃고 있음. 혼낼 수가 없다
        </p>
        <p className="text-stage-muted tabular-nums">👁️ 3,412&emsp;👍 128&emsp;💬 46</p>
        <img
          alt="입을 가리고 웃는 강아지"
          className="aspect-square w-full max-w-64 rounded-md object-cover"
          height="374"
          src="/preview.webp"
          width="374"
        />
        <p className="flex items-center gap-1.5 text-xs text-stage-muted">
          <img alt="" className="size-4 rounded-full" height="16" src="/icon.svg" width="16" />
          FixDcinside
          <span className="ml-1">오늘 오후 9:40</span>
        </p>
      </div>
    </div>
  );
}

/** A Discord channel to look at: the same post shared before and after adding "fix". */
export function Channel() {
  // Prerendered as finished, so the page reads correctly without scripting.
  const [shown, setShown] = useState(ALL_SHOWN);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    setShown(0);
    const timers = SHOW_AT_MS.map((at, index) => window.setTimeout(() => setShown(index + 1), at));
    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, []);

  return (
    <figure
      aria-label="디스코드 채널을 본뜬 화면"
      className="min-w-0 overflow-hidden rounded-[20px] bg-stage text-stage-ink"
    >
      <p className="border-b border-stage-rule px-5 py-3 text-sm font-bold">
        <span aria-hidden="true" className="mr-1.5 text-stage-muted">
          #
        </span>
        잡담
      </p>

      <div className="flex flex-col gap-4 px-5 pt-5 pb-6">
        <Reveal shown={shown >= 1}>
          <Message initial="갤" name="갤주" time="오늘 오후 9:38">
            <p className={linkText}>https://gall.dcinside.com{PATH}</p>
            <p className="mt-1">이거 봄? 미리보기가 안 떠서 뭔지 모르겠네</p>
          </Message>
        </Reveal>
        <Reveal shown={shown >= 2}>
          <Message initial="ㅇ" name="ㅇㅇ" time="오늘 오후 9:39">
            <p>dcinside 앞에 fix만 붙여서 다시 보내 봐</p>
          </Message>
        </Reveal>
        <Reveal shown={shown >= 3}>
          <Message initial="갤" name="갤주" time="오늘 오후 9:40">
            <p className={linkText}>
              https://gall.
              <span className="rounded-sm bg-brand px-0.5 text-accent-ink">fix</span>
              dcinside.com{PATH}
            </p>
            <Reveal shown={shown >= 4}>
              <Embed />
            </Reveal>
          </Message>
        </Reveal>
      </div>
    </figure>
  );
}
