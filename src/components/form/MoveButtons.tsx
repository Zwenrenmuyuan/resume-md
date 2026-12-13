interface MoveButtonsProps {
  index: number;
  total: number;
  onMove: (direction: -1 | 1) => void;
}

export function MoveButtons({ index, total, onMove }: MoveButtonsProps) {
  return (
    <>
      <button
        className="btn-icon"
        disabled={index === 0}
        onClick={() => onMove(-1)}
        title="上移"
        aria-label="上移"
      >
        ▲
      </button>
      <button
        className="btn-icon"
        disabled={index === total - 1}
        onClick={() => onMove(1)}
        title="下移"
        aria-label="下移"
      >
        ▼
      </button>
    </>
  );
}
