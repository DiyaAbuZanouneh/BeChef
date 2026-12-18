import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAppSelector } from "../../app/hooks";
import { selectUserRole } from "../../features/auth/authSelectors";
import { ROLES } from "../../features/auth/roles";
import "../../components/ui/Button.css";
import CourseCategories from "./CourseCategories";
import FeaturedCourses from "./FeaturedCourses";
import AnalyzerShowcase from "./AnalyzerShowcase";
import MeetOurChefs from "./MeetOurChefs";
import CulinaryStory from "./CulinaryStory";
import BecomeChef from "./BecomeChef";
import HeroKitchen3D from "./HeroKitchen3D";
import "./Home.css";

// Scrolling through the hero plays the 3D kitchen story (stages 0 → 5);
// each indicator marks one third of it and jumps there when clicked.
const slides = [{ label: "Lesson" }, { label: "Cooking" }, { label: "Presentation" }];
const LAST_STAGE = 5;
const reducedMotion = "(prefers-reduced-motion: reduce)";

export default function Home() {
  const role = useAppSelector(selectUserRole);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(() => !window.matchMedia(reducedMotion).matches);
  const sections = useRef(null);
  const track = useRef(null);
  const stage = useRef(0);

  useLayoutEffect(() => {
    const home = sections.current;
    const navbar = home.closest(".public")?.querySelector(".public-navbar");
    if (!navbar) return;

    function measureNavbar() {
      home.style.setProperty("--home-navbar-height", `${navbar.getBoundingClientRect().height}px`);
    }

    measureNavbar();
    const observer = new ResizeObserver(measureNavbar);
    observer.observe(navbar, { box: "border-box" });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const preference = window.matchMedia(reducedMotion);
    function handleMotionChange(event) {
      if (event.matches) setPlaying(false);
    }
    preference.addEventListener("change", handleMotionChange);
    return () => preference.removeEventListener("change", handleMotionChange);
  }, []);

  // The hero track starts behind the navbar, so its scroll range is the
  // track height minus one screen.
  function heroScrollRange() {
    const element = track.current;
    const start = element.getBoundingClientRect().top + window.scrollY;
    return { start, length: Math.max(1, element.offsetHeight - window.innerHeight) };
  }

  useEffect(() => {
    const layout = sections.current.closest(".public");
    let frame = 0;
    function update() {
      frame = 0;
      const { start, length } = heroScrollRange();
      const progress = Math.min(1, Math.max(0, (window.scrollY - start) / length));
      stage.current = progress * LAST_STAGE;
      setCurrent(Math.min(slides.length - 1, Math.floor(progress * slides.length)));
      // Transparent navbar while it sits over the hero, white again after it.
      const navbar = layout?.querySelector(".public-navbar");
      const heroBottom = track.current.getBoundingClientRect().bottom;
      layout?.classList.toggle("public--over-hero", heroBottom > (navbar?.offsetHeight ?? 0) + 1);
    }
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      layout?.classList.remove("public--over-hero");
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  function showSlide(index) {
    const { start, length } = heroScrollRange();
    const smooth = !window.matchMedia(reducedMotion).matches;
    window.scrollTo({ top: start + (length * index) / (slides.length - 1), behavior: smooth ? "smooth" : "auto" });
  }

  return (
    <div className="home-sections" ref={sections}>
      <div className="home-hero-track" ref={track}>
      <section className="home-section home-hero" aria-labelledby="home-hero-title">
        <div className="home-hero__background" aria-hidden="true">
          <HeroKitchen3D stageRef={stage} playing={playing} />
        </div>

        <div className="home-hero__content">
          <p className="home-hero__label">BeChef cooking lessons</p>
          <h1 id="home-hero-title">Learn it on screen.<br /><span>Cook it for real.</span></h1>
          <p className="home-hero__description">
            Step-by-step lessons from real chefs, from your first chop to a full mansaf.
          </p>
          <div className="home-hero__actions">
            <Link to="/courses" className="btn btn--primary home-hero__primary">
              Explore Courses <span aria-hidden="true">→</span>
            </Link>
            <Link to={role === ROLES.STUDENT ? "/student/analyze" : "/analyze"} className="btn home-hero__secondary">
              <span aria-hidden="true">✧</span> Try AI Analyzer
            </Link>
          </div>
        </div>

        <div className="home-hero__controls">
          <div className="home-hero__indicators" role="group" aria-label="Background scene">
            {slides.map(({ label }, index) => (
              <button
                key={label}
                type="button"
                aria-label={`Show ${label.toLowerCase()} scene`}
                aria-pressed={current === index}
                onClick={() => showSlide(index)}
              />
            ))}
          </div>
          <a className="home-hero__down" href="#course-categories" aria-label="Explore course categories">
            <span aria-hidden="true">↓</span>
          </a>
          <button
            type="button"
            className="home-hero__playback"
            aria-label={playing ? "Pause background animation" : "Play background animation"}
            onClick={() => setPlaying(!playing)}
          >
            <span aria-hidden="true">{playing ? "Ⅱ" : "▶"}</span>
          </button>
        </div>
      </section>
      </div>
      <CourseCategories />
      <FeaturedCourses />
      <AnalyzerShowcase />
      <MeetOurChefs />
      <CulinaryStory />
      <BecomeChef />
    </div>
  );
}
