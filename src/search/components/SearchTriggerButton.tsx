/**
 * Compact trigger button for layouts that want a visible search affordance.
 */

type Props = {
  onOpen: () => void;
  className?: string;
};

export default function SearchTriggerButton({ onOpen, className }: Props) {
  return (
    <button type="button" className={className} onClick={onOpen}>
      Search <span className="sx-search-kbd">Ctrl</span> <span className="sx-search-kbd">K</span>
    </button>
  );
}
