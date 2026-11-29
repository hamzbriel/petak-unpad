import {
  useEffect,
  useId,
  useRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import searchIcon from '../assets/icons/search.svg';

type ButtonVariant = 'primary' | 'outline' | 'quiet';
type ButtonProps = ComponentPropsWithoutRef<'button'> & {
  variant?: ButtonVariant;
};

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  const classes = `button button--${variant}${className ? ` ${className}` : ''}`;

  return (
    <button className={classes} type={type} {...props}>
      {children}
    </button>
  );
}

export function ActionLink({
  href,
  variant = 'primary',
  className = '',
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link className={`button button--${variant}${className ? ` ${className}` : ''}`} to={href}>
      {children}
    </Link>
  );
}

type FieldProps = {
  label: string;
  error?: string;
  helperText?: string;
};

function FieldDescription({
  id,
  error,
  helperText,
}: {
  id: string;
  error?: string;
  helperText?: string;
}) {
  const description = error ?? helperText;

  if (!description) {
    return null;
  }

  return (
    <span className={error ? 'field-error' : 'field-helper'} id={id}>
      {description}
    </span>
  );
}

export function Input({
  label,
  error,
  helperText,
  className = '',
  ...props
}: FieldProps & ComponentPropsWithoutRef<'input'>) {
  const id = useId();
  const descriptionId = `${id}-description`;

  return (
    <label className="form-field" htmlFor={id}>
      <span className="form-field__label">{label}</span>
      <input
        id={id}
        className={`form-control${error ? ' form-control--error' : ''}${className ? ` ${className}` : ''}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error || helperText ? descriptionId : undefined}
        {...props}
      />
      <FieldDescription id={descriptionId} error={error} helperText={helperText} />
    </label>
  );
}

export function Textarea({
  label,
  error,
  helperText,
  className = '',
  ...props
}: FieldProps & ComponentPropsWithoutRef<'textarea'>) {
  const id = useId();
  const descriptionId = `${id}-description`;

  return (
    <label className="form-field" htmlFor={id}>
      <span className="form-field__label">{label}</span>
      <textarea
        id={id}
        className={`form-control form-control--textarea${error ? ' form-control--error' : ''}${className ? ` ${className}` : ''}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error || helperText ? descriptionId : undefined}
        {...props}
      />
      <FieldDescription id={descriptionId} error={error} helperText={helperText} />
    </label>
  );
}

export function Select({
  label,
  error,
  helperText,
  className = '',
  children,
  ...props
}: FieldProps & ComponentPropsWithoutRef<'select'>) {
  const id = useId();
  const descriptionId = `${id}-description`;

  return (
    <label className="form-field" htmlFor={id}>
      <span className="form-field__label">{label}</span>
      <select
        id={id}
        className={`form-control${error ? ' form-control--error' : ''}${className ? ` ${className}` : ''}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error || helperText ? descriptionId : undefined}
        {...props}
      >
        {children}
      </select>
      <FieldDescription id={descriptionId} error={error} helperText={helperText} />
    </label>
  );
}

export function Badge({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <span className={`badge${className ? ` ${className}` : ''}`}>{children}</span>;
}

export function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={`card${className ? ` ${className}` : ''}`}>{children}</section>;
}

export function SearchBar({
  label,
  className = '',
  ...props
}: ComponentPropsWithoutRef<'input'> & { label: string }) {
  const id = useId();

  return (
    <label className={`search-bar${className ? ` ${className}` : ''}`} htmlFor={id}>
      <img src={searchIcon} alt="" aria-hidden="true" />
      <span className="visually-hidden">{label}</span>
      <input id={id} type="search" {...props} />
    </label>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div className="feedback feedback--loading" role="status" aria-live="polite">
      <span className="loading-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="feedback feedback--empty">
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="feedback feedback--error" role="alert">
      <p>{message}</p>
      <Button variant="quiet" onClick={onRetry}>
        Coba lagi
      </Button>
    </div>
  );
}

export function StatusIndicator({
  tone,
  label,
}: {
  tone: 'success' | 'warning' | 'error' | 'neutral';
  label: string;
}) {
  return (
    <span className={`status-indicator status-indicator--${tone}`} role="status">
      <span className="status-indicator__dot" aria-hidden="true" />
      {label}
    </span>
  );
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  className = '',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={`dialog${className ? ` ${className}` : ''}`}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="dialog__content">
        <h2 id={titleId}>{title}</h2>
        {children}
        <Button variant="outline" onClick={onClose}>
          Tutup
        </Button>
      </div>
    </dialog>
  );
}
