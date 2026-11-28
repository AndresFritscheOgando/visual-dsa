import { GaugeIcon, XIcon } from "@phosphor-icons/react";
import { useEffect } from "react";
import { t as s } from "../../i18n/en";
import { usePlayer, usePlayerStore } from "../store";

/** Says when the performance monitor lowered quality, with a one-click undo. */
export function QualityNotice() {
  const store = usePlayerStore();
  const notice = usePlayer((st) => st.qualityNotice);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => store.getState().set({ qualityNotice: null }), 9000);
    return () => clearTimeout(id);
  }, [notice, store]);

  if (!notice) return null;
  return (
    <div className="quality-notice" role="status">
      <GaugeIcon size={16} weight="bold" aria-hidden="true" />
      <span>{s.player.qualityLowered(s.settings.qualities[notice.to].toLowerCase())}</span>
      <button
        type="button"
        onClick={() =>
          store.getState().set({ quality: notice.from, qualityLocked: true, qualityNotice: null })
        }
      >
        {s.player.qualityUndo}
      </button>
      <button
        type="button"
        className="ghost icon-btn"
        aria-label={s.player.dismiss}
        onClick={() => store.getState().set({ qualityNotice: null })}
      >
        <XIcon size={14} weight="bold" />
      </button>
    </div>
  );
}
