import { useEffect, useId, useRef, useState } from "react";
import Button from "./Button";
import "./ImageUpload.css";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"]; // same rules as the API: jpg, png, webp

/**
 * File picker with preview. It only hands the chosen File to the parent; the parent uploads it.
 *   <ImageUpload label="Course image" value={course.image_url} onChange={setFile} error={errors.image?.[0]} />
 * Props: value = URL of the current image, maxSizeMB = 2, accept = IMAGE_TYPES.
 * For the chef certificate use accept={['application/pdf', 'image/jpeg', 'image/png']} maxSizeMB={5}.
 */
export default function ImageUpload({
  label,
  value = null,
  onChange,
  error,
  maxSizeMB = 2,
  accept = IMAGE_TYPES,
}) {
  const inputId = useId();
  const inputRef = useRef(null);
  const objectUrlRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [localError, setLocalError] = useState(null);
  const [fileName, setFileName] = useState(null);

  // Free the temporary preview URL when the component goes away.
  useEffect(
    () => () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    },
    [],
  );

  const reset = () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = null;
    setPreview(null);
    setFileName(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!accept.includes(file.type)) {
      setLocalError("This file type is not allowed.");
      reset();
      onChange?.(null);
      return;
    }
    if (file.size > maxSizeMB * 1024 * 1024) {
      setLocalError(`The file must be smaller than ${maxSizeMB} MB.`);
      reset();
      onChange?.(null);
      return;
    }

    setLocalError(null);
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const isImage = file.type.startsWith("image/");
    objectUrlRef.current = isImage ? URL.createObjectURL(file) : null;
    setPreview(objectUrlRef.current);
    setFileName(file.name);
    onChange?.(file);
  };

  const handleRemove = () => {
    reset();
    setLocalError(null);
    onChange?.(null);
  };

  const shownImage = preview ?? value;
  const shownError = localError ?? error;

  return (
    <div className={`upload${shownError ? " upload--error" : ""}`}>
      {label && <span className="upload__label">{label}</span>}
      <input
        ref={inputRef}
        id={inputId}
        className="upload__input"
        type="file"
        accept={accept.join(",")}
        onChange={handleChange}
      />
      <label htmlFor={inputId} className="upload__box">
        {shownImage ? (
          <img className="upload__preview" src={shownImage} alt="Preview" />
        ) : (
          <span>{fileName ?? "Click to choose a file"}</span>
        )}
        {fileName && !preview && <span>{fileName}</span>}
      </label>
      {(preview || fileName) && (
        <div className="upload__actions">
          <Button size="sm" variant="secondary" onClick={handleRemove}>
            Remove
          </Button>
        </div>
      )}
      {shownError ? (
        <span className="upload__error" role="alert">
          {shownError}
        </span>
      ) : (
        <span className="upload__hint">Max {maxSizeMB} MB</span>
      )}
    </div>
  );
}
