import { useEffect, useState } from "react";

type Props = {
  label: string;
  confirmLabel?: string;
  onConfirm: () => void;
  className?: string;
  armedClassName?: string;
  title?: string;
};

// Two-step button: first click arms it, second click within 3s confirms
export function ConfirmButton({
  label,
  confirmLabel = "sure?",
  onConfirm,
  className = "",
  armedClassName = className,
  title,
}: Props) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);

  return (
    <button
      type="button"
      title={title}
      className={armed ? armedClassName : className}
      onClick={() => {
        if (!armed) return setArmed(true);
        setArmed(false);
        onConfirm();
      }}
    >
      {armed ? confirmLabel : label}
    </button>
  );
}
