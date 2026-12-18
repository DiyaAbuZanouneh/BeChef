import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowRight, BookOpen, Camera, ChartPie, Clock, ImagePlus, Leaf, ScanLine, Sparkles } from "lucide-react";
import { useAppSelector } from "../../app/hooks";
import { selectUserRole } from "../../features/auth/authSelectors";
import { ROLES } from "../../features/auth/roles";
import chicken from "../../assets/home/analyzer/grilled-chicken-bowl.jpg";
import pasta from "../../assets/home/analyzer/italian-tomato-pasta.jpg";
import pancakes from "../../assets/home/analyzer/berry-pancakes.jpg";
import "./AnalyzerIntroduction.css";

const samples = [
  {
    name: "Grilled Chicken Bowl",
    image: chicken,
    ingredients: "Chicken, rice, avocado, tomatoes, corn, greens",
    minutes: 30,
    nutrition: "520 kcal · 38g protein",
    instructions: "Grill seasoned chicken, cook rice and assemble with fresh vegetables.",
  },
  {
    name: "Italian Tomato Pasta",
    image: pasta,
    ingredients: "Spaghetti, tomatoes, garlic, basil, olive oil",
    minutes: 25,
    nutrition: "430 kcal · 13g protein",
    instructions: "Cook pasta, simmer tomato sauce and toss together with basil.",
  },
  {
    name: "Berry Pancakes",
    image: pancakes,
    ingredients: "Flour, milk, eggs, blueberries, strawberries, syrup",
    minutes: 20,
    nutrition: "390 kcal · 10g protein",
    instructions: "Mix batter, cook pancakes until golden and top with berries.",
  },
];

const motionQuery = "(prefers-reduced-motion: reduce)";

export default function AnalyzerIntroduction() {
  const role = useAppSelector(selectUserRole);
  const [selected, setSelected] = useState(0);
  const [finished, setFinished] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia(motionQuery).matches);
  const analyzing = selected !== finished && !reducedMotion;
  const sample = samples[selected];

  useEffect(() => {
    const preference = window.matchMedia(motionQuery);
    const change = () => {
      setReducedMotion(preference.matches);
      if (preference.matches) setFinished(selected);
    };
    preference.addEventListener("change", change);
    return () => preference.removeEventListener("change", change);
  }, [selected]);

  useEffect(() => {
    if (!analyzing) return;
    const timer = window.setTimeout(() => setFinished(selected), 2000);
    return () => window.clearTimeout(timer);
  }, [selected, analyzing]);

  function selectSample(index) {
    if (index === selected) return;
    setSelected(index);
    setFinished(reducedMotion ? index : -1);
  }

  if (role === ROLES.STUDENT) return <Navigate to="/student/analyze" replace />;

  return (
    <section className="analyzer-intro" aria-labelledby="analyzer-intro-title">
      <div className="analyzer-intro__inner">
      <header className="analyzer-intro__heading">
        <p><Sparkles size={16} aria-hidden="true" /> BECHEF INTELLIGENCE</p>
        <h1 id="analyzer-intro-title">Discover the science behind your food.</h1>
        <p>One photo. Ingredients, nutrition and cooking knowledge.</p>
      </header>

      <div className="analyzer-intro__workspace">
        <section className="analyzer-intro__input" aria-labelledby="analyzer-upload-title">
          <h2 id="analyzer-upload-title">Analyze your dish</h2>
          <Link className="analyzer-intro__upload" to="/login?returnTo=%2Fstudent%2Fanalyze">
            <ImagePlus size={32} strokeWidth={1.7} aria-hidden="true" />
            <strong>Upload a food photo</strong>
            <span>JPG, PNG or WebP</span>
            <span className="btn btn--primary btn--block">Get Started</span>
            <small>Sign in to analyze your own food.</small>
          </Link>
          <h3>Or explore a sample dish</h3>
          <div className="analyzer-intro__samples" aria-label="Sample dishes">
            {samples.map((dish, index) => <button key={dish.name} type="button" aria-pressed={selected === index}
              onClick={() => selectSample(index)}>
              <img src={dish.image} alt="" />
              <span>{dish.name}</span>
            </button>)}
          </div>
          <ol className="analyzer-intro__process" aria-label="Analysis process">
            <li><Camera size={17} aria-hidden="true" /> Upload</li>
            <li aria-hidden="true"><ArrowRight size={15} /></li>
            <li><ScanLine size={17} aria-hidden="true" /> Analyze</li>
            <li aria-hidden="true"><ArrowRight size={15} /></li>
            <li><BookOpen size={17} aria-hidden="true" /> Discover</li>
          </ol>
        </section>

        <section className="analyzer-intro__preview" aria-labelledby="analysis-preview-title">
          <div className="analyzer-intro__preview-heading"><h2 id="analysis-preview-title">AI Analysis</h2><span>Demo</span></div>
          <div className="analyzer-intro__photo" key={sample.name}>
            <img src={sample.image} alt={sample.name} />
            {analyzing && <div className="analyzer-intro__scan" aria-hidden="true"><span /></div>}
          </div>
          <div className="analyzer-intro__results">
            <p className="analyzer-intro__status" role="status"><ScanLine size={16} aria-hidden="true" />{analyzing ? "Analyzing sample…" : "Analysis complete"}</p>
            <div className="analyzer-intro__result-stack">
            {samples.map((dish, index) => <div className="analyzer-intro__result-content" data-analyzing={analyzing || selected !== index} key={dish.name} aria-hidden={analyzing || selected !== index}>
              <h3>{dish.name}</h3>
              <dl>
                <div><dt><Leaf size={17} aria-hidden="true" />Ingredients</dt><dd>{dish.ingredients}</dd></div>
                <div><dt><Clock size={17} aria-hidden="true" />Preparation</dt><dd>Approx. {dish.minutes} minutes</dd></div>
                <div><dt><ChartPie size={17} aria-hidden="true" />Nutrition (illustrative)</dt><dd>{dish.nutrition}</dd></div>
                <div><dt><BookOpen size={17} aria-hidden="true" />Cooking instructions</dt><dd>{dish.instructions}</dd></div>
              </dl>
            </div>)}
            </div>
            <p className="analyzer-intro__notice">Illustrative examples only. Results are predefined, not AI-generated. Nutrition estimates are not verified dietary information.</p>
          </div>
        </section>
      </div>

      </div>
    </section>
  );
}
