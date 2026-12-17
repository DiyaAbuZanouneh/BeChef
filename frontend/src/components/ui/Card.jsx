import "./Card.css";

/** <Card image={url} title="Pasta" footer={<Button>Open</Button>}>content</Card> */
export default function Card({
  image,
  imageAlt = "",
  title,
  footer,
  className = "",
  children,
}) {
  return (
    <article className={`card ${className}`.trim()}>
      {image && (
        <img
          className="card__image"
          src={image}
          alt={imageAlt}
          loading="lazy"
        />
      )}
      <div className="card__body">
        {title && <h3 className="card__title">{title}</h3>}
        {children}
      </div>
      {footer && <div className="card__footer">{footer}</div>}
    </article>
  );
}
