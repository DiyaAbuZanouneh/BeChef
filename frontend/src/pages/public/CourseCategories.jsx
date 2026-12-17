import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import fallbackImage from "../../assets/home/category-placeholder.svg";
import Loader from "../../components/ui/Loader";
import "./CourseCategories.css";

export default function CourseCategories() {
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState("loading");
  const [position, setPosition] = useState({ current: 0, last: 0 });
  const rail = useRef(null);
  const requestedPosition = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    axiosClient.get("/categories", { signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return;
      setCategories(data.categories);
      setStatus("ready");
    }).catch(() => {
      if (!controller.signal.aborted) setStatus("error");
    });
    return () => controller.abort();
  }, []);

  const measurePosition = useCallback(() => {
    if (requestedPosition.current !== null) return;
    const track = rail.current;
    const first = track?.children[0];
    const second = track?.children[1];
    if (!second) return;
    const step = second.offsetLeft - first.offsetLeft;
    if (step <= 0) return;
    const last = Math.round((track.scrollWidth - track.clientWidth) / step);
    const current = Math.min(last, Math.max(0, Math.round(track.scrollLeft / step)));
    setPosition((previous) => previous.current === current && previous.last === last
      ? previous : { current, last });
  }, []);

  const settlePosition = useCallback(() => {
    requestedPosition.current = null;
    measurePosition();
  }, [measurePosition]);

  useEffect(() => {
    if (!rail.current) return;
    const observer = new ResizeObserver(settlePosition);
    observer.observe(rail.current);
    return () => observer.disconnect();
  }, [categories, settlePosition]);

  function move(direction) {
    const track = rail.current;
    const first = track.children[0];
    const current = requestedPosition.current ?? position.current;
    const next = Math.max(0, Math.min(position.last, current + direction));
    if (next === current) return;
    const left = track.children[next].offsetLeft - first.offsetLeft;
    requestedPosition.current = next;
    setPosition({ current: next, last: position.last });
    track.scrollTo({ left });
    if (Math.abs(track.scrollLeft - left) < 1) settlePosition();
  }

  return (
    <section id="course-categories" className="home-section course-categories" aria-labelledby="categories-title" tabIndex={-1}>
      <div className="course-categories__inner">
        <header className="course-categories__heading">
          <p className="course-categories__label">EXPLORE CATEGORIES</p>
          <h2 id="categories-title">Find your culinary passion.</h2>
          <p>Discover a world of flavors and culinary traditions.</p>
        </header>

        <div className="course-categories__stage">
          <div className="course-categories__slider">
            {categories.length > 0 ? (
              <ul ref={rail} id="category-slider" className="course-categories__rail" onScroll={measurePosition} onScrollEnd={settlePosition}>
                {categories.map(({ id, name, image_url: imageUrl }) => (
                  <li key={id}>
                    <Link to={{ pathname: "/courses", search: `?category_id=${id}` }} className="course-categories__card">
                      <img src={imageUrl || fallbackImage} alt="" loading="lazy" onError={(event) => {
                        const image = event.currentTarget;
                        if (image.getAttribute("src") !== fallbackImage) image.src = fallbackImage;
                      }} />
                      <span>{name}<span aria-hidden="true">→</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="course-categories__status" role="status">
                {status === "loading" && <Loader />}
                {status === "error" && "Could not load course categories."}
                {status === "ready" && "No course categories are available yet."}
              </div>
            )}
            {position.last > 0 && (
              <>
                <button className="course-categories__arrow course-categories__arrow--previous" type="button" aria-label="Previous category" aria-controls="category-slider" disabled={position.current === 0} onClick={() => move(-1)}>‹</button>
                <button className="course-categories__arrow course-categories__arrow--next" type="button" aria-label="Next category" aria-controls="category-slider" disabled={position.current === position.last} onClick={() => move(1)}>›</button>
              </>
            )}
          </div>
        </div>
        <div className="course-categories__pagination" hidden={position.last === 0}>
          <span className="sr-only" role="status">Position {position.current + 1} of {position.last + 1}</span>
          {Array.from({ length: position.last + 1 }, (_, index) => (
            <span key={index} aria-hidden="true" className={index === position.current ? "is-current" : ""} />
          ))}
        </div>
        <Link to="/courses" className="btn course-categories__all">Explore All Courses <span aria-hidden="true">→</span></Link>
      </div>
    </section>
  );
}
