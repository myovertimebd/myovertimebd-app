"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BN_MONTHS, getBanglaDate, getHoliday, toBnDigits } from "../lib/pay.mjs";

const DAY_NAMES = ["শনি", "রবি", "সোম", "মঙ্গল", "বুধ", "বৃহস্পতি", "শুক্র"];

export default function BanglaCalendarView({ onClose }) {
  const [viewDate, setViewDate] = useState(() => new Date());
  const [portalReady, setPortalReady] = useState(false);
  const closeButtonRef = useRef(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setPortalReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!portalReady) return undefined;
    const previouslyFocused = document.activeElement;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = oldOverflow;
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [portalReady, onClose]);

  const calendar = useMemo(() => {
    const bangla = getBanglaDate(viewDate);
    const start = new Date(bangla.start);
    const today = new Date();
    const firstCell = (start.getDay() + 1) % 7; // Bangla week starts Saturday.
    const days = [];

    for (let i = 0; i < firstCell; i += 1) days.push(null);
    for (let day = 1; day <= bangla.days; day += 1) {
      const date = new Date(start);
      date.setDate(start.getDate() + day - 1);
      days.push({
        day,
        date,
        isToday: date.toDateString() === today.toDateString(),
        isHoliday: Boolean(getHoliday(date)),
        isFriday: date.getDay() === 5,
        engDate: date.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      });
    }
    while (days.length % 7 !== 0) days.push(null);
    const weeks = [];
    for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

    return {
      monthName: BN_MONTHS[bangla.monthIndex],
      year: toBnDigits(bangla.year),
      weeks,
      daysInMonth: bangla.days,
      start,
    };
  }, [viewDate]);

  const changeMonth = (direction) => {
    const next = new Date(calendar.start);
    next.setDate(next.getDate() + (direction === "next" ? calendar.daysInMonth : -1));
    setViewDate(next);
  };

  if (!portalReady) return null;

  return createPortal(
    <div
      className="calendar-modal-overlay"
      onClick={onClose}
      role="presentation"
    >
      <section
        className="calendar-card animate-slide-up"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bangla-calendar-title"
        aria-describedby="bangla-calendar-legend"
      >
        <header className="calendar-header">
          <button
            className="calendar-nav-btn"
            type="button"
            onClick={() => changeMonth("prev")}
            aria-label="আগের বাংলা মাস"
            title="আগের মাস"
          ><i className="ri-arrow-left-s-line" aria-hidden="true" /></button>
          <h2 id="bangla-calendar-title">{calendar.monthName} {calendar.year}</h2>
          <div className="calendar-header-actions">
            <button
              className="calendar-nav-btn"
              type="button"
              onClick={() => changeMonth("next")}
              aria-label="পরের বাংলা মাস"
              title="পরের মাস"
            ><i className="ri-arrow-right-s-line" aria-hidden="true" /></button>
            <button
              ref={closeButtonRef}
              className="calendar-close-btn"
              type="button"
              onClick={onClose}
              aria-label="ক্যালেন্ডার বন্ধ করুন"
              title="বন্ধ করুন"
            ><i className="ri-close-line" aria-hidden="true" /></button>
          </div>
        </header>

        <div className="calendar-grid" role="grid" aria-label={`${calendar.monthName} ${calendar.year} বাংলা ক্যালেন্ডার`}>
          <div className="calendar-weekday-row" role="row">
            {DAY_NAMES.map((name, index) => (
              <div key={name} className={`calendar-weekday ${index === 6 ? "is-friday" : ""}`} role="columnheader">
                {name}
              </div>
            ))}
          </div>
          {calendar.weeks.map((week, weekIndex) => (
            <div className="calendar-week" role="row" key={`week-${weekIndex}`}>
              {week.map((cell, dayIndex) => (
                <div
                  key={`${weekIndex}-${dayIndex}`}
                  className={`calendar-day ${cell?.isToday ? "is-today" : ""} ${cell?.isHoliday || cell?.isFriday ? "is-holiday" : ""} ${cell ? "" : "is-empty"}`}
                  role="gridcell"
                  aria-current={cell?.isToday ? "date" : undefined}
                  aria-label={cell ? `${toBnDigits(cell.day)} ${calendar.monthName} ${calendar.year}${cell.isToday ? ", আজ" : ""}${cell.isHoliday ? ", সরকারি ছুটি" : cell.isFriday ? ", শুক্রবার" : ""}` : undefined}
                >
                  {cell && <>
                    <span className="calendar-day-bn">{toBnDigits(cell.day)}</span>
                    <time className="calendar-day-en" dateTime={cell.date.toISOString().slice(0, 10)}>{cell.engDate}</time>
                  </>}
                </div>
              ))}
            </div>
          ))}
        </div>
        <p className="calendar-legend" id="bangla-calendar-legend">
          <span className="legend-dot" aria-hidden="true" /> লাল চিহ্নিত দিন: শুক্রবার বা সরকারি ছুটি
        </p>
      </section>

      <style jsx>{`
        .calendar-modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 10000;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow-y: auto;
          overscroll-behavior: contain;
          box-sizing: border-box;
          padding: max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom));
          background: rgba(0, 0, 0, 0.78);
          -webkit-backdrop-filter: blur(8px);
          backdrop-filter: blur(8px);
        }
        .calendar-card {
          box-sizing: border-box;
          width: min(100%, 420px);
          max-height: calc(100dvh - 24px);
          overflow-y: auto;
          padding: clamp(14px, 4vw, 22px);
          border: 1px solid rgba(0, 243, 255, 0.3);
          border-radius: 22px;
          background: linear-gradient(160deg, #101c22, #080a10 72%);
          color: #f5f8fa;
          box-shadow: 0 24px 70px rgba(0, 0, 0, 0.65), 0 0 24px rgba(0, 243, 255, 0.08);
          overscroll-behavior: contain;
        }
        .calendar-header {
          display: grid;
          grid-template-columns: 36px minmax(0, 1fr) auto;
          align-items: center;
          gap: 8px;
          margin-bottom: 16px;
        }
        .calendar-header h2 {
          min-width: 0;
          margin: 0;
          overflow: hidden;
          color: #fff;
          font-size: clamp(1.12rem, 5vw, 1.45rem);
          line-height: 1.25;
          font-weight: 800;
          text-align: center;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .calendar-header-actions { display: flex; align-items: center; gap: 6px; }
        .calendar-nav-btn, .calendar-close-btn {
          display: inline-flex;
          flex: 0 0 36px;
          align-items: center;
          justify-content: center;
          width: 36px;
          height: 36px;
          padding: 0;
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.08);
          color: #f8fbff;
          font-size: 1.25rem;
          cursor: pointer;
          touch-action: manipulation;
        }
        .calendar-close-btn { border-color: rgba(255, 100, 100, 0.28); color: #ff8585; }
        .calendar-nav-btn:hover, .calendar-close-btn:hover { background: rgba(0, 243, 255, 0.14); }
        .calendar-nav-btn:focus-visible, .calendar-close-btn:focus-visible { outline: 3px solid #00f3ff; outline-offset: 2px; }
        .calendar-grid { display: grid; gap: 4px; }
        .calendar-weekday-row, .calendar-week { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
        .calendar-weekday {
          display: grid;
          min-width: 0;
          min-height: 28px;
          place-items: center;
          color: #aab7c4;
          font-size: clamp(0.62rem, 2.5vw, 0.75rem);
          font-weight: 700;
          text-align: center;
        }
        .calendar-weekday.is-friday { color: #ff8989; }
        .calendar-day {
          display: flex;
          min-width: 0;
          aspect-ratio: 1;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 2px;
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, 0.07);
          border-radius: clamp(7px, 2vw, 11px);
          background: rgba(255, 255, 255, 0.045);
          text-align: center;
        }
        .calendar-day.is-empty { border-color: transparent; background: transparent; }
        .calendar-day.is-holiday:not(.is-today) .calendar-day-bn { color: #ff8a8a; }
        .calendar-day.is-today {
          border: 2px solid #00f3ff;
          background: linear-gradient(145deg, rgba(0, 243, 255, 0.25), rgba(0, 243, 255, 0.08));
          box-shadow: 0 0 14px rgba(0, 243, 255, 0.22);
        }
        .calendar-day-bn { color: #f4f7fa; font-size: clamp(0.82rem, 3.2vw, 1rem); line-height: 1.1; font-weight: 700; }
        .calendar-day-en { color: #9ba8b4; font-size: clamp(0.48rem, 2vw, 0.58rem); line-height: 1; white-space: nowrap; }
        .calendar-day.is-today .calendar-day-bn { color: #fff; }
        .calendar-day.is-today .calendar-day-en { color: #c5faff; }
        .calendar-legend { display: flex; align-items: center; justify-content: center; gap: 7px; margin: 12px 0 0; color: #aab7c4; font-size: 0.72rem; text-align: center; }
        .legend-dot { width: 8px; height: 8px; flex: 0 0 8px; border-radius: 50%; background: #ff8585; }
        @media (max-width: 380px) {
          .calendar-header { grid-template-columns: 32px minmax(0, 1fr) auto; gap: 5px; margin-bottom: 12px; }
          .calendar-nav-btn, .calendar-close-btn { flex-basis: 32px; width: 32px; height: 32px; }
          .calendar-grid, .calendar-weekday-row, .calendar-week { gap: 3px; }
          .calendar-day-en { font-size: 0.46rem; }
        }
        @media (max-height: 500px) and (orientation: landscape) {
          .calendar-modal-overlay { align-items: flex-start; }
          .calendar-card { max-height: calc(100dvh - 24px); }
        }
        @media (prefers-reduced-motion: reduce) {
          .calendar-card { animation: none !important; }
        }
      `}</style>
    </div>,
    document.body
  );
}
