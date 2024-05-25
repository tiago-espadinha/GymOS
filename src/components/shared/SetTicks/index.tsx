import { fill } from '../../../i18n/dictionary';
import { getDictionary } from '../../../i18n/lang';
import { useState } from 'react';
import './SetTicks.css';

interface SetTicksProps {
  total: number;
  done: number;
  /** The count the person last saw, when this mounts after the sets were logged elsewhere. */
  seen?: number;
}

/** The ticks that became done since the count last shown, or null for none. */
function newlyDone(from: number, to: number) {
  return to > from ? { from, to } : null;
}

// A tick that turns done fills from the left (--motion-tick); ticks done at first sight just show.
export function SetTicks({ total, done, seen = done }: SetTicksProps) {
  const [shown, setShown] = useState(done);
  const [fresh, setFresh] = useState(() => newlyDone(seen, done));
  if (done !== shown) {
    setShown(done);
    setFresh(newlyDone(shown, done));
  }

  return (
    <span
      role="img"
      aria-label={fill(getDictionary().setTicks.label, { done, total })}
      className="set-ticks"
    >
      {Array.from({ length: total }, (_, i) => {
        const filling = fresh && i >= fresh.from && i < fresh.to;
        return (
          <span
            key={i}
            className={`set-ticks__tick${i < done ? ' set-ticks__tick--done' : ''}${filling ? ' set-ticks__tick--fill' : ''}`}
          />
        );
      })}
    </span>
  );
}

export default SetTicks;
