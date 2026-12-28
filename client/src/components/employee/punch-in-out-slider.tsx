"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Timer } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";

type Props = {
  active: boolean;
  elapsedMs: number;
  sampledAt: number;
  busy: boolean;
  disabled: boolean;
  completed?: boolean;
  onPunch: () => void;
};

function formatTime(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(part => String(part).padStart(2, "0")).join(":");
}

export default function PunchInOutSlider({ active, elapsedMs, sampledAt, busy, disabled, completed, onPunch }: Props) {
  const reduced = useReducedMotion();
  const [now, setNow] = useState(0);
  const [drag, setDrag] = useState<number>();
  const start = useRef<number | null>(null);
  const ignoreClick = useRef(false);
  const lastAction = useRef(-Infinity);
  const label = active ? "PUNCH OUT" : completed ? "DONE TODAY" : "PUNCH IN";
  const [travel, setTravel] = useState(136);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const element = button.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setTravel(element.clientWidth - element.clientHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const direction = active ? -1 : 1;
  const blocked = busy || disabled;

  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(performance.now());
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [active, elapsedMs, sampledAt]);

  function commit() {
    if (blocked || performance.now() - lastAction.current < 350) return;
    lastAction.current = performance.now();
    onPunch();
  }

  function release(event: PointerEvent<HTMLButtonElement>) {
    if (start.current === null || !event.isPrimary) return;
    const delta = event.clientX - start.current;
    start.current = null;
    setDrag(undefined);
    ignoreClick.current = Math.abs(delta) > 5 || Math.abs(drag ?? 0) > 5;
    if (delta * direction >= travel * 0.6) commit();
  }

  return <div className="flex shrink-0 items-center gap-3 max-[390px]:gap-2">
    <div className="text-left leading-tight">
      <div className="text-[13px] text-white/80">Total Time</div>
      <time className="block text-base font-bold tabular-nums text-white">{formatTime(elapsedMs + (active ? Math.max(0, now - sampledAt) : 0))}</time>
    </div>
    <motion.button ref={button} type="button" title={completed?"Punch in again tomorrow at midnight IST":label} aria-label={label} aria-busy={busy} disabled={blocked}
      className="relative h-10 w-[176px] max-[350px]:w-[154px] touch-none select-none overflow-hidden rounded-full text-base font-medium tracking-wide max-[350px]:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-400 disabled:cursor-not-allowed disabled:opacity-80"
      animate={{ backgroundColor: active ? "#237a56" : "#ffffff", color: active ? "#ffffff" : "#141918" }}
      transition={{duration: reduced ? 0 : 0.35}}
      whileHover={blocked ? undefined : {scale: 1.015}} whileTap={{scale: 0.98}}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = event.clientX;
        ignoreClick.current = false;
      }}
      onPointerMove={event => {
        if (start.current === null || !event.isPrimary) return;
        setDrag(Math.max(0, Math.min(travel, (event.clientX - start.current) * direction)));
      }}
      onPointerUp={release}
      onLostPointerCapture={() => { if (start.current !== null) ignoreClick.current = true; start.current = null; setDrag(undefined); }}
      onClick={event => { if (event.detail === 0 || !ignoreClick.current) commit(); }}>
      <motion.span className="absolute inset-0 grid place-items-center pl-4"
        animate={{opacity: active ? 0 : 1, y: active ? -8 : 0}} transition={{duration: reduced ? 0 : 0.25}}>
        {busy ? "SAVING..." : label}
      </motion.span>
      <motion.span className="absolute inset-0 grid place-items-center"
        animate={{opacity: active ? 1 : 0, y: active ? 0 : 8}} transition={{duration: reduced ? 0 : 0.25}}>
        {busy ? "SAVING..." : "PUNCH OUT"}
      </motion.span>
      <motion.span className="absolute left-1 top-1 grid size-8 place-items-center rounded-full"
        animate={{x: (active ? travel : 0) + direction * (drag ?? 0), backgroundColor: active ? "#ffffff" : "#009e53", color: active ? "#008449" : "#ffffff"}}
        transition={{x: reduced || drag !== undefined ? {duration:0} : {type:"spring", duration:0.35, bounce:0.14},
          default:{duration:reduced ? 0 : 0.35}}}>
        <Timer size={20} aria-hidden/>
      </motion.span>
    </motion.button>
  </div>;
}
