import { useId } from "react";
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
  ...rest
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy = error
    ? `${inputId}-error`
    : hint
      ? `${inputId}-hint`
      : undefined;
  const Control = as;
  const controlClass = [
    "field__control",
    as === "textarea" && "field__control--textarea",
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
      <Control
        id={inputId}
        className={controlClass}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        {...rest}
      >
        {children}
      </Control>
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
