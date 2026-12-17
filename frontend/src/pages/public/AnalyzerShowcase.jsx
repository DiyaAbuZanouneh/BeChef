import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAppSelector } from "../../app/hooks";
import chicken from "../../assets/home/analyzer/grilled-chicken-bowl.jpg";
import pasta from "../../assets/home/analyzer/italian-tomato-pasta.jpg";
import pancakes from "../../assets/home/analyzer/berry-pancakes.jpg";
import { selectUserRole } from "../../features/auth/authSelectors";
import { ROLES } from "../../features/auth/roles";
import "./AnalyzerShowcase.css";

const dishes = [
  { name: "Grilled Chicken Bowl", image: chicken, ingredients: ["Chicken", "Rice", "Vegetables"], minutes: 30 },
  { name: "Italian Tomato Pasta", image: pasta, ingredients: ["Spaghetti", "Tomatoes", "Herbs"], minutes: 25 },
  { name: "Berry Pancakes", image: pancakes, ingredients: ["Pancakes", "Strawberries", "Blueberries", "Raspberries"], minutes: 20 },
];
const stages = [
  { label: "Upload", message: "Photo uploaded", duration: 1000 },
  { label: "Analyze", message: "Analyzing your dish...", duration: 2000 },
  { label: "Result", message: "Analysis complete", duration: 4000 },
];
const features = [
  ["⌖", "Identify the dish"],
  ["☷", "Discover ingredients"],
  ["◷", "Estimate preparation time"],
  ["▤", "Get cooking instructions"],
];
const motionQuery = "(prefers-reduced-motion: reduce)";

export default function AnalyzerShowcase() {
  const role = useAppSelector(selectUserRole);
  const section = useRef(null);
  const remaining = useRef(null);
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [tabVisible, setTabVisible] = useState(() => !document.hidden);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia(motionQuery).matches);
  const stageIndex = reducedMotion ? 2 : step % stages.length;
  const stage = stages[stageIndex];
  const dish = dishes[Math.floor(step / stages.length)];
  const running = visible && tabVisible && !paused && !reducedMotion;

  useEffect(() => {
    const preference = window.matchMedia(motionQuery);
    const updateMotion = () => setReducedMotion(preference.matches);
    const updateVisibility = () => setTabVisible(!document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.intersectionRatio >= 0.01),
      { threshold: 0.01 },
    );
    observer.observe(section.current);
    document.addEventListener("visibilitychange", updateVisibility);
    preference.addEventListener("change", updateMotion);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", updateVisibility);
      preference.removeEventListener("change", updateMotion);
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const delay = remaining.current ?? stage.duration;
    const started = performance.now();
    let finished = false;
    const timer = window.setTimeout(() => {
      finished = true;
      remaining.current = null;
      setStep((previous) => (previous + 1) % (dishes.length * stages.length));
    }, delay);

    return () => {
      window.clearTimeout(timer);
      if (!finished) remaining.current = Math.max(0, delay - (performance.now() - started));
    };
  }, [running, stage.duration, step]);

  return (
    <section ref={section} id="analyzer-showcase" className="home-section analyzer-showcase" aria-labelledby="analyzer-showcase-title">
      <div className="analyzer-showcase__inner">
        <div className="analyzer-showcase__copy">
          <p className="analyzer-showcase__label"><span aria-hidden="true">✦ </span>AI-POWERED COOKING</p>
          <h2 id="analyzer-showcase-title">Turn any dish into a learning experience.</h2>
          <p>Discover what's on your plate and learn how to recreate it.</p>
          <ul className="analyzer-showcase__features">
            {features.map(([icon, label]) => <li key={label}><span aria-hidden="true">{icon}</span>{label}</li>)}
          </ul>
          <Link className="btn btn--primary analyzer-showcase__cta" to={role === ROLES.STUDENT ? "/student/analyze" : "/analyze"}>
            Try AI Food Analyzer <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="analyzer-showcase__demo" data-running={running}>
          <header className="analyzer-showcase__demo-header">
            <h3><span aria-hidden="true">✧ </span>AI Food Analyzer</h3>
            <span>Demo</span>
            {!reducedMotion && (
              <button type="button" aria-label={paused ? "Play analyzer demo" : "Pause analyzer demo"} onClick={() => setPaused((previous) => !previous)}>
                <span aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span>
              </button>
            )}
          </header>
          <div className="analyzer-showcase__photo">
            {dishes.map((item) => (
              <img key={item.name} src={item.image} alt={item.name} aria-hidden={item !== dish} loading="lazy" className={item === dish ? "is-current" : ""} />
            ))}
            {stageIndex === 1 && <span className="analyzer-showcase__scan" aria-hidden="true" />}
          </div>
          <div className="analyzer-showcase__output">
            <p key={step} className={stageIndex === 0 ? "analyzer-showcase__upload" : ""}>{stage.message}</p>
            <div className="analyzer-showcase__progress" aria-hidden="true">
              {stageIndex === 1 && <span />}
            </div>
            <div key={dish.name} className="analyzer-showcase__result" data-revealed={stageIndex === 2} aria-hidden={stageIndex !== 2}>
              <strong>{dish.name}</strong>
              <ul aria-label="Example ingredients">
                {dish.ingredients.map((ingredient) => <li key={ingredient}>{ingredient}</li>)}
              </ul>
              <p>Approx. {dish.minutes} minutes</p>
            </div>
          </div>
          <footer className="analyzer-showcase__demo-footer">
            <small>Illustrative demo results</small>
            <ol aria-label="Demo stages">
              {stages.map(({ label }, index) => <li key={label} aria-current={stageIndex === index ? "step" : undefined}>{label}</li>)}
            </ol>
          </footer>
        </div>
      </div>
    </section>
  );
}
