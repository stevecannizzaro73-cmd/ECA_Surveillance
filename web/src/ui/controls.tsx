import { useEffect, useRef, useState } from 'react';
import { IconClose } from './icons';

type BtnProps = {
  children: React.ReactNode;
  onClick?: () => void;
  tone?: 'primary' | 'danger' | 'warning' | 'neutral' | 'ghost' | 'success';
  size?: 'min' | 'main' | 'xxl';
  disabled?: boolean;
  wide?: boolean;
  title?: string;
};

export const Btn = ({ children, onClick, tone = 'neutral', size = 'main', disabled, wide, title }: BtnProps) => (
  <button type="button" className={`btn btn-${tone} btn-${size}${wide ? ' btn-wide' : ''}`} onClick={onClick} disabled={disabled} title={title}>
    {children}
  </button>
);

/**
 * Commande protégée : il faut MAINTENIR l'appui (≈1,2 s). Utilisable avec des gants,
 * sans geste de précision ni balayage, et sans fenêtre de confirmation supplémentaire.
 */
export const HoldButton = ({
  children,
  onConfirm,
  tone = 'primary',
  size = 'main',
  disabled,
  wide,
  holdMs = 1200,
  hint = 'Maintenir'
}: BtnProps & { onConfirm: () => void; holdMs?: number; hint?: string }) => {
  const [holding, setHolding] = useState(false);
  const timer = useRef<number | null>(null);
  const stop = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };
  const start = (e: React.PointerEvent | React.KeyboardEvent) => {
    if (disabled) return;
    if ('repeat' in e && e.repeat) return;
    setHolding(true);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setHolding(false);
      onConfirm();
    }, holdMs);
  };
  useEffect(() => stop, []);
  return (
    <button
      type="button"
      className={`btn btn-${tone} btn-${size} btn-hold${holding ? ' is-holding' : ''}${wide ? ' btn-wide' : ''}`}
      style={{ ['--hold' as string]: `${holdMs}ms` }}
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && start(e)}
      onKeyUp={stop}
    >
      <span className="hold-fill" aria-hidden />
      <span className="hold-label">{children}</span>
      <span className="hold-hint">{holding ? 'Continuer…' : hint}</span>
    </button>
  );
};

export const Sheet = ({ title, onClose, children, footer, alarmBanner }: { title: string; /** Absent : la fenêtre ne se ferme que par son bouton du bas. */ onClose?: () => void; children: React.ReactNode; footer?: React.ReactNode; alarmBanner?: React.ReactNode }) => (
  <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label={title}>
    <div className="sheet">
      {alarmBanner}
      <div className="sheet-head">
        <h2>{title}</h2>
        {onClose && (
          <button type="button" className="btn btn-ghost btn-min sheet-close" onClick={onClose} aria-label="Fermer">
            <IconClose size={28} />
          </button>
        )}
      </div>
      <div className="sheet-body">{children}</div>
      {footer && <div className="sheet-foot">{footer}</div>}
    </div>
  </div>
);

/** Clavier numérique XXL pour la saisie des pressions (gants). Pas de valeur préremplie. */
export const Keypad = ({ title, onCancel, onValidate, max = 450, warnBelow }: { title: string; onCancel: () => void; onValidate: (v: number) => void; max?: number; warnBelow?: number }) => {
  const [val, setVal] = useState('');
  const n = val === '' ? null : Number(val);
  const invalid = n !== null && n > max;
  const press = (d: string) => setVal((v) => (v.length >= 3 ? v : (v === '0' ? d : v + d)));
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  return (
    <div className="keypad-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="keypad">
        <div className="keypad-title">{title}</div>
        <div className={`keypad-display${invalid ? ' is-invalid' : ''}`}>
          <span className="tabnum">{val === '' ? '———' : val}</span>
          <small>bar</small>
        </div>
        {invalid && <div className="keypad-warn">Valeur supérieure à {max} bar</div>}
        {!invalid && warnBelow !== undefined && n !== null && val.length >= 2 && n < warnBelow && (
          <div className="low-pressure">Pression de départ {n} bar, inférieure à {warnBelow} bar : annoncer la pression</div>
        )}
        <div className="keypad-grid">
          {keys.map((k) => (
            <button key={k} type="button" className="key" onClick={() => press(k)}>{k}</button>
          ))}
          <button type="button" className="key key-fn" onClick={() => setVal((v) => v.slice(0, -1))}>Effacer</button>
          <button type="button" className="key" onClick={() => press('0')}>0</button>
          <button type="button" className="key key-ok" disabled={n === null || invalid} onClick={() => n !== null && onValidate(n)}>Valider</button>
        </div>
        <Btn tone="ghost" size="min" wide onClick={onCancel}>Annuler</Btn>
      </div>
    </div>
  );
};
