import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { CheckCircle2, Circle, CirclePlay, PanelLeftClose, PanelLeftOpen, Trophy } from "lucide-react";
import { useAppSelector } from "../../app/hooks";
import { selectUser } from "../../features/auth/authSelectors";
import axiosClient from "../../api/axiosClient";
import Avatar from "../../components/ui/Avatar";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import Loader from "../../components/ui/Loader";
import placeholder from "../../assets/home/category-placeholder.svg";
import { lessonDuration, selectedLesson, youtubeEmbed } from "./coursePlayerState";
import "./CoursePlayer.css";

function Progress({ progress }) {
  return <div className="learning-progress">
    <div><span>Your progress</span><strong>{progress.percentage}%</strong></div>
    <progress aria-label="Course progress" value={progress.percentage} max="100" />
  </div>;
}

function CourseImage({ src, alt = "" }) {
  return <img src={src || placeholder} alt={alt} onError={(event) => {
    if (event.currentTarget.getAttribute("src") !== placeholder) event.currentTarget.src = placeholder;
  }} />;
}

function CompletionModal({ data, open, onClose }) {
  const { course, progress } = data;
  return <Modal open={open} onClose={onClose} title="Congratulations!">
    <div className="learning-completion">
      <Trophy size={48} aria-hidden="true" />
      <p>You've successfully completed your course.</p>
      <CourseImage src={course.image_url} alt={course.title} />
      <h3>{course.title}</h3>
      <Progress progress={progress} />
      <div className="learning-completion__stats">
        <div><strong>{progress.completed_lessons}/{progress.total_lessons}</strong><span>Lessons completed</span></div>
        <div><strong>{progress.passed_quizzes}/{progress.total_quizzes}</strong><span>Quizzes passed</span></div>
      </div>
      <Link className="btn btn--primary btn--block" to={`/courses/${course.id}?tab=reviews`}>Rate This Course</Link>
      <Button variant="secondary" block onClick={onClose}>Review Course Content</Button>
      <Link to="/courses">Back to Courses</Link>
    </div>
  </Modal>;
}

function LessonTabs({ lesson, index, total, recipes, tab, setTab }) {
  const tabs = lesson.has_quiz ? ["Overview", "Recipes", "Quiz"] : ["Overview", "Recipes"];
  const tabButtons = useRef([]);
  function onTabKey(event, index) {
    let next;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (index + tabs.length - 1) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    setTab(tabs[next]);
    tabButtons.current[next]?.focus();
  }
  return <section className="learning-tabs">
    <div role="tablist" aria-label="Lesson content">
      {tabs.map((name, index) => <button key={name} type="button" role="tab" id={`learning-tab-${name}`} aria-controls="learning-tab-panel" aria-selected={tab === name} tabIndex={tab === name ? 0 : -1} ref={(element) => { tabButtons.current[index] = element; }} onKeyDown={(event) => onTabKey(event, index)} onClick={() => setTab(name)}>{name}</button>)}
    </div>
    <div id="learning-tab-panel" role="tabpanel" aria-labelledby={`learning-tab-${tab}`} tabIndex={0} className="learning-tab-panel">
      {tab === "Overview" && <>
        <h2>Lesson Overview</h2>
        <h3>{lesson.title}</h3>
        <p>Lesson {index + 1} of {total}</p>
        <dl><div><dt>Video duration</dt><dd>{lessonDuration(lesson.duration_seconds)}</dd></div><div><dt>Quiz</dt><dd>{lesson.has_quiz ? "Required" : "None"}</dd></div><div><dt>Completion status</dt><dd>{lesson.completed ? "Completed" : "Incomplete"}</dd></div></dl>
      </>}
      {tab === "Recipes" && <>
        <h2>Course Recipes</h2>
        {!recipes.length && <p>No recipes are available yet.</p>}
        <div className="learning-recipes">{recipes.map((recipe) => <article key={recipe.id}>
          <CourseImage src={recipe.image_url} alt={recipe.title} />
          <div><h3>{recipe.title}</h3>{recipe.prep_time_minutes != null && <p>{recipe.prep_time_minutes} min</p>}
            <Button size="sm" variant="ghost" disabled>View Recipe →</Button><small>Recipe details coming soon.</small></div>
        </article>)}</div>
      </>}
      {tab === "Quiz" && <>
        <h2>Lesson Quiz</h2>
        <p>Test your understanding of this lesson.</p>
        <dl className="learning-quiz-stats"><div><dt>Questions</dt><dd>{lesson.question_count}</dd></div><div><dt>Passing score</dt><dd>60%</dd></div><div><dt>Attempts</dt><dd>Unlimited</dd></div></dl>
        <p>{lesson.quiz_passed ? "Passed" : lesson.quiz_attempted ? "Not passed" : "Not attempted"}</p>
        <Button block disabled>{lesson.quiz_passed ? "Review Quiz" : lesson.quiz_attempted ? "Retry Quiz" : "Start Quiz"}</Button>
        <p className="text-muted">Quiz taking will be available in a later update.</p>
      </>}
    </div>
  </section>;
}

function Workspace({ data, user, completionOpen, closeCompletion }) {
  const { course, lessons, recipes, progress } = data;
  const [params, setParams] = useSearchParams();
  const [sidebarOpen, setSidebarOpen] = useState(() => window.matchMedia("(min-width: 768px)").matches);
  const lesson = selectedLesson(lessons, params.get("lesson"));
  const index = lessons.findIndex((item) => item.id === lesson?.id);
  function chooseLesson(next) {
    if (!next) return;
    setParams((previous) => {
      const updated = new URLSearchParams(previous);
      updated.set("lesson", next.id);
      return updated;
    });
  }
  return <div className="learning">
    <header className="learning-navbar">
      <button className="learning-toggle" type="button" aria-label={sidebarOpen ? "Hide course content" : "Show course content"} aria-expanded={sidebarOpen} aria-controls="learning-sidebar" onClick={() => setSidebarOpen((open) => !open)}>{sidebarOpen ? <PanelLeftClose /> : <PanelLeftOpen />}</button>
      <Link to="/" className="learning-brand" aria-label="BeChef home"><span>Be</span>Chef</Link>
      <div className="learning-current"><small>Current course</small><strong>{course.title}</strong></div>
      <Progress progress={progress} />
      <Link className="learning-exit" to={`/courses/${course.id}`}>Exit Course ↗</Link>
      <Avatar user={user} />
    </header>
    <div className={`learning-layout${sidebarOpen ? " learning-layout--open" : ""}`}>
      <aside id="learning-sidebar" className="learning-sidebar" hidden={!sidebarOpen}>
        <div className="learning-sidebar__heading"><h2>Course Content</h2><p>{progress.completed_lessons} of {progress.total_lessons} completed</p><progress aria-label="Completed lessons" value={progress.percentage} max="100" /></div>
        <ol>{lessons.map((item, position) => <li key={item.id}><button type="button" aria-current={item.id === lesson?.id ? "step" : undefined} onClick={() => chooseLesson(item)}>
          {item.completed ? <CheckCircle2 className="learning-done" size={19} aria-label="Completed" /> : item.id === lesson?.id ? <CirclePlay size={19} aria-label="Current lesson" /> : <Circle size={19} aria-label="Incomplete" />}
          <span><strong>{position + 1}. {item.title}</strong><small>{lessonDuration(item.duration_seconds)}{item.has_quiz && " · Quiz"}</small></span>
        </button></li>)}</ol>
      </aside>
      <main className="learning-main">
        {lesson ? <LessonWorkspace key={lesson.id} lesson={lesson} index={index} lessons={lessons} recipes={recipes} chooseLesson={chooseLesson} /> : <div className="learning-tab-panel"><h1>No lessons yet</h1><p>This course has no published learning content available yet.</p><Link to={`/courses/${course.id}`}>Back to Course</Link></div>}
      </main>
    </div>
    <CompletionModal data={data} open={completionOpen} onClose={closeCompletion} />
  </div>;
}

function LessonWorkspace({ lesson, index, lessons, recipes, chooseLesson }) {
  const [tab, setTab] = useState("Overview");
  const next = lessons[index + 1];
  const embed = youtubeEmbed(lesson.youtube_url);
  const needsQuiz = lesson.has_quiz && !lesson.quiz_passed;
  const action = lesson.completed ? "Next Lesson" : needsQuiz ? "Take Quiz" : next ? "Complete & Next" : "Complete Course";
  return <>
    <div className="learning-lesson-heading">
      <p>Lesson {String(index + 1).padStart(2, "0")} / {String(lessons.length).padStart(2, "0")}</p>
      <h1>{lesson.title}</h1>
    </div>
    <div className="learning-video">
      {embed ? <iframe title={`Video: ${lesson.title}`} src={embed} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : <p>Video unavailable for this lesson.</p>}
    </div>
    {embed && <a className="learning-video-fallback" href={embed.replace("www.youtube-nocookie.com/embed/", "www.youtube.com/watch?v=")} target="_blank" rel="noreferrer">Open video on YouTube ↗</a>}
    <div className="learning-lesson-meta"><span>{lessonDuration(lesson.duration_seconds)}</span><span className={lesson.completed ? "learning-done" : ""}>{lesson.completed ? "Completed" : "Incomplete"}</span></div>
    <div className="learning-actions">
      <Button variant="secondary" disabled={index === 0} onClick={() => chooseLesson(lessons[index - 1])}>Previous Lesson</Button>
      {lesson.completed ? (next ? <Button className="learning-next" onClick={() => chooseLesson(next)}>{action} →</Button> : <span className="learning-done">Lesson completed</span>) :
        <Button disabled={!needsQuiz} onClick={() => setTab("Quiz")}>{action}</Button>}
    </div>
    {!lesson.completed && !needsQuiz && <p className="learning-unavailable">Lesson completion is not available yet. You can open any lesson using Course Content.</p>}
    <LessonTabs lesson={lesson} index={index} total={lessons.length} recipes={recipes} tab={tab} setTab={setTab} />
  </>;
}

function CoursePlayerContent({ id, user }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [completionOpen, setCompletionOpen] = useState(false);
  const previousCompletion = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    axiosClient.get(`/student/courses/${id}/learn`, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (previousCompletion.current === false && data.progress.completed) setCompletionOpen(true);
        previousCompletion.current = data.progress.completed;
        setResult({ data, attempt });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ error: error.response?.status ?? 500, attempt });
      });
    return () => controller.abort();
  }, [id, attempt]);

  if (!result || result.attempt !== attempt) return <div className="page-message" role="status"><Loader /> Loading course…</div>;
  if (result.error === 403) return <Navigate to={`/courses/${id}`} replace />;
  if (result.error) return <div className="page-message stack" role="alert"><h1>{result.error === 404 ? "Course unavailable" : "Could not load course"}</h1>{result.error !== 404 && <Button onClick={() => setAttempt((value) => value + 1)}>Retry</Button>}<Link to="/courses">Browse courses</Link></div>;
  return <Workspace data={result.data} user={user} completionOpen={completionOpen} closeCompletion={() => setCompletionOpen(false)} />;
}

export default function CoursePlayer() {
  const { id } = useParams();
  const user = useAppSelector(selectUser);
  return <CoursePlayerContent key={`${id}:${user.id}`} id={id} user={user} />;
}
