import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAppSelector } from "../../app/hooks";
import cooking from "../../assets/home/cooking.jpg";
import preparation from "../../assets/home/preparation.jpg";
import plating from "../../assets/home/plating.jpg";
import { selectUserRole } from "../../features/auth/authSelectors";
import { ROLES } from "../../features/auth/roles";
import "../../components/ui/Button.css";
import CourseCategories from "./CourseCategories";
import FeaturedCourses from "./FeaturedCourses";
import AnalyzerShowcase from "./AnalyzerShowcase";
import MeetOurChefs from "./MeetOurChefs";
import CulinaryStory from "./CulinaryStory";
import BecomeChef from "./BecomeChef";
import "./Home.css";

const slides = [
  { image: cooking, label: "Cooking" },
  { image: preparation, label: "Preparation" },
  { image: plating, label: "Presentation" },
];
const reducedMotion = "(prefers-reduced-motion: reduce)";

export default function Home() {
  const role = useAppSelector(selectUserRole);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(() => !window.matchMedia(reducedMotion).matches);
  const sections = useRef(null);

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

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(
      () => setCurrent((current + 1) % slides.length),
      6000,
    );
    return () => window.clearTimeout(timer);
  }, [current, playing]);

  return (
    <div className="home-sections" ref={sections}>
      <section className="home-section home-hero" aria-labelledby="home-hero-title">
        <div className="home-hero__background" aria-hidden="true">
          {slides.map(({ image, label }, index) => (
            <div key={label} className={`home-hero__slide${current === index ? " is-current" : ""}`}>
              <img
                src={image}
                alt=""
                fetchPriority={index === 0 ? "high" : "auto"}
                className={playing ? "is-playing" : ""}
              />
            </div>
          ))}
        </div>

        <div className="home-hero__content">
          <p className="home-hero__label">BECHEF</p>
          <h1 id="home-hero-title">From passion<br />to profession.</h1>
          <p className="home-hero__description">Discover the chef within you.</p>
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
          <div className="home-hero__indicators" role="group" aria-label="Background image">
            {slides.map(({ label }, index) => (
              <button
                key={label}
                type="button"
                aria-label={`Show ${label.toLowerCase()} image`}
                aria-pressed={current === index}
                onClick={() => setCurrent(index)}
              />
            ))}
          </div>
          <a className="home-hero__down" href="#course-categories" aria-label="Explore course categories">
            <span aria-hidden="true">↓</span>
          </a>
          <button
            type="button"
            className="home-hero__playback"
            aria-label={playing ? "Pause background slideshow" : "Play background slideshow"}
            onClick={() => setPlaying(!playing)}
          >
            <span aria-hidden="true">{playing ? "Ⅱ" : "▶"}</span>
          </button>
        </div>
      </section>
      <CourseCategories />
      <FeaturedCourses />
      <AnalyzerShowcase />
      <MeetOurChefs />
      <CulinaryStory />
      <BecomeChef />
    </div>
  );
}
