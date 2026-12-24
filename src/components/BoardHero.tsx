import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "../i18n";
import { setMainBoard, useMainBoard, useWs } from "../hooks";
import { go } from "../router";
import { brand } from "../brand";
import type { Board } from "../types";
import Icon from "./Icon";
import { attachSeascape } from "../scene/seascape";
import { maybePlayBoardOpening } from "../scene/openingPolicy";

/**
 * The board's banner: the moving sea and ship, the unit's name, the board name (tap to switch
 * boards), the main-board star and the shortcuts (archive, overview, settings, share).
 */
export default function BoardHero({
  board,
  copied,
  onShare,
  onSettings,
}: {
  board: Board;
  copied: boolean;
  onShare: () => void;
  onArchive?: () => void;
  onSettings: () => void;
}) {
  const { t, lang } = useI18n();
  const { boards } = useWs();
  const main = useMainBoard(boards);
  // the board menu opens under the board name; it is drawn on top of the page (outside the
  // banner, which clips its content) so the lists never cover it
  const [open, setOpen] = useState<{ top: number; start: number } | null>(null);
  const toggle = (el: HTMLElement) => {
    if (open) return setOpen(null);
    const r = el.getBoundingClientRect();
    const rtl = getComputedStyle(el).direction === "rtl";
    setOpen({
      top: r.bottom + 6,
      start: Math.max(8, rtl ? window.innerWidth - r.right : r.left),
    });
  };
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(null);
    window.addEventListener("resize", close);
    window.addEventListener("hashchange", close);
    return () => {
      window.removeEventListener("resize", close);
      window.removeEventListener("hashchange", close);
    };
  }, [open]);
  const isMain = main?.id === board.id;
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    attachSeascape(ref.current, true);
    // the opening (storm, then the ship sails into this banner): first entry of the day
    const h = window.setTimeout(maybePlayBoardOpening, 60);
    return () => {
      clearTimeout(h);
      attachSeascape(null);
    };
  }, []);
  return (
    <section className="hero" ref={ref}>
      <span className="eyebrow">{brand.squadron[lang]}</span>
      <div className="row">
        <h1>
          <button
            type="button"
            onClick={(e) => toggle(e.currentTarget)}
            aria-expanded={!!open}
          >
            <span className="board-name" dir="auto">
              {board.title}
            </span>
            <Icon name="down" size={22} />
          </button>
        </h1>
        <button
          type="button"
          className={"square star" + (isMain ? " active" : "")}
          onClick={() => setMainBoard(board.id)}
          aria-label={isMain ? t.isMainBoard : t.setMain}
          title={isMain ? t.isMainBoard : t.setMain}
        >
          <Icon name="star" />
        </button>
      </div>
      <div className="row board-shortcuts">
        <button
          type="button"
          className="square"
          onClick={() => go(`/archive/${board.id}`)}
          aria-label={t.viewArchive}
          title={t.viewArchive}
        >
          <Icon name="archive" />
        </button>
        <button
          type="button"
          className="square"
          onClick={() => go("/overview")}
          aria-label={t.overview}
          title={t.overview}
        >
          <Icon name="stats" />
        </button>
        <button
          type="button"
          className="square mobile"
          onClick={onSettings}
          aria-label={t.boardSettings}
          title={t.boardSettings}
        >
          <Icon name="boardPeople" />
        </button>
        <button
          type="button"
          className="share"
          onClick={onShare}
          aria-label={t.share}
          title={t.share}
        >
          <Icon name="share" size={17} />
          <span className="desktop">{copied ? t.linkCopied : t.share}</span>
        </button>
      </div>
      {open &&
        createPortal(
          <>
            <div className="backdrop-clear" style={{ zIndex: 849 }} onClick={() => setOpen(null)} />
            <div
              className="popover switcher-menu floating"
              style={{ top: open.top, insetInlineStart: open.start }}
            >
              {(boards ?? []).map((b) => (
                <button
                  type="button"
                  key={b.id}
                  className={"entry" + (b.id === board.id ? " select" : "")}
                  onClick={() => {
                    setOpen(null);
                    go(`/b/${b.id}`);
                  }}
                >
                  <span className="board-dot" style={{ background: b.color }} />
                  <span className="grow" dir="auto">
                    {b.title}
                  </span>
                  {main?.id === b.id && (
                    <Icon name="star" size={16} className="star-on" />
                  )}
                </button>
              ))}
              <button
                type="button"
                className="entry"
                onClick={() => {
                  setOpen(null);
                  go("/boards");
                }}
              >
                <Icon name="lists" size={18} />{" "}
                <span className="grow">{t.allBoards}</span>
              </button>
            </div>
          </>,
          document.body,
        )}
    </section>
  );
}
