import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import fallbackImage from "../../assets/home/category-placeholder.svg";
import Avatar from "../../components/ui/Avatar";
import Button from "../../components/ui/Button";
import Loader from "../../components/ui/Loader";
import "./FeaturedCourses.css";

const motionQuery = "(prefers-reduced-motion: reduce)";
const slideInterval = 5000;
const priceFormat = new Intl.NumberFormat("en", {
  style: "currency",
  currency: "USD",
});

function CourseSpotlight({ course, active }) {
  const navigate = useNavigate();
  const [failedImages, setFailedImages] = useState([]);
  const image = [course.image_url, course.category.image_url]
    .find((url) => url && !failedImages.includes(url));

  return (
    <article className={`featured-courses__slide${active ? " is-active" : ""}`} aria-hidden={!active} inert={!active}>
      <div className="featured-courses__media">
        <img
          className="featured-courses__image"
          src={image || fallbackImage}
          alt=""
          loading="lazy"
          onError={() => {
            if (image) setFailedImages((failed) => [...failed, image]);
          }}
        />
      </div>
      <div className="featured-courses__details">
        <p className="featured-courses__label">{course.category.name}</p>
        <h3>{course.title}</h3>
        {course.description && <p className="featured-courses__description">{course.description}</p>}
        <p className="featured-courses__meta">
          {course.average_rating === null
            ? "Not rated yet"
            : <span><span aria-hidden="true">★ </span><span className="sr-only">Average rating </span>{course.average_rating.toFixed(1)} / 5</span>}
          <span aria-hidden="true">·</span>
          <span>{course.lessons_count} {course.lessons_count === 1 ? "lesson" : "lessons"}</span>
        </p>
        <div className="featured-courses__chef"><Avatar user={course.chef} /> <span>{course.chef.name}</span></div>
        <p className="featured-courses__price">{course.price === 0 ? "Free" : priceFormat.format(course.price)}</p>
        <Button onClick={() => navigate(`/courses/${course.id}`)}>
          Explore Course <span aria-hidden="true">→</span>
        </Button>
      </div>
    </article>
  );
}

export default function FeaturedCourses() {
  const [courses, setCourses] = useState([]);
  const [status, setStatus] = useState("loading");
  const [current, setCurrent] = useState(0);
  const [manualNavigation, setManualNavigation] = useState(0);
  const [paused, setPaused] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [tabVisible, setTabVisible] = useState(() => !document.hidden);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia(motionQuery).matches);
  const section = useRef(null);
  const touchStart = useRef(null);
  const hasControls = courses.length > 1;
  const canAutoplay = hasControls && !paused && !focused && visible && tabVisible && !reducedMotion;

  useEffect(() => {
    const controller = new AbortController();
    axiosClient.get("/courses/featured", { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setCourses(data.courses);
        setStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("error");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const preference = window.matchMedia(motionQuery);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= 0.5), { threshold: 0.5 });
    const updateVisibility = () => setTabVisible(!document.hidden);
    const updateMotion = () => setReducedMotion(preference.matches);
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
    if (!canAutoplay) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setCurrent((index) => (index + 1) % courses.length);
    }, slideInterval);
    return () => window.clearInterval(timer);
  }, [canAutoplay, courses.length, manualNavigation]);

  function selectCourse(index) {
    setCurrent(index);
    setManualNavigation((count) => count + 1);
  }

  function move(direction) {
    selectCourse((index) => (index + direction + courses.length) % courses.length);
  }

  function handleKeys(event) {
    if (!hasControls || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    setFocused(true);
    move(event.key === "ArrowLeft" ? -1 : 1);
  }

  function endSwipe(event) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!hasControls || !start || event.pointerId !== start.id) return;
    const horizontal = event.clientX - start.x;
    const vertical = event.clientY - start.y;
    if (Math.abs(horizontal) >= 48 && Math.abs(horizontal) > Math.abs(vertical)) move(horizontal < 0 ? 1 : -1);
  }

  return (
    <section ref={section} id="featured-courses" className="home-section featured-courses" aria-labelledby="featured-courses-title">
      <div className="featured-courses__inner">
        <header className="featured-courses__header">
          <div>
            <p className="featured-courses__label">FEATURED COURSES</p>
            <h2 id="featured-courses-title">Learn from the best.</h2>
          </div>
          <Link to="/courses">View All Courses <span aria-hidden="true">→</span></Link>
        </header>
        <div
          className="featured-courses__slider"
          role="group"
          aria-label="Course spotlight"
          onFocus={(event) => setFocused(event.target.matches(":focus-visible"))}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
          }}
          onKeyDown={handleKeys}
        >
          <div
            className="featured-courses__stage"
            onPointerDown={(event) => {
              if (event.pointerType === "touch") {
                touchStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
              }
            }}
            onPointerUp={endSwipe}
            onPointerCancel={() => { touchStart.current = null; }}
          >
            {courses.map((course, index) => <CourseSpotlight key={course.id} course={course} active={index === current} />)}
            {status !== "ready" || courses.length === 0 ? (
              <div className="featured-courses__status" role="status">
                {status === "loading" && <Loader label="Loading featured courses…" />}
                {status === "error" && "Could not load featured courses."}
                {status === "ready" && "No featured courses are available yet."}
              </div>
            ) : null}
          </div>
          <div className="featured-courses__controls">
            {hasControls && (
              <>
                <button type="button" aria-label="Previous course" onClick={() => move(-1)}>←</button>
                <div className="featured-courses__pagination" role="group" aria-label="Select a featured course">
                  {courses.map((course, index) => (
                    <button key={course.id} type="button" aria-label={`Show ${course.title}`} aria-pressed={current === index} onClick={() => selectCourse(index)} />
                  ))}
                </div>
                <button type="button" aria-label="Next course" onClick={() => move(1)}>→</button>
                {!reducedMotion && (
                  <button type="button" aria-label={paused ? "Play featured courses" : "Pause featured courses"} onClick={() => setPaused(!paused)}>
                    <span aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
