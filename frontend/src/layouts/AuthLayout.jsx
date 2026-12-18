import "./AuthLayout.css";

/**
 * Split layout for login / register pages: photo panel + form panel.
 *   <AuthLayout image={img} eyebrow="Welcome back" quote="..." points={["..."]}
 *               title="Log in" subtitle="..." variant="admin" footer={<>...</>}>form</AuthLayout>
 */
export default function AuthLayout({
  image,
  imageAlt = "",
  title,
  subtitle,
  eyebrow,
  quote,
  points = [],
  variant = "default",
  wide = false,
  children,
  footer,
}) {
  return (
    <div className={`auth auth--${variant}${wide ? " auth--wide" : ""}`}>
      <div className="auth__card">
        <aside className="auth__media">
          <img className="auth__image" src={image} alt={imageAlt} />
          <div className="auth__overlay" />
          <div className="auth__caption">
            {eyebrow && <span className="auth__eyebrow">{eyebrow}</span>}
            {quote && <p className="auth__quote">{quote}</p>}
            {points.length > 0 && (
              <ul className="auth__points">
                {points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        <section className="auth__panel">
          <header className="auth__header">
            <h1 className="auth__title">{title}</h1>
            {subtitle && <p className="auth__subtitle">{subtitle}</p>}
          </header>
          <div className="auth__body">{children}</div>
          {footer && <p className="auth__footer">{footer}</p>}
        </section>
      </div>
    </div>
  );
}
