import { useKeyDown } from './common';
import { Icon } from '@/components/Icon';

/**
 * On-screen number pad (and the keyboard's digits, Backspace and Enter). The game decides
 * when an answer is complete; `onDigit` / `onBack` / `onEnter` just edit the entry.
 */
export function NumPad({
  onDigit,
  onBack,
  onEnter,
  disabled,
  minus,
  onMinus,
}: {
  onDigit: (d: number, ts: number) => void;
  onBack: () => void;
  onEnter?: () => void;
  disabled?: boolean;
  /** Show a "−" key (answers that may be negative). */
  minus?: boolean;
  onMinus?: () => void;
}) {
  useKeyDown((e) => {
    if (disabled) return;
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      onDigit(Number(e.key), e.timeStamp);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      onBack();
    } else if (e.key === 'Enter' && onEnter) {
      e.preventDefault();
      onEnter();
    } else if (e.key === '-' && minus && onMinus) {
      e.preventDefault();
      onMinus();
    }
  });
  const key = (d: number) => (
    <button
      key={d}
      type="button"
      className="np-key num"
      disabled={disabled}
      onPointerDown={(e) => {
        e.preventDefault();
        onDigit(d, e.timeStamp);
      }}
    >
      {d}
    </button>
  );
  return (
    <div className="numpad" role="group">
      {[7, 8, 9, 4, 5, 6, 1, 2, 3].map(key)}
      {minus ? (
        <button
          type="button"
          className="np-key"
          disabled={disabled}
          onPointerDown={(e) => {
            e.preventDefault();
            onMinus?.();
          }}
        >
          −
        </button>
      ) : onEnter ? (
        <button
          type="button"
          className="np-key np-ok"
          disabled={disabled}
          onPointerDown={(e) => {
            e.preventDefault();
            onEnter();
          }}
          aria-label="OK"
        >
          <Icon name="check" size={20} />
        </button>
      ) : (
        <span />
      )}
      {key(0)}
      <button
        type="button"
        className="np-key np-back"
        disabled={disabled}
        onPointerDown={(e) => {
          e.preventDefault();
          onBack();
        }}
        aria-label="⌫"
      >
        <Icon name="arrowLeft" size={20} />
      </button>
    </div>
  );
}
