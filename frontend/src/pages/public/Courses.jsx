import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import Button from "../../components/ui/Button";
import CourseCard from "./CourseCard";
import CourseFilters from "./CourseFilters";
import "./Courses.css";

const sorts = {
  newest: "Newest",
  rating: "Highest Rated",
  popular: "Most Popular",
  price_asc: "Price: Low to High",
  price_desc: "Price: High to Low",
};
const filterNames = ["min_price", "max_price", "min_rating", "chef_id"];

function positiveInteger(value) {
  return /^[1-9]\d{0,14}$/.test(value ?? "") ? value : "";
}

function price(value) {
  return /^(?:\d{1,6}(?:\.\d{1,2})?|\.\d{1,2})$/.test(value ?? "") ? value : "";
}

export default function Courses() {
  const [params, setParams] = useSearchParams();
  const q = (params.get("q") ?? "").trim().slice(0, 100);
  const category = positiveInteger(params.get("category_id"));
  const sort = Object.hasOwn(sorts, params.get("sort")) ? params.get("sort") : "newest";
  const page = Math.min(Number(positiveInteger(params.get("page"))) || 1, 1000000);
  const filters = {
    min_price: price(params.get("min_price")),
    max_price: price(params.get("max_price")),
    min_rating: ["3", "4"].includes(params.get("min_rating")) ? params.get("min_rating") : "",
    chef_id: positiveInteger(params.get("chef_id")),
  };
  if (filters.min_price && filters.max_price && Number(filters.min_price) > Number(filters.max_price)) {
    filters.max_price = "";
  }
  const query = new URLSearchParams(Object.entries({ q, category_id: category, ...filters, sort, page })
    .filter(([, value]) => value)).toString();
  const [search, setSearch] = useState({ query: q, draft: q });
  const [response, setResponse] = useState(null);
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [chefs, setChefs] = useState([]);
  const [optionsError, setOptionsError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const results = useRef(null);
  const requestKey = `${query}:${attempt}`;
  const result = response?.key === requestKey ? response : null;

  if (search.query !== q) setSearch({ query: q, draft: q });

  const update = useCallback((values, { replace = false, reset = true } = {}) => {
    const next = new URLSearchParams(params);
    if (reset) next.delete("page");
    for (const [key, value] of Object.entries(values)) {
      if (!value || (key === "sort" && value === "newest") || (key === "page" && value === 1)) next.delete(key);
      else next.set(key, value);
    }
    if (next.toString() !== params.toString()) setParams(next, { replace });
  }, [params, setParams]);

  useEffect(() => {
    const term = search.draft.trim();
    if (term === q) return;
    const timer = window.setTimeout(() => update({ q: term }), 400);
    return () => window.clearTimeout(timer);
  }, [search.draft, q, update]);

  useEffect(() => {
    const controller = new AbortController();
    axiosClient.get(`/courses?${query}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResponse({ key: requestKey, ...data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResponse({ key: requestKey, error: true });
      });
    return () => controller.abort();
  }, [query, requestKey]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.allSettled([
      axiosClient.get("/categories", { signal: controller.signal }),
      axiosClient.get("/courses/chefs", { signal: controller.signal }),
    ]).then(([categories, approvedChefs]) => {
      if (controller.signal.aborted) return;
      if (categories.status === "fulfilled") setCategoryOptions(categories.value.data.categories);
      if (approvedChefs.status === "fulfilled") setChefs(approvedChefs.value.data.chefs);
      setOptionsError(categories.status === "rejected" || approvedChefs.status === "rejected");
    });
    return () => controller.abort();
  }, [attempt]);

  const total = result?.pagination?.total;
  const lastPage = result?.pagination?.last_page ?? 1;
  const filtered = Boolean(q || category || filterNames.some((name) => filters[name]));
  const visiblePages = [...new Set([1, page - 1, page, page + 1, lastPage])]
    .filter((number) => number >= 1 && number <= lastPage).sort((a, b) => a - b);

  useEffect(() => {
    if (total > 0 && page > lastPage) update({ page: lastPage }, { replace: true, reset: false });
  }, [total, page, lastPage, update]);

  function goToPage(next) {
    update({ page: next }, { reset: false });
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    results.current?.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth", block: "start" });
  }

  return (
    <div className="page catalog">
      <header className="catalog__intro">
        <p>EXPLORE &amp; LEARN</p>
        <h1>Find your next culinary adventure.</h1>
        <form className="catalog__search" role="search" onSubmit={(event) => {
          event.preventDefault();
          update({ q: search.draft.trim() });
        }}>
          <label htmlFor="catalog-search" className="sr-only">Search courses by title or chef</label>
          <div className="catalog__search-field">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
            <input id="catalog-search" type="search" placeholder="What do you want to learn?" maxLength={100} value={search.draft}
              onChange={(event) => setSearch({ query: q, draft: event.target.value })} />
          </div>
          {search.draft && <Button variant="secondary" onClick={() => { setSearch({ query: q, draft: "" }); update({ q: "" }); }}>Clear</Button>}
          <Button type="submit">Search</Button>
        </form>
      </header>

      <nav className="catalog__categories" aria-label="Course categories">
        {[{ id: "", name: "All Courses" }, ...categoryOptions].map(({ id, name }) => {
          const next = new URLSearchParams(params);
          next.delete("page");
          if (id) next.set("category_id", id);
          else next.delete("category_id");
          return <Link key={id} to={`/courses?${next}`} aria-current={String(id) === category ? "true" : undefined}>{name}</Link>;
        })}
      </nav>

      {optionsError && <p className="catalog__options-error" role="status">Some filter options could not load. <Button size="sm" variant="secondary" onClick={() => setAttempt((value) => value + 1)}>Retry filters</Button></p>}

      <section ref={results} className="catalog__results" aria-label="Course results">
        <div className="catalog__toolbar">
          <p role="status">{total === undefined ? (result?.error ? "Results unavailable" : "Loading courses…") : `${total} ${total === 1 ? "course" : "courses"} found`}</p>
          <div>
            <CourseFilters values={filters} chefs={chefs} unavailable={optionsError} onApply={update} />
            <label className="sr-only" htmlFor="catalog-sort">Sort courses</label>
            <select id="catalog-sort" className="field__control" value={sort} onChange={(event) => update({ sort: event.target.value })}>
              {Object.entries(sorts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
        </div>

        {!result && <div className="catalog__grid" aria-hidden="true">{Array.from({ length: 4 }, (_, index) => <div key={index} className="catalog__skeleton" />)}</div>}
        {result?.error && <div className="catalog__state" role="alert"><p>Could not load courses.</p><Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>Retry</Button></div>}
        {total === 0 && (
          <div className="catalog__state">
            <h2>{filtered ? "No matching courses" : "No courses are available yet"}</h2>
            {filtered && <Button variant="secondary" onClick={() => update({ q: "", category_id: "", min_price: "", max_price: "", min_rating: "", chef_id: "" })}>Clear search and filters</Button>}
          </div>
        )}
        {result?.courses?.length > 0 && <div className="catalog__grid">{result.courses.map((course) => <CourseCard key={course.id} course={course} />)}</div>}

        {total > 0 && lastPage > 1 && (
          <nav className="catalog__pagination" aria-label="Course pages">
            <Button variant="secondary" disabled={page <= 1} onClick={() => goToPage(page - 1)}>Previous</Button>
            {visiblePages.map((number, index) => (
              <Fragment key={number}>
                {index > 0 && number - visiblePages[index - 1] > 1 && <span aria-hidden="true">…</span>}
                <Button variant={page === number ? "primary" : "secondary"} aria-current={page === number ? "page" : undefined}
                  aria-label={`Page ${number}`} onClick={() => { if (page !== number) goToPage(number); }}>{number}</Button>
              </Fragment>
            ))}
            <Button variant="secondary" disabled={page >= lastPage} onClick={() => goToPage(page + 1)}>Next</Button>
          </nav>
        )}
      </section>
    </div>
  );
}
