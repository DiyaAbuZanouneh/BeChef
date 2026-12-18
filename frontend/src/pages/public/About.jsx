import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Award, BadgeCheck, ChefHat, PlayCircle, Sparkles } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { useAppSelector } from "../../app/hooks";
import { selectUser } from "../../features/auth/authSelectors";
import { dashboardPath, ROLES } from "../../features/auth/roles";
import teaching from "../../assets/home/chef-story/teaching.jpg";
import recording from "../../assets/home/chef-story/recording.jpg";
import MeetOurChefs from "./MeetOurChefs";
import "../../components/ui/Button.css";
import "./About.css";

const pillars = [
  {
    icon: PlayCircle,
    title: "Lessons from real chefs",
    text: "Short video lessons, written recipes and quizzes, taught by chefs whose certificates we check before they publish.",
  },
  {
    icon: Sparkles,
    title: "An AI that learns your plate",
    text: "Upload a photo of any dish and the AI Food Analyzer tells you what is on it and how to cook it yourself.",
  },
  {
    icon: Award,
    title: "Progress you can see",
    text: "Finish lessons, pass quizzes and collect badges, so you always know how far you have come.",
  },
];

const statLabels = [
  ["courses", "Published courses"],
  ["lessons", "Video lessons"],
  ["chefs", "Verified chefs"],
  ["students", "Students learning"],
];

const reducedMotion = "(prefers-reduced-motion: reduce)";

/** Counts from 0 up to `value` once, when it scrolls into view. */
function CountUp({ value }) {
  const element = useRef(null);
  const [shown, setShown] = useState(0);
  const [still] = useState(() => window.matchMedia(reducedMotion).matches);

  useEffect(() => {
    if (still) return undefined;

    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const duration = 1200;
      const tick = (now) => {
        const progress = Math.min(1, (now - start) / duration);
        setShown(Math.round(value * (1 - (1 - progress) ** 3)));
        if (progress < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.4 });

    observer.observe(element.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, still]);

  return <span ref={element}>{(still ? value : shown).toLocaleString("en-US")}</span>;
}

function Stats() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    axiosClient
      .get("/stats", { signal: controller.signal })
      .then(({ data }) => setStats(data.stats))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  // No numbers are better than wrong numbers: hide the strip if the API fails.
  if (!stats) return null;

  // A "0" on a public page looks like an empty platform, so only real numbers are shown.
  const visible = statLabels.filter(([key]) => (stats[key] ?? 0) > 0);
  if (visible.length < 2) return null;

  return (
    <section className="about-stats" aria-label="BeChef in numbers">
      <dl className="about-stats__grid">
        {visible.map(([key, label]) => (
          <div className="about-stats__item" key={key}>
            <dd><CountUp value={stats[key] ?? 0} /></dd>
            <dt>{label}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function About() {
  const user = useAppSelector(selectUser);
  const isStudent = user?.role === ROLES.STUDENT;

  return (
    <div className="about">
      <section className="about-hero" aria-labelledby="about-title">
        <img className="about-hero__image" src={teaching} alt="" />
        <div className="about-hero__shade" />
        <div className="about-hero__content">
          <p className="about-label">ABOUT BECHEF</p>
          <h1 id="about-title">Cooking is best learned<br /><span>from people who cook.</span></h1>
          <p className="about-hero__text">
            BeChef brings professional chefs and curious home cooks together, with
            video lessons, practical recipes and an AI that helps you understand every dish.
          </p>
        </div>
      </section>

      <section className="about-story" aria-labelledby="about-story-title">
        <div className="about-story__text">
          <p className="about-label">OUR STORY</p>
          <h2 id="about-story-title">A kitchen lesson, wherever you are.</h2>
          <p>
            Great cooking is usually passed on in a kitchen, from one person to another.
            BeChef started from a simple idea: that knowledge should not stay inside one kitchen.
          </p>
          <p>
            Chefs record what they know, step by step. Students watch, cook along and
            check their understanding with quizzes. Every chef is reviewed by our team
            before their first course goes live, so what you learn comes from people you can trust.
          </p>
        </div>
        <img className="about-story__photo" src={recording} alt="A chef smiling while recording a cooking lesson" loading="lazy" />
      </section>

      <section className="about-pillars" aria-labelledby="about-pillars-title">
        <header className="about-section-header">
          <p className="about-label">HOW BECHEF WORKS</p>
          <h2 id="about-pillars-title">Everything you need to go from watching to cooking.</h2>
        </header>
        <ul className="about-pillars__grid">
          {pillars.map(({ icon: Icon, title, text }) => (
            <li className="about-pillar" key={title}>
              <span className="about-pillar__icon"><Icon size={24} aria-hidden="true" /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <Stats />

      <MeetOurChefs />

      <section className="about-cta" aria-labelledby="about-cta-title">
        <ChefHat size={32} aria-hidden="true" />
        <h2 id="about-cta-title">Ready to cook something new?</h2>
        <p>Join the students learning on BeChef, or share your own recipes with them.</p>
        <div className="about-cta__actions">
          {user ? (
            <Link to={dashboardPath(user.role)} className="btn btn--primary">
              {isStudent ? "Continue learning" : "Go to my dashboard"}
            </Link>
          ) : (
            <>
              <Link to="/courses" className="btn btn--primary">Start learning</Link>
              <Link to="/register" className="btn about-cta__secondary">
                <BadgeCheck size={18} aria-hidden="true" /> Become a chef
              </Link>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
