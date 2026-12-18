import { useState } from "react";
import axiosClient from "../../api/axiosClient";
import Button from "../ui/Button";
import ReviewModal from "./ReviewModal";

export default function ReviewAction({ courseId, title, student, onChanged, size = "md" }) {
  const [current, setCurrent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function open() {
    setError("");
    if (student) {
      if (student.can_review) setCurrent(student);
      else setError("Complete this course to leave a review.");
      return;
    }
    setLoading(true);
    try {
      const { data } = await axiosClient.get(`/courses/${courseId}`);
      if (data.student.can_review) setCurrent(data.student);
      else setError("Complete this course to leave a review.");
    } catch {
      setError("Could not load your review. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return <>
    <Button size={size} variant="secondary" loading={loading} onClick={open}>
      {student?.own_review ? "Edit Review" : student ? "Write a Review" : "Rate Course"}
    </Button>
    {error && <p role="alert">{error}</p>}
    {current && <ReviewModal courseId={courseId} title={title} review={current.own_review}
      onClose={() => setCurrent(null)} onSaved={() => { setCurrent(null); onChanged?.(); }} />}
  </>;
}
