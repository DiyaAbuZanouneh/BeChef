import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import "./FormInput.css";

/**
 * Label + control + error in one. `error` is a string (use errors.field[0] from the API).
 *   <FormInput label="Email" name="email" type="email" value={v} onChange={fn} error={err} />
 *   <FormInput as="textarea" label="Bio" ... />
 *   <FormInput as="select" label="Category" ...><option value="1">Desserts</option></FormInput>
 */
export default function FormInput({
  label,
  error,
  hint,
  as = "input",
  className = "",
  children,
  id,
  icon,
  revealable = false,
  type,
  ...rest
}) {
  const [revealed, setRevealed] = useState(false);
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy = error
    ? `${inputId}-error`
    : hint
      ? `${inputId}-hint`
      : undefined;
  const Control = as;
  const canReveal = revealable && type === "password";
  const decorated = Boolean(icon) || canReveal;
  const controlClass = [
    "field__control",
    as === "textarea" && "field__control--textarea",
    icon && "field__control--icon",
    canReveal && "field__control--reveal",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={`field${error ? " field--error" : ""}`}>
      {label && (
        <label className="field__label" htmlFor={inputId}>
          {label}
        </label>
      )}
      {(() => {
        const control = (
          <Control
            id={inputId}
            className={controlClass}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy}
            type={canReveal && revealed ? "text" : type}
            {...rest}
          >
            {children}
          </Control>
        );
        if (!decorated) return control;
        return (
          <div className="field__wrap">
            {icon && <span className="field__icon" aria-hidden="true">{icon}</span>}
            {control}
            {canReveal && (
              <button
                type="button"
                className="field__eye"
                onClick={() => setRevealed((v) => !v)}
                aria-label={revealed ? "Hide password" : "Show password"}
              >
                {revealed ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            )}
          </div>
        );
      })()}
      {error ? (
        <span id={`${inputId}-error`} className="field__error">
          {error}
        </span>
      ) : (
        hint && (
          <span id={`${inputId}-hint`} className="field__hint">
            {hint}
          </span>
        )
      )}
    </div>
  );
}
