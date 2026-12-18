import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Circle, RotateCcw, XCircle } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import Button from "../../components/ui/Button";
import Loader from "../../components/ui/Loader";
import Modal from "../../components/ui/Modal";
import { quizAnswers, quizAnsweredCount } from "./quizWorkspaceState";
import "./QuizWorkspace.css";

function QuizResult({ result, title, onRetry, onExit, onNext, onFinal, review, setReview }) {
  return <main className="quiz-result">
    <section className="quiz-result__summary">
      {result.passed ? <CheckCircle2 size={44} className="quiz-result__success" aria-hidden="true" /> : <XCircle size={44} className="quiz-result__failure" aria-hidden="true" />}
      <h1>{result.passed ? "Quiz Passed!" : "Quiz Not Passed"}</h1>
      <p>{title}</p>
      <div className={`quiz-result__score${result.passed ? " quiz-result__score--passed" : ""}`} style={{ "--quiz-score": `${result.score}%` }}>
        <strong>{result.score}%</strong>
      </div>
      {result.best_score !== result.score && <p>Saved best score: {result.best_score}%</p>}
      <div className="quiz-result__stats">
        <div><strong>{result.correct_count}</strong><span>Correct</span></div>
        <div><strong>{result.incorrect_count}</strong><span>Incorrect or unanswered</span></div>
        <div><strong>{result.passing_score}%</strong><span>Passing score</span></div>
      </div>
      <p>{result.passed ? (title === "Lesson Quiz" ? "Well done! This lesson has been marked as completed." : "Well done! Your passing result has been saved.") : "Keep practicing. You can try again whenever you're ready."}</p>
      <div className="quiz-result__actions">
        {result.passed && onNext && <Button block onClick={onNext}>Continue to Next Lesson →</Button>}
        {result.passed && onFinal && <Button block onClick={onFinal}>Start Final Assessment →</Button>}
        <Button block variant={result.passed ? "secondary" : "primary"} onClick={onRetry}><RotateCcw size={16} /> Try Again</Button>
        <Button variant="secondary" block onClick={() => setReview((value) => !value)}>{review ? "Hide Answers" : "Review Answers"}</Button>
        <Button variant="ghost" block onClick={onExit}>Back to Course Content</Button>
      </div>
    </section>
    {review && <section className="quiz-review" aria-label="Review answers">
      <h2>Review Answers</h2>
      {result.review.map((question, index) => <article key={question.id}>
        <h3>{index + 1}. {question.text}</h3>
        <p className={`quiz-review__${question.status}`}>{question.status === "correct" ? "Correct" : question.status === "incorrect" ? "Incorrect" : "Unanswered"}</p>
        <p>Your answer: {question.selected_id == null ? "Not answered" : question.options[question.selected_id]}</p>
        {question.correct_id != null && <p className="quiz-review__correct">Correct answer: {question.options[question.correct_id]}</p>}
      </article>)}
    </section>}
  </main>;
}

export default function QuizWorkspace({ courseId, quiz, exitRequest, cancelExit, finishExit, onLearning, onNext, onFinal }) {
  const endpoint = `/student/courses/${courseId}/${quiz.lessonId == null ? "final-quiz" : `lessons/${quiz.lessonId}/quiz`}`;
  const title = quiz.lessonId == null ? "Final Course Quiz" : "Lesson Quiz";
  const [attempt, setAttempt] = useState(0);
  const [load, setLoad] = useState(null);
  const [answers, setAnswers] = useState({});
  const [current, setCurrent] = useState(0);
  const [questionsOpen, setQuestionsOpen] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [result, setResult] = useState(null);
  const [review, setReview] = useState(quiz.review);
  const submission = useRef(null);
  const sidebarRef = useRef(null);
  const questionListRef = useRef(null);
  const activeLoad = load?.attempt === attempt ? load : null;
  const questions = activeLoad?.data?.questions ?? [];
  const answered = quizAnsweredCount(answers);
  const question = questions[current];

  useEffect(() => {
    const controller = new AbortController();
    const path = quiz.review && attempt === 0 ? `${endpoint}/best` : endpoint;
    axiosClient.get(path, { signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return;
      if (data.result) setResult(data.result);
      setLoad({ data, attempt });
    }).catch((error) => {
      if (!controller.signal.aborted) setLoad({ error: error.response?.data?.message || "Could not load quiz.", attempt });
    });
    return () => controller.abort();
  }, [endpoint, quiz.review, attempt]);

  useEffect(() => {
    if (!question || result) return;
    function warn(event) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [question, result]);

  useEffect(() => () => submission.current?.abort(), []);

  useEffect(() => {
    const list = questionListRef.current;
    const active = list?.children[current];
    if (!list || !active || !list.clientHeight) return;
    const listBounds = list.getBoundingClientRect();
    const activeBounds = active.getBoundingClientRect();
    if (activeBounds.top < listBounds.top) list.scrollTop += activeBounds.top - listBounds.top;
    else if (activeBounds.bottom > listBounds.bottom) list.scrollTop += activeBounds.bottom - listBounds.bottom;
  }, [current, questionsOpen, activeLoad]);

  useEffect(() => {
    if (!questionsOpen) return;
    const previous = document.activeElement;
    const sidebar = sidebarRef.current;
    const mobile = window.matchMedia("(max-width: 767px)");
    const first = sidebar?.querySelector("button");
    first?.focus();
    function handleKey(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        setQuestionsOpen(false);
      }
      if (event.key === "Tab" && sidebar) {
        const buttons = [...sidebar.querySelectorAll("button:not([disabled])")];
        if (event.shiftKey && document.activeElement === buttons[0]) {
          event.preventDefault();
          buttons.at(-1)?.focus();
        } else if (!event.shiftKey && document.activeElement === buttons.at(-1)) {
          event.preventDefault();
          buttons[0]?.focus();
        }
      }
    }
    function onResize(event) {
      if (!event.matches) setQuestionsOpen(false);
    }
    document.addEventListener("keydown", handleKey);
    mobile.addEventListener("change", onResize);
    return () => {
      document.removeEventListener("keydown", handleKey);
      mobile.removeEventListener("change", onResize);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [questionsOpen]);

  function retry() {
    setAnswers({});
    setCurrent(0);
    setSubmitError("");
    setConfirmSubmit(false);
    setResult(null);
    setReview(false);
    setAttempt((value) => value + 1);
  }

  async function submit() {
    if (submission.current || !activeLoad?.data?.version) return;
    const controller = new AbortController();
    submission.current = controller;
    setSubmitting(true);
    setSubmitError("");
    try {
      const { data } = await axiosClient.post(endpoint, { version: activeLoad.data.version, answers: quizAnswers(answers) }, { signal: controller.signal });
      if (controller.signal.aborted) return;
      // Review questions in the same order shown during the attempt.
      const rows = new Map(data.result.review.map((item) => [item.id, item]));
      setResult({ ...data.result, review: questions.map((item) => rows.get(item.id)) });
      setConfirmSubmit(false);
      setQuestionsOpen(false);
      onLearning(data);
    } catch (error) {
      if (!controller.signal.aborted) {
        setConfirmSubmit(false);
        setSubmitError({
          message: error.response?.data?.message || "Submission failed. Your answers are still here. Please try again.",
          changed: error.response?.status === 409,
        });
      }
    } finally {
      if (!controller.signal.aborted) {
        submission.current = null;
        setSubmitting(false);
      }
    }
  }

  function selectQuestion(index) {
    setCurrent(index);
    setQuestionsOpen(false);
  }

  const exitModal = <Modal open={Boolean(exitRequest)} title="Exit Quiz?" onClose={cancelExit}
    footer={<><Button variant="secondary" onClick={cancelExit}>Keep Reviewing</Button><Button onClick={finishExit}>Exit Quiz</Button></>}>
    <p>{result ? "Return to course content?" : "Your unsaved answers will be lost if you leave this quiz."}</p>
  </Modal>;

  if (result) return <><QuizResult result={result} title={title} onRetry={retry} onExit={finishExit} onNext={onNext} onFinal={onFinal} review={review} setReview={setReview} />{exitModal}</>;
  if (!activeLoad || !question) return <><section className="quiz-loading" role={activeLoad?.error ? "alert" : "status"}>
    {activeLoad?.error ? <><h1>Quiz unavailable</h1><p>{activeLoad.error}</p><Button onClick={retry}>Retry</Button><Button variant="secondary" onClick={finishExit}>Back to Course Content</Button></> : <><Loader /> Loading quiz…</>}
  </section>{exitModal}</>;

  return <section className="quiz-workspace">
    <header className="quiz-workspace__heading">
      <div><p>{quiz.lessonId == null ? "Course assessment" : "Lesson assessment"}</p><h1>{title}</h1><p>{questions.length} questions · Passing score {activeLoad.data.passing_score}%</p></div>
      <div className="quiz-workspace__progress"><strong>{Math.floor(answered * 100 / questions.length)}% answered</strong><progress aria-label="Questions answered" value={answered} max={questions.length} /></div>
      <Button className="quiz-mobile-toggle" variant="secondary" aria-expanded={questionsOpen} aria-controls="quiz-questions" onClick={() => setQuestionsOpen((open) => !open)}>Questions ({answered}/{questions.length})</Button>
    </header>
    <div className="quiz-workspace__layout">
      {questionsOpen && <button className="quiz-mobile-backdrop" type="button" aria-label="Close questions" onClick={() => setQuestionsOpen(false)} />}
      <aside ref={sidebarRef} id="quiz-questions" className={`quiz-questions${questionsOpen ? " quiz-questions--open" : ""}`} aria-label="Quiz questions">
        <header><h2>Questions</h2><p>{answered}/{questions.length} answered</p><button className="quiz-mobile-close" type="button" onClick={() => setQuestionsOpen(false)} aria-label="Close questions">×</button></header>
        <ol ref={questionListRef}>{questions.map((item, index) => <li key={item.id}>
          <button type="button" aria-current={index === current ? "step" : undefined} onClick={() => selectQuestion(index)}>
            <span className="quiz-question-number">{String(index + 1).padStart(2, "0")}</span>
            <span><strong>Question {index + 1}</strong><small>{answers[item.id] != null ? "Answered" : "Unanswered"}</small></span>
            {answers[item.id] != null ? <CheckCircle2 size={17} className="quiz-answered" aria-hidden="true" /> : <Circle size={17} aria-hidden="true" />}
          </button>
        </li>)}</ol>
        <footer><Button block loading={submitting} onClick={() => { setQuestionsOpen(false); setConfirmSubmit(true); }}>Submit Quiz</Button></footer>
      </aside>
      <main className="quiz-question">
        <p className="quiz-question__position">Question {current + 1} of {questions.length}</p>
        <h2>{question.text}</h2>
        <p>Select one correct answer.</p>
        <fieldset key={question.id} disabled={submitting}>
          <legend className="sr-only">{question.text}</legend>
          {question.options.map((option, index) => <label key={option.id} className={answers[question.id] === option.id ? "quiz-option quiz-option--selected" : "quiz-option"}>
            <span className="quiz-option__letter">{String.fromCharCode(65 + index)}</span>
            <span>{option.text}</span>
            <input type="radio" name={`quiz-question-${question.id}`} checked={answers[question.id] === option.id} onChange={() => setAnswers((previous) => ({ ...previous, [question.id]: option.id }))} />
          </label>)}
        </fieldset>
        {submitError && <div role="alert" className="quiz-error"><p>{submitError.message}</p>{submitError.changed && <Button variant="secondary" onClick={retry}>Start a New Attempt</Button>}</div>}
        <footer className="quiz-question__navigation">
          <Button variant="secondary" disabled={current === 0 || submitting} onClick={() => selectQuestion(current - 1)}>← Previous</Button>
          <span className="quiz-question__page">{current + 1} / {questions.length}</span>
          {current === questions.length - 1
            ? <Button loading={submitting} onClick={() => setConfirmSubmit(true)}>Finish Quiz</Button>
            : <Button disabled={submitting} onClick={() => selectQuestion(current + 1)}>Next →</Button>}
        </footer>
      </main>
    </div>
    <Modal open={confirmSubmit} title="Submit Quiz?" onClose={() => { if (!submitting) setConfirmSubmit(false); }}
      footer={<><Button variant="secondary" disabled={submitting} onClick={() => setConfirmSubmit(false)}>Keep Reviewing</Button><Button loading={submitting} onClick={submit}>Confirm Submit</Button></>}>
      <p>{answered} answered · {questions.length - answered} unanswered</p>
      <p>Unanswered questions count as incorrect. Answers cannot be changed after submission.</p>
    </Modal>
    {exitModal}
  </section>;
}
