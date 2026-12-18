export function youtubeEmbed(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port) return null;
    let id;
    if (parsed.hostname === "youtu.be") {
      id = parsed.pathname.slice(1);
    } else if (["youtube.com", "www.youtube.com", "m.youtube.com", "www.youtube-nocookie.com"].includes(parsed.hostname)) {
      if (parsed.pathname === "/watch") id = parsed.searchParams.get("v");
      else id = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)$/)?.[1];
    }
    return /^[\w-]{11}$/.test(id ?? "") ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  } catch {
    return null;
  }
}

export function selectedLesson(lessons, requestedId) {
  return lessons.find((lesson) => String(lesson.id) === requestedId)
    ?? lessons.find((lesson) => !lesson.completed)
    ?? lessons[0];
}

export function lessonDuration(seconds) {
  if (seconds == null) return "Duration unavailable";
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}
