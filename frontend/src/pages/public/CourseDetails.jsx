import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { useAppSelector } from "../../app/hooks";
import { selectUser } from "../../features/auth/authSelectors";
import Avatar from "../../components/ui/Avatar";
import Button from "../../components/ui/Button";
import { notify } from "../../components/ui/toast";
import CourseCard from "./CourseCard";
import CourseReviews from "./CourseReviews";
import PaymentResultModal from "./PaymentResultModal";
import { readCheckoutReturn } from "./paymentResultState";
import { rememberCheckoutReturn, takeCheckoutReturn } from "./checkoutReturnStorage";
import placeholder from "../../assets/home/category-placeholder.svg";
import "./Courses.css";
import "./CourseDetails.css";

const tabs = ["Overview", "Curriculum", "Recipes", "Instructor", "Reviews"];
const money = new Intl.NumberFormat("en", { style: "currency", currency: "USD" });

function duration(seconds) {
  const minutes = Math.ceil(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes} min`;
}

function Cover({ urls, alt, className }) {
  const [failed, setFailed] = useState([]);
  const src = urls.find((url) => url && !failed.includes(url)) || placeholder;
  return <img className={className} src={src} alt={alt} onError={() => {
    if (src !== placeholder) setFailed((previous) => [...previous, src]);
  }} />;
}

function Icon({ name }) {
  const paths = {
    video: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m10 9 5 3-5 3z" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    book: <><path d="M12 5v15M3 4c4 0 6 1 9 2 3-1 5-2 9-2v15c-4 0-6 1-9 2-3-1-5-2-9-2z" /></>,
    lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" /></>,
    quiz: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="m8 12 3 3 5-6" /></>,
    progress: <path d="M5 20v-6m7 6V9m7 11V4" />,
  };
  return <svg className="details-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function Statistics({ items }) {
  return <dl className="details-stats">{items.map(([label, value, icon]) => (
    <div key={label}>{icon && <Icon name={icon} />}<dd>{value}</dd><dt>{label}</dt></div>
  ))}</dl>;
}

function Enrollment({ course, student, user, enrolling, newlyEnrolled, pendingPayment, onEnroll }) {
  let label = course.price === 0 ? "Enroll for Free" : "Enroll Now";
  let unavailable = "";
  if (user) {
    if (user.role !== "student") unavailable = "Enrollment is available to student accounts.";
    else if (pendingPayment) label = "Check Payment Status";
    else if (student.enrolled) {
      label = student.completed ? "Review Course Content" : newlyEnrolled ? "Start Learning" : "Continue Learning";

    }
  }
  return (
    <aside className="details-enrollment">
      <div className="details-enrollment__action">
        <div><p className="text-muted">Course price</p><strong>{course.price === 0 ? "Free" : money.format(course.price)}</strong></div>
        <div className="details-enrollment__button">
          {!user ? <Link className="btn btn--primary btn--block" to={`/login?returnTo=${encodeURIComponent(`/courses/${course.id}`)}`}>{label} →</Link>
            : user.role === "student" && student.enrolled && !pendingPayment ? <Link className="btn btn--primary btn--block" to={`/courses/${course.id}/learn`}>{label} →</Link>
            : <Button block loading={enrolling} disabled={Boolean(unavailable)} onClick={onEnroll} aria-describedby={unavailable ? "enrollment-unavailable" : undefined}>{enrolling ? (course.price === 0 ? "Enrolling..." : "Opening checkout...") : label}</Button>}
          {unavailable && <p id="enrollment-unavailable" className="text-muted">{unavailable}</p>}
        </div>
      </div>
      <div className="details-includes">
        <h2>This course includes</h2>
        <ul>
          <li><Icon name="video" />{course.lessons_count} video lessons</li>
          <li><Icon name="clock" />{duration(course.duration_seconds)} of content</li>
          {course.lessons.some((lesson) => lesson.has_quiz) && <li><Icon name="quiz" />Interactive quizzes</li>}
          {course.recipe_count > 0 && <li><Icon name="book" />{course.recipe_count} cooking recipes</li>}
          <li><Icon name="progress" />Progress tracking</li>
        </ul>
      </div>
    </aside>
  );
}

function CourseContent({ course, student, tab }) {
  if (tab === "Overview") return <>
    <h2>About this course</h2>
    <p className="details-description">{course.description || "No description is available."}</p>
    {course.lessons.length > 0 && <div className="details-highlights">
      <h3>Course Highlights</h3>
      <ul>{course.lessons.slice(0, 3).map((lesson) => <li key={lesson.id}><Icon name="video" />{lesson.title}</li>)}</ul>
    </div>}
  </>;
  if (tab === "Curriculum") return <>
    <h2>Course curriculum</h2>
    <p className="text-muted">{course.lessons_count} lessons · {duration(course.duration_seconds)} of learning</p>
    {!course.lessons.length && <p>No lessons are available yet.</p>}
    <ol className="details-list">{course.lessons.map((lesson, index) => <li key={lesson.id}>
      <span className="details-list__number">{String(index + 1).padStart(2, "0")}</span><Icon name="video" />
      <span className="details-list__title">{lesson.title}{lesson.has_quiz && <small><Icon name="quiz" /> Quiz</small>}</span>
      <span className="details-list__meta">{duration(lesson.duration_seconds)}{!student.enrolled && <span aria-label="Locked"><Icon name="lock" /></span>}</span>
    </li>)}</ol>
    {student.enrolled && <Link to={`/courses/${course.id}/learn`}>Open Course Player →</Link>}
  </>;
  if (tab === "Recipes") return <>
    <h2>Course recipes</h2>
    {!course.recipes.length && <p>No recipes are available yet.</p>}
    <ul className="details-recipe-grid">{course.recipes.map((recipe) => <li key={recipe.id}>
      <Cover urls={[recipe.image_url]} alt={recipe.title} className="details-recipe-image" />
      <div className="details-recipe-copy">
        <div><h3>{recipe.title}</h3>{recipe.prep_time_minutes != null && <p>{recipe.prep_time_minutes} min</p>}</div>
        {!student.enrolled && <span aria-label="Locked"><Icon name="lock" /></span>}
      </div>
    </li>)}</ul>
    {student.enrolled && <p className="text-muted">Full recipe access is not available yet.</p>}
  </>;
  const chef = course.instructor;
  return <>
    <h2>Course instructor</h2>
    <div className="details-instructor"><Avatar user={chef} size="lg" /><div><h3>{chef.name}</h3><p className="text-muted">{chef.specialty}</p><Link to={`/chefs/${chef.id}`}>View Profile →</Link></div></div>
    {chef.bio && <p className="details-description">{chef.bio}</p>}
    <Statistics items={[["Courses", chef.courses_count], ["Students", chef.students_count], ["Rating", chef.average_rating == null ? "Not rated" : Number(chef.average_rating).toFixed(1)]]} />
  </>;
}

function Details({ id, user }) {
  const [params, setParams] = useSearchParams();
  const queryPayment = readCheckoutReturn(params);
  const pendingPayment = Boolean(queryPayment);
  const queryKey = queryPayment ? `${queryPayment.mode}:${queryPayment.sessionId ?? ""}` : "";
  const [observedQuery, setObservedQuery] = useState(queryKey);
  const [payment, setPayment] = useState(queryPayment);
  if (observedQuery !== queryKey) {
    setObservedQuery(queryKey);
    if (queryPayment && (payment?.mode !== queryPayment.mode || (queryPayment.sessionId && payment?.sessionId !== queryPayment.sessionId))) {
      setPayment(queryPayment);
    }
  }
  const [response, setResponse] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState(() => params.get("tab") === "reviews" ? "Reviews" : "Overview");
  const [enrolling, setEnrolling] = useState(false);
  const [newlyEnrolled, setNewlyEnrolled] = useState(false);
  const enrollmentRequest = useRef(null);
  const confirmed = useRef(null);
  const buttons = useRef([]);
  const key = `${id}:${user?.id ?? "guest"}:${attempt}`;
  const result = response?.key === key ? response : null;

  useEffect(() => {
    function onPageShow(event) {
      if (event.persisted && user?.role === "student") setAttempt((value) => value + 1);
    }
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [user?.role]);

  const clearPaymentQuery = useCallback(() => {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.delete("checkout");
      next.delete("session_id");
      return next;
    }, { replace: true });
  }, [setParams]);

  useEffect(() => {
    if (user?.role !== "student") return;
    let active = true;
    function restore(isBack) {
      if (!active) return;
      const restored = takeCheckoutReturn(user.id, id, window.history.state?.key ?? "default", isBack, Boolean(queryKey));
      if (restored) setPayment(restored);
    }
    function onPageShow(event) {
      if (event.persisted) restore(true);
    }
    window.addEventListener("pageshow", onPageShow);
    queueMicrotask(() => restore(window.performance.getEntriesByType("navigation")[0]?.type === "back_forward"));
    return () => {
      active = false;
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [id, user?.id, user?.role, queryKey]);

  const confirmedPayment = useCallback((checkout) => {
    if (!checkout.enrolled) return;
    confirmed.current = checkout;
    setResponse((previous) => previous?.course ? ({ ...previous, student: checkout.student, course: { ...previous.course, enrollment_count: checkout.enrollment_count } }) : previous);
    setNewlyEnrolled(checkout.fulfilled);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    axiosClient.get(`/courses/${id}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          const checkout = confirmed.current;
          setResponse({ key, ...data, ...(checkout ? { student: checkout.student, course: { ...data.course, enrollment_count: checkout.enrollment_count } } : {}) });
        }
      })
      .catch((error) => { if (!controller.signal.aborted) setResponse({ key, error: error.response?.status || true }); });
    return () => controller.abort();
  }, [id, key]);

  useEffect(() => () => enrollmentRequest.current?.abort(), []);

  async function enroll(forcePaid = false) {
    if (enrollmentRequest.current || user?.role !== "student" || result?.student?.enrolled || (!forcePaid && !result?.course)) return;
    const paidCheckout = forcePaid || result.course.price !== 0;
    const controller = new AbortController();
    enrollmentRequest.current = controller;
    setEnrolling(true);
    try {
      if (paidCheckout) {
        const { data } = await axiosClient.post(`/student/courses/${id}/checkout`, undefined, { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (data.checkout_url) {
          const url = new URL(data.checkout_url);
          if (url.protocol !== "https:" || url.hostname !== "checkout.stripe.com") throw new Error("Invalid checkout URL.");
          rememberCheckoutReturn(user.id, id, data.checkout?.stripe_session_id, window.history.state?.key ?? "default");
          window.location.assign(url.href);
        } else {
          setParams((previous) => { const next = new URLSearchParams(previous); next.set("checkout", "pending"); return next; }, { replace: true });
          setPayment({ mode: "pending", sessionId: data.checkout?.stripe_session_id, initialCheckout: data.checkout });
        }
        return;
      }
      const { data, status } = await axiosClient.post(`/student/courses/${id}/enroll`, undefined, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setResponse((previous) => ({
        ...previous,
        student: data.student,
        course: { ...previous.course, enrollment_count: data.enrollment_count },
      }));
      setNewlyEnrolled(status === 201);
      notify.success("Successfully enrolled!");
    } catch (error) {
      if (controller.signal.aborted) return;
      const status = error.response?.status;
      if (status === 409 && !paidCheckout) {
        setParams((previous) => { const next = new URLSearchParams(previous); next.set("checkout", "pending"); return next; }, { replace: true });
        setPayment({ mode: "pending" });
        return;
      }
      const message = {
        401: "Your session has expired. Please log in again.",
        403: "Enrollment is available to student accounts only.",
        404: "This course is no longer available.",
        422: "This course requires payment.",
      }[status] || "Could not enroll. Please try again.";
      notify.error(paidCheckout ? (error.response?.data?.message || "Could not open checkout. Please try again.") : message);
    } finally {
      if (!controller.signal.aborted) {
        enrollmentRequest.current = null;
        setEnrolling(false);
      }
    }
  }

  const paymentModal = payment && <PaymentResultModal key={`${payment.mode}:${payment.sessionId ?? ""}`} course={result?.course} courseId={id} user={user} {...payment}
    onClose={() => { setPayment(null); if (payment.mode === "cancelled") clearPaymentQuery(); }} onConfirmed={confirmedPayment} onTerminal={payment.mode === "back" ? undefined : clearPaymentQuery}
    onRetry={() => { setPayment(null); if (queryKey) clearPaymentQuery(); enroll(true); }} />;

  function selectTab(event, index) {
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

  if (!result) return <><div className="page page-message" role="status">Loading course details…</div>{paymentModal}</>;
  if (result.error) return <><div className="page page-message stack" role="alert">
    <h1>{result.error === 404 ? "Course not found" : "Could not load course details"}</h1>
    {result.error !== 404 && <Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>Retry</Button>}
    <Link to="/courses">Browse courses</Link>
  </div>{paymentModal}</>;
  const { course, student, related } = result;
  const chef = course.instructor;
  const excerpt = course.description?.length > 180 ? `${course.description.slice(0, 177).trimEnd()}…` : course.description;
  return <><div className="page course-details">
    <header className="details-hero">
      <nav aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><Link to="/courses">Courses</Link><span>/</span><span aria-current="page">{course.title}</span></nav>
      <div className="details-hero__grid">
        <div className="details-hero__copy">
          <p className="details-category">{course.category.name}</p>
          <h1>{course.title}</h1>
          {excerpt && <p>{excerpt}</p>}
          <div className="details-hero__meta"><span className="details-hero__rating">★ {course.average_rating == null ? "Not rated yet" : course.average_rating.toFixed(1)} ({course.review_count} reviews)</span><span>{course.enrollment_count} students</span></div>
          <Link className="details-hero__chef" to={`/chefs/${chef.id}`}><Avatar user={chef} /><span><strong>{chef.name}</strong><small>Course instructor</small></span></Link>
          <div className="details-hero__meta"><span><Icon name="video" />{course.lessons_count} lessons</span><span><Icon name="clock" />{duration(course.duration_seconds)}</span><span><Icon name="book" />{course.recipe_count} recipes</span></div>
        </div>
        <Cover urls={[course.image_url, course.category.image_url]} alt={course.title} className="details-hero__image" />
      </div>
    </header>
    <div className="details-main">
      <div className="details-tabs" role="tablist" aria-label="Course information">
        {tabs.map((name, index) => <button key={name} ref={(element) => { buttons.current[index] = element; }} id={`details-tab-${name}`} role="tab" type="button" aria-selected={tab === name} aria-controls={`details-panel-${name}`} tabIndex={tab === name ? 0 : -1} onClick={() => setTab(name)} onKeyDown={(event) => selectTab(event, index)}>{name}</button>)}
      </div>
      <div className="details-content">
        <section className="details-panel" id={`details-panel-${tab}`} role="tabpanel" aria-labelledby={`details-tab-${tab}`} tabIndex={0}>
          {tab === "Reviews" ? <CourseReviews course={course} student={student} onSaved={(summary) => setResponse((previous) => ({ ...previous, ...summary }))} /> : <CourseContent course={course} student={student} tab={tab} />}
        </section>
        <Enrollment course={course} student={student} user={user} enrolling={enrolling} newlyEnrolled={newlyEnrolled} pendingPayment={pendingPayment} onEnroll={() => pendingPayment ? setPayment({ mode: params.get("checkout"), sessionId: params.get("session_id") }) : enroll()} />
      </div>
    </div>
    {related.length > 0 && <section className="details-related"><h2>You May Also Like</h2><div className="catalog__grid">{related.map((item) => <CourseCard key={item.id} course={item} />)}</div></section>}
  </div>{paymentModal}</>;
}

export default function CourseDetails() {
  const { id } = useParams();
  const user = useAppSelector(selectUser);
  return <Details key={`${id}:${user?.id ?? "guest"}`} id={id} user={user} />;
}
