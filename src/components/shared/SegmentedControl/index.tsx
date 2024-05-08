import './SegmentedControl.css';

interface SegmentedControlProps<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** white by default; accent marks the unit of measure. */
  tone?: 'white' | 'accent';
}

/**
 * Marks the tapped segment to slide its block in from the segment that was selected: where that
 * segment sat and how wide it was, as a transform, so only the transform animates.
 */
function slideFromSelected(button: HTMLElement | undefined) {
  const group = button?.parentElement;
  const from = group?.querySelector<HTMLElement>('[aria-pressed="true"]');
  if (!button || !group || !from || from === button) return;
  group.querySelectorAll<HTMLElement>('[data-slide]').forEach((segment) => delete segment.dataset.slide);
  button.style.setProperty('--slide-x', `${from.offsetLeft - button.offsetLeft}px`);
  button.style.setProperty('--slide-scale', String(from.offsetWidth / button.offsetWidth));
  button.dataset.slide = '';
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  tone = 'white',
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`segmented${tone === 'accent' ? ' segmented--accent' : ''}`}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          className="segmented__segment"
          onClick={(event) => {
            slideFromSelected(event?.currentTarget);
            onChange(option.value);
          }}
          onAnimationEnd={(event) => delete event.currentTarget.dataset.slide}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export default SegmentedControl;
