export function quizAnsweredCount(answers) {
  return Object.values(answers).filter((value) => value != null).length;
}

export function quizAnswers(answers) {
  return Object.entries(answers)
    .filter(([, optionId]) => optionId != null)
    .map(([questionId, optionId]) => ({ question_id: Number(questionId), option_id: optionId }));
}
