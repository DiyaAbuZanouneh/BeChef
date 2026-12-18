import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CheckCircle2, Circle, CirclePlay, PanelLeftClose, PanelLeftOpen, Trophy } from "lucide-react";
import { useAppSelector } from "../../app/hooks";
import { selectUser } from "../../features/auth/authSelectors";
import axiosClient from "../../api/axiosClient";
import Avatar from "../../components/ui/Avatar";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import ReviewModal from "../../components/reviews/ReviewModal";
import Loader from "../../components/ui/Loader";
import placeholder from "../../assets/home/category-placeholder.svg";
import { lessonDuration, selectedLesson, youtubeEmbed } from "./coursePlayerState";
import CourseRecipes from "./CourseRecipes";
import QuizWorkspace from "./QuizWorkspace";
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

function CompletionModal({ data, open, onClose, onReview }) {
  const { course, progress } = data;
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function rateCourse() {
    setLoading(true);
    setError("");
    try {
      const { data: details } = await axiosClient.get(`/courses/${course.id}`);
      if (details.student.can_review) setReview(details.student);
      else setError("Complete this course to leave a review.");
    } catch {
      setError("Could not load your review. Please try again.");
    } finally {
      setLoading(false);
    }
  }
  return <><Modal open={open && !review} onClose={onClose} title="Congratulations!">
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
      <Button block loading={loading} onClick={rateCourse}>Rate This Course</Button>
      {error && <p role="alert">{error}</p>}
      <Button variant="secondary" block onClick={onReview}>Review Course Content</Button>
      <Link to="/courses">Back to Courses</Link>
    </div>
  </Modal>
    {open && review && <ReviewModal courseId={course.id} title={course.title} review={review.own_review}
      onClose={() => setReview(null)} onSaved={() => { setReview(null); onClose(); }} />}
  </>;
}

function LessonTabs({ lesson, index, total, course, recipes, tab, setTab, startQuiz }) {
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
      {tab === "Recipes" && <CourseRecipes course={course} recipes={recipes} />}
      {tab === "Quiz" && <>
        <h2>Lesson Quiz</h2>
        <p>Test your understanding of this lesson.</p>
        <dl className="learning-quiz-stats"><div><dt>Questions</dt><dd>{lesson.question_count}</dd></div><div><dt>Passing score</dt><dd>60%</dd></div><div><dt>Attempts</dt><dd>Unlimited</dd></div></dl>
        <p>{lesson.quiz_passed ? "Passed" : lesson.quiz_attempted ? "Not passed" : "Not attempted"}</p>
        {lesson.quiz_attempted && <p>Best score: {lesson.quiz_best_score}%</p>}
        <Button block onClick={() => startQuiz(lesson.id)}>{lesson.quiz_attempted ? "Retry Quiz" : "Start Quiz"}</Button>
        {lesson.quiz_attempted && <Button variant="secondary" block onClick={() => startQuiz(lesson.id, true)}>Review Best Attempt</Button>}
      </>}
    </div>
  </section>;
}

function Workspace({ data, user, completionOpen, closeCompletion, onLearning }) {
  const { course, lessons, recipes, progress, final_assessment: assessment } = data;
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(() => window.matchMedia("(min-width: 768px)").matches);
  const [quiz, setQuiz] = useState(null);
  const [exitRequest, setExitRequest] = useState(null);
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
  function startQuiz(lessonId = null, review = false) {
    if (lessonId != null) chooseLesson(lessons.find((item) => item.id === lessonId));
    setExitRequest(null);
    setQuiz({ lessonId, review });
  }
  function finishExit() {
    const destination = exitRequest;
    setQuiz(null);
    setExitRequest(null);
    if (destination === "home") navigate("/");
    if (destination === "course") navigate(`/courses/${course.id}`);
  }
  function nextFromQuiz() {
    const position = lessons.findIndex((item) => item.id === quiz?.lessonId);
    const next = lessons[position + 1];
    finishExit();
    if (next) chooseLesson(next);
  }
  const quizPosition = quiz ? lessons.findIndex((item) => item.id === quiz.lessonId) : -1;
  return <div className="learning">
    <header className="learning-navbar">
      {!quiz && <button className="learning-toggle" type="button" aria-label={sidebarOpen ? "Hide course content" : "Show course content"} aria-expanded={sidebarOpen} aria-controls="learning-sidebar" onClick={() => setSidebarOpen((open) => !open)}>{sidebarOpen ? <PanelLeftClose /> : <PanelLeftOpen />}</button>}
      {quiz ? <button className="learning-brand quiz-brand-button" type="button" onClick={() => setExitRequest("home")} aria-label="BeChef home"><span>Be</span>Chef</button> : <Link to="/" className="learning-brand" aria-label="BeChef home"><span>Be</span>Chef</Link>}
      <div className="learning-current"><small>Current course</small><strong>{course.title}</strong></div>
      <Progress progress={progress} />
      {quiz ? <button type="button" className="learning-exit quiz-exit-button" onClick={() => setExitRequest("content")}>Exit Quiz</button> : <Link className="learning-exit" to={`/courses/${course.id}`}>Exit Course ↗</Link>}
      <Avatar user={user} />
    </header>
    {quiz ? <QuizWorkspace key={`${quiz.lessonId ?? "final"}:${quiz.review}`} courseId={course.id} quiz={quiz}
      exitRequest={exitRequest} cancelExit={() => setExitRequest(null)} finishExit={finishExit} onLearning={onLearning}
      onNext={quizPosition >= 0 && quizPosition < lessons.length - 1 ? nextFromQuiz : null}
      onFinal={quiz.lessonId != null && assessment?.unlocked && !assessment.passed ? () => startQuiz() : null} /> : <div className={`learning-layout${sidebarOpen ? " learning-layout--open" : ""}`}>
      <aside id="learning-sidebar" className="learning-sidebar" hidden={!sidebarOpen}>
        <div className="learning-sidebar__heading"><h2>Course Content</h2><p>{progress.completed_lessons} of {progress.total_lessons} completed</p><progress aria-label="Completed lessons" value={progress.percentage} max="100" /></div>
        <ol>{lessons.map((item, position) => <li key={item.id}><button type="button" aria-current={item.id === lesson?.id ? "step" : undefined} onClick={() => chooseLesson(item)}>
          {item.completed ? <CheckCircle2 className="learning-done" size={19} aria-label="Completed" /> : item.id === lesson?.id ? <CirclePlay size={19} aria-label="Current lesson" /> : <Circle size={19} aria-label="Incomplete" />}
          <span><strong>{position + 1}. {item.title}</strong><small>{lessonDuration(item.duration_seconds)}{item.has_quiz && " · Quiz"}</small></span>
        </button></li>)}</ol>
        {assessment && <section className="learning-final-assessment">
          <h2>Final Assessment</h2>
          <p>{assessment.question_count} questions · {assessment.passing_score}% to pass</p>
          {!assessment.unlocked ? <p>Complete all lessons to unlock.</p> : <>
            {assessment.passed ? <p className="learning-done">Passed · Best score {assessment.best_score}%</p> : <p>{assessment.best_score != null ? `Best score: ${assessment.best_score}%` : "Ready to start"}</p>}
            <Button block size="sm" onClick={() => startQuiz()}>{assessment.best_score != null ? "Retry Final Quiz" : "Start Final Quiz"}</Button>
            {assessment.best_score != null && <Button block size="sm" variant="secondary" onClick={() => startQuiz(null, true)}>Review Best Attempt</Button>}
          </>}
        </section>}
      </aside>
      <main className="learning-main">
        {lesson ? <LessonWorkspace key={lesson.id} lesson={lesson} index={index} lessons={lessons} course={course} recipes={recipes} assessment={assessment} chooseLesson={chooseLesson} startQuiz={startQuiz} onLearning={onLearning} /> : <div className="learning-tab-panel"><h1>No lessons yet</h1><p>This course has no published learning content available yet.</p><Link to={`/courses/${course.id}`}>Back to Course</Link></div>}
      </main>
    </div>}
    <CompletionModal data={data} open={completionOpen} onClose={closeCompletion} onReview={() => { closeCompletion(); setQuiz(null); setExitRequest(null); }} />
  </div>;
}

function LessonWorkspace({ lesson, index, lessons, course, recipes, assessment, chooseLesson, startQuiz, onLearning }) {
  const [tab, setTab] = useState("Overview");
  const [completing, setCompleting] = useState(false);
  const [completionError, setCompletionError] = useState("");
  const completionRequest = useRef(null);
  useEffect(() => () => completionRequest.current?.abort(), []);
  const next = lessons[index + 1];
  const embed = youtubeEmbed(lesson.youtube_url);
  const needsQuiz = lesson.has_quiz && !lesson.quiz_passed;
  const action = lesson.completed ? "Next Lesson" : needsQuiz ? "Take Quiz" : next ? "Complete & Next" : assessment ? "Complete Lesson" : "Complete Course";
  async function complete() {
    if (lesson.has_quiz) {
      startQuiz(lesson.id);
      return;
    }
    if (completionRequest.current) return;
    const controller = new AbortController();
    completionRequest.current = controller;
    setCompleting(true);
    setCompletionError("");
    try {
      const { data } = await axiosClient.post(`/student/courses/${course.id}/lessons/${lesson.id}/complete`, {}, { signal: controller.signal });
      if (controller.signal.aborted) return;
      onLearning(data);
      if (next) chooseLesson(next);
    } catch (error) {
      if (!controller.signal.aborted) setCompletionError(error.response?.data?.message || "Could not complete the lesson. Please try again.");
    } finally {
      if (!controller.signal.aborted) {
        completionRequest.current = null;
        setCompleting(false);
      }
    }
  }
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
      {lesson.completed ? (next ? <Button className="learning-next" onClick={() => chooseLesson(next)}>{action} →</Button> : assessment?.unlocked && !assessment.passed ? <Button onClick={() => startQuiz()}>Start Final Quiz →</Button> : <span className="learning-done">Lesson completed</span>) :
        <Button loading={completing} onClick={complete}>{action}</Button>}
    </div>
    {completionError && <p role="alert" className="learning-unavailable">{completionError}</p>}
    <LessonTabs lesson={lesson} index={index} total={lessons.length} course={course} recipes={recipes} tab={tab} setTab={setTab} startQuiz={startQuiz} />
  </>;
}

function CoursePlayerContent({ id, user }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [completionOpen, setCompletionOpen] = useState(false);
  useEffect(() => {
    let controller;
    function loadCourse() {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      axiosClient.get(`/student/courses/${id}/learn`, { signal: request.signal })
        .then(({ data }) => {
          if (!request.signal.aborted) setResult({ data, attempt });
        })
        .catch((error) => {
          if (!request.signal.aborted) {
            setResult((previous) => previous?.data && previous.attempt === attempt
              ? previous : { error: error.response?.status ?? 500, attempt });
          }
        });
    }
    function onPageShow(event) {
      if (event.persisted) loadCourse();
    }
    loadCourse();
    window.addEventListener("pageshow", onPageShow);
    return () => {
      controller?.abort();
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [id, attempt]);

  if (!result || result.attempt !== attempt) return <div className="page-message" role="status"><Loader /> Loading course…</div>;
  if (result.error === 403) return <Navigate to={`/courses/${id}`} replace />;
  if (result.error) return <div className="page-message stack" role="alert"><h1>{result.error === 404 ? "Course unavailable" : "Could not load course"}</h1>{result.error !== 404 && <Button onClick={() => setAttempt((value) => value + 1)}>Retry</Button>}<Link to="/courses">Browse courses</Link></div>;
  function onLearning(response) {
    setResult((previous) => ({ ...previous, data: { ...previous.data, ...response.learning } }));
    if (response.became_complete) setCompletionOpen(true);
  }
  return <Workspace data={result.data} user={user} completionOpen={completionOpen} closeCompletion={() => setCompletionOpen(false)} onLearning={onLearning} />;
}

export default function CoursePlayer() {
  const { id } = useParams();
  const user = useAppSelector(selectUser);
  return <CoursePlayerContent key={`${id}:${user.id}`} id={id} user={user} />;
}
