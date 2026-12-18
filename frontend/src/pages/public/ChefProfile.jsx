import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { BookOpen, ChefHat, MessageCircle, Search, Star, Users } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import Avatar from "../../components/ui/Avatar";
import Button from "../../components/ui/Button";
import CourseCard from "./CourseCard";
import fallbackCover from "../../assets/home/cooking.jpg";
import "./Courses.css";
import "./CourseDetails.css";
import "./ChefProfile.css";

const tabs = ["Courses", "About", "Reviews"];
const sorts = { newest: "Newest", rating: "Highest Rated", popular: "Most Popular", price_asc: "Price: Low to High", price_desc: "Price: High to Low" };

function usePublicRequest(url) {
  const [response, setResponse] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${url}:${attempt}`;
  useEffect(() => {
    const controller = new AbortController();
    axiosClient.get(url, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setResponse({ key, ...data }); })
      .catch((error) => { if (!controller.signal.aborted) setResponse({ key, error: error.response?.status || true }); });
    return () => controller.abort();
  }, [url, key]);
  return [response?.key === key ? response : null, () => setAttempt((value) => value + 1)];
}

function ProfileAvatar({ name, avatar }) {
  const [failed, setFailed] = useState(false);
  return avatar && !failed ? <img className="avatar" src={avatar} alt={name} onError={() => setFailed(true)} /> : <Avatar user={{ name }} size="lg" />;
}

function ProfileHeader({ chef }) {
  const [coverFailed, setCoverFailed] = useState(false);
  const useFallback = coverFailed || !chef.cover_image_url;
  return <>
    <nav className="chef-profile__breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><Link to="/chefs">Chefs</Link><span>/</span><span aria-current="page">{chef.name}</span></nav>
    <header className="chef-profile__header">
      <div className="chef-profile__cover">
        <img className={useFallback ? "chef-profile__cover-image chef-profile__cover-image--fallback" : "chef-profile__cover-image"} src={useFallback ? fallbackCover : chef.cover_image_url} alt="" onError={() => setCoverFailed(true)} />
      </div>
      <div className="chef-profile__summary">
        <div className="chef-profile__identity">
          <div className="chef-profile__avatar"><ProfileAvatar name={chef.name} avatar={chef.avatar_url} /></div>
          <div className="chef-profile__name"><h1>{chef.name}</h1>{chef.specialty && <p>{chef.specialty}</p>}<span>Culinary Instructor</span></div>
        </div>
        <dl className="chef-profile__stats">
          <div><BookOpen aria-hidden="true" /><dd>{chef.courses_count}</dd><dt>Published Courses</dt></div>
          <div><Users aria-hidden="true" /><dd>{chef.students_count}</dd><dt>Unique Students</dt></div>
          <div><Star aria-hidden="true" /><dd>{chef.average_rating == null ? "Not rated yet" : chef.average_rating.toFixed(1)}</dd><dt>Average Rating · {chef.review_count} {chef.review_count === 1 ? "review" : "reviews"}</dt></div>
        </dl>
      </div>
    </header>
  </>;
}

function Pagination({ page, lastPage, onChange }) {
  if (lastPage <= 1) return null;
  const numbers = [...new Set([1, page - 1, page, page + 1, lastPage])].filter((number) => number > 0 && number <= lastPage).sort((a, b) => a - b);
  return <nav className="catalog__pagination" aria-label="Result pages">
    <Button variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</Button>
    {numbers.map((number, index) => <span className="chef-profile__page-number" key={number}>
      {index > 0 && number - numbers[index - 1] > 1 && <span aria-hidden="true">…</span>}
      <Button variant={number === page ? "primary" : "secondary"} aria-current={number === page ? "page" : undefined} aria-label={`Page ${number}`} onClick={() => { if (number !== page) onChange(number); }}>{number}</Button>
    </span>)}
    <Button variant="secondary" disabled={page >= lastPage} onClick={() => onChange(page + 1)}>Next</Button>
  </nav>;
}

function CoursesTab({ chef }) {
  const [params, setParams] = useSearchParams();
  const q = (params.get("q") ?? "").trim().slice(0, 100);
  const sort = Object.hasOwn(sorts, params.get("sort")) ? params.get("sort") : "newest";
  const rawPage = params.get("page");
  const page = /^[1-9]\d{0,14}$/.test(rawPage ?? "") ? Math.min(Number(rawPage), 1000000) : 1;
  const [search, setSearch] = useState({ query: q, draft: q });
  if (search.query !== q) setSearch({ query: q, draft: q });
  const query = new URLSearchParams({ q, sort, page }).toString();
  const [result, retry] = usePublicRequest(`/chefs/${chef.id}/courses?${query}`);
  const results = useRef(null);
  const update = useCallback((values, reset = true, replace = false) => {
    const next = new URLSearchParams(params);
    if (reset) next.delete("page");
    Object.entries(values).forEach(([key, value]) => {
      if (!value || (key === "page" && value === 1) || (key === "sort" && value === "newest")) next.delete(key);
      else next.set(key, value);
    });
    if (next.toString() !== params.toString()) setParams(next, { replace });
  }, [params, setParams]);
  useEffect(() => {
    const term = search.draft.trim();
    if (term === q) return;
    const timer = window.setTimeout(() => update({ q: term }), 400);
    return () => window.clearTimeout(timer);
  }, [search.draft, q, update]);
  const total = result?.pagination?.total;
  const lastPage = result?.pagination?.last_page ?? 1;
  useEffect(() => {
    if (rawPage !== null && rawPage !== String(page)) update({ page }, false, true);
    else if (total !== undefined && page > lastPage) update({ page: lastPage }, false, true);
  }, [rawPage, page, total, lastPage, update]);

  return <div className="chef-profile__tab-content" ref={results}>
    <div className="chef-profile__heading"><h2>Courses by {chef.name}</h2><p role="status">{total === undefined ? (result?.error ? "Results unavailable" : "Loading courses…") : `${total} ${total === 1 ? "course" : "courses"}`}</p></div>
    <div className="chef-profile__toolbar">
      <form role="search" onSubmit={(event) => { event.preventDefault(); update({ q: search.draft.trim() }); }}>
        <div className="catalog__search-field"><Search size={18} aria-hidden="true" /><input className="field__control" type="search" aria-label="Search courses" placeholder="Search courses..." maxLength={100} value={search.draft} onChange={(event) => setSearch({ query: q, draft: event.target.value })} /></div>
      </form>
      <select className="field__control" aria-label="Sort courses" value={sort} onChange={(event) => update({ sort: event.target.value })}>{Object.entries(sorts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
    </div>
    {!result && <div className="catalog__grid" aria-hidden="true">{Array.from({ length: 4 }, (_, index) => <div key={index} className="catalog__skeleton" />)}</div>}
    {result?.error && <div className="catalog__state" role="alert"><p>Could not load courses.</p><Button variant="secondary" onClick={retry}>Retry</Button></div>}
    {total === 0 && <div className="catalog__state"><p>{q ? "No courses match your search." : "This chef has no published courses yet."}</p>{q && <Button variant="secondary" onClick={() => update({ q: "" })}>Clear search</Button>}</div>}
    {result?.courses?.length > 0 && <div className="catalog__grid">{result.courses.map((course) => <CourseCard key={course.id} course={course} />)}</div>}
    {total > 0 && <Pagination page={page} lastPage={lastPage} onChange={(next) => {
      update({ page: next }, false);
      results.current?.scrollIntoView({ block: "start", behavior: "instant" });
    }} />}
  </div>;
}

function ReviewsTab({ chef }) {
  const [page, setPage] = useState(1);
  const [result, retry] = usePublicRequest(`/chefs/${chef.id}/reviews?page=${page}`);
  if (!chef.review_count) return <div className="details-review-empty"><MessageCircle size={28} aria-hidden="true" /><h2>No reviews yet</h2><p>Reviews from this chef's published courses will appear here.</p></div>;
  const rounded = Math.round(chef.average_rating ?? 0);
  return <div className="chef-profile__tab-content">
    <h2>Reviews</h2>
    <div className="details-review-summary">
      <div className="details-review-score"><strong>{chef.average_rating.toFixed(1)}</strong><span className="details-stars" aria-label={`${chef.average_rating} out of 5`}>{"★".repeat(rounded)}{"☆".repeat(5 - rounded)}</span><span className="text-muted">{chef.review_count} reviews</span></div>
      <div className="details-distribution">{chef.distribution.map(({ rating, count }) => {
        const percentage = Math.round(count / chef.review_count * 100);
        return <div key={rating}><span>{rating} ★</span><progress value={percentage} max={100} aria-label={`${rating} stars: ${percentage}%`} /><span>{percentage}% ({count})</span></div>;
      })}</div>
    </div>
    {!result && <p role="status">Loading reviews…</p>}
    {result?.error && <div role="alert">Could not load reviews. <Button variant="secondary" onClick={retry}>Retry</Button></div>}
    {result?.reviews?.map((review) => <article key={review.id} className="details-review">
      <div className="details-review__author"><Avatar user={review.user} /><div><strong>{review.user.name}</strong><p className="details-stars" aria-label={`${review.rating} out of 5`}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</p></div><time dateTime={review.created_at}>{new Date(review.created_at).toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" })}</time></div>
      <Link to={`/courses/${review.course.id}`}>{review.course.title}</Link>
      {review.comment && <p>{review.comment}</p>}
    </article>)}
    {result?.pagination && <Pagination page={page} lastPage={result.pagination.last_page} onChange={setPage} />}
  </div>;
}

function Profile({ id }) {
  const [result, retry] = usePublicRequest(`/chefs/${id}`);
  const [tab, setTab] = useState("Courses");
  const buttons = useRef([]);
  function handleKey(event, index) {
    let next;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (index + tabs.length - 1) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    setTab(tabs[next]);
    buttons.current[next]?.focus();
  }
  if (!result) return <div className="page chef-profile" role="status"><p>Loading chef profile…</p><div className="chef-profile__loading" /></div>;
  if (result.error) return <div className="page catalog__state" role="alert"><h1>{result.error === 404 ? "Chef not found" : "Could not load chef profile"}</h1>{result.error !== 404 && <Button variant="secondary" onClick={retry}>Retry</Button>}<Link to="/chefs">Browse chefs</Link></div>;
  const chef = result.chef;
  return <div className="page chef-profile">
    <ProfileHeader chef={chef} />
    <div className="chef-profile__content">
      <div className="details-tabs" role="tablist" aria-label="Chef profile sections">
        {tabs.map((name, index) => <button key={name} ref={(element) => { buttons.current[index] = element; }} id={`chef-tab-${name}`} type="button" role="tab" aria-controls={`chef-panel-${name}`} aria-selected={tab === name} tabIndex={tab === name ? 0 : -1} onClick={() => setTab(name)} onKeyDown={(event) => handleKey(event, index)}>{name}</button>)}
      </div>
      <section role="tabpanel" tabIndex={0} id={`chef-panel-${tab}`} aria-labelledby={`chef-tab-${tab}`}>
        {tab === "Courses" && <CoursesTab chef={chef} />}
        {tab === "About" && <div className="chef-profile__tab-content"><h2>About {chef.name}</h2><p className="details-description">{chef.bio?.trim() || "No biography is available yet."}</p>{chef.specialty && <div className="chef-profile__specialty"><ChefHat aria-hidden="true" /><div><p className="text-muted">Specialty</p><strong>{chef.specialty}</strong></div></div>}</div>}
        {tab === "Reviews" && <ReviewsTab chef={chef} />}
      </section>
    </div>
  </div>;
}

export default function ChefProfile() {
  const { id } = useParams();
  return <Profile key={id} id={id} />;
}
