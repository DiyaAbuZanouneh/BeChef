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
import heroVideo from "../../assets/home/hero-kitchen.mp4";
import heroPoster from "../../assets/home/hero-kitchen-poster.jpg";
import "./Home.css";

const reducedMotion = "(prefers-reduced-motion: reduce)";

export default function Home() {
  const role = useAppSelector(selectUserRole);
  const [playing, setPlaying] = useState(() => !window.matchMedia(reducedMotion).matches);
  const sections = useRef(null);
  const hero = useRef(null);
  const backdrop = useRef(null);
  const video = useRef(null);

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

  // The video plays only while the hero is on screen and not paused.
  useEffect(() => {
    const element = video.current;
    let onScreen = true;
    function sync() {
      if (playing && onScreen) element.play()?.catch(() => {});
      else element.pause();
    }
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    observer.observe(element);
    sync();
    return () => observer.disconnect();
  }, [playing]);

  useEffect(() => {
    const layout = sections.current.closest(".public");
    const still = window.matchMedia(reducedMotion);
    let frame = 0;
    function update() {
      frame = 0;
      const rect = hero.current.getBoundingClientRect();
      // Transparent navbar while it sits over the hero, white again after it.
      const navbar = layout?.querySelector(".public-navbar");
      layout?.classList.toggle("public--over-hero", rect.bottom > (navbar?.offsetHeight ?? 0) + 1);
      // The video drifts slower than the page (parallax).
      const shift = still.matches ? 0 : Math.min(window.innerHeight, Math.max(0, -rect.top)) * 0.3;
      backdrop.current.style.transform = `translateY(${shift}px)`;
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

  return (
    <div className="home-sections" ref={sections}>
      <section className="home-section home-hero" ref={hero} aria-labelledby="home-hero-title">
        <div className="home-hero__background" ref={backdrop}>
          <video
            ref={video}
            className="home-hero__video"
            src={heroVideo}
            poster={heroPoster}
            muted
            loop
            playsInline
            preload="auto"
            aria-label="Chefs cooking and plating dishes in a restaurant kitchen"
          />
        </div>

        <div className="home-hero__content">
          <h1 id="home-hero-title">
            <span>Learn it on screen.</span> <span>Cook it for real.</span>
          </h1>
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

        <a className="home-hero__cue" href="#course-categories" aria-label="Explore course categories">
          <span />
        </a>
        <button
          type="button"
          className="home-hero__playback"
          aria-label={playing ? "Pause background video" : "Play background video"}
          onClick={() => setPlaying(!playing)}
        >
          <span aria-hidden="true">{playing ? "Ⅱ" : "▶"}</span>
        </button>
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
