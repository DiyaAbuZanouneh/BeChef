import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import Button from "../../components/ui/Button";
import ChefCard from "./ChefCard";
import ChefFilters from "./ChefFilters";
import "./Courses.css";
import "./Chefs.css";

const sorts = { rating: "Highest Rated", courses: "Most Courses", students: "Most Students", newest: "Newest", name: "Name A–Z" };
const emptyChefFilters = { specialty: "", min_rating: "", published_only: "" };

export default function Chefs() {
  const [params, setParams] = useSearchParams();
  const q = (params.get("q") ?? "").trim().slice(0, 100);
  const sort = Object.hasOwn(sorts, params.get("sort")) ? params.get("sort") : "rating";
  const rawPage = params.get("page");
  const page = /^[1-9]\d{0,14}$/.test(rawPage ?? "") ? Math.min(Number(rawPage), 1000000) : 1;
  const filters = {
    specialty: (params.get("specialty") ?? "").trim().slice(0, 255),
    min_rating: ["3", "4"].includes(params.get("min_rating")) ? params.get("min_rating") : "",
    published_only: params.get("published_only") === "1" ? "1" : "",
  };
  const query = new URLSearchParams(Object.entries({ q, ...filters, sort, page }).filter(([, value]) => value)).toString();
  const [search, setSearch] = useState({ query: q, draft: q });
  const [response, setResponse] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const results = useRef(null);
  const requestKey = `${query}:${attempt}`;
  const result = response?.key === requestKey ? response : null;

  if (search.query !== q) setSearch({ query: q, draft: q });

  const update = useCallback((values, { replace = false, reset = true } = {}) => {
    const next = new URLSearchParams(params);
    if (reset) next.delete("page");
    for (const [key, value] of Object.entries(values)) {
      if (!value || (key === "sort" && value === "rating") || (key === "page" && value === 1)) next.delete(key);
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
    axiosClient.get(`/chefs?${query}`, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setResponse({ key: requestKey, ...data }); })
      .catch(() => { if (!controller.signal.aborted) setResponse({ key: requestKey, error: true }); });
    return () => controller.abort();
  }, [query, requestKey]);

  const total = result?.pagination?.total;
  const lastPage = result?.pagination?.last_page ?? 1;
  const filtered = Boolean(q || Object.values(filters).some(Boolean));
  const visiblePages = [...new Set([1, page - 1, page, page + 1, lastPage])]
    .filter((number) => number >= 1 && number <= lastPage).sort((a, b) => a - b);

  useEffect(() => {
    if (rawPage !== null && String(page) !== rawPage) update({ page }, { replace: true, reset: false });
    else if (total !== undefined && page > lastPage) update({ page: lastPage }, { replace: true, reset: false });
  }, [total, rawPage, page, lastPage, update]);

  function goToPage(next) {
    update({ page: next }, { reset: false });
    results.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
  }

  return (
    <div className="page catalog chef-directory">
      <header className="catalog__intro">
        <p>MEET OUR CULINARY EXPERTS</p>
        <h1>Learn from the people behind the flavors.</h1>
        <form className="catalog__search" role="search" onSubmit={(event) => { event.preventDefault(); update({ q: search.draft.trim() }); }}>
          <label htmlFor="chef-search" className="sr-only">Search by name or specialty</label>
          <div className="catalog__search-field">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></svg>
            <input id="chef-search" type="search" placeholder="Search by name or specialty..." maxLength={100} value={search.draft} onChange={(event) => setSearch({ query: q, draft: event.target.value })} />
          </div>
          {search.draft && <Button variant="secondary" onClick={() => { setSearch({ query: q, draft: "" }); update({ q: "" }); }}>Clear</Button>}
          <Button type="submit">Search</Button>
        </form>
      </header>
      <section ref={results} className="catalog__results" aria-label="Chef results">
        <div className="catalog__toolbar">
          <p role="status">{total === undefined ? (result?.error ? "Results unavailable" : "Loading chefs…") : `${total} ${total === 1 ? "chef" : "chefs"} found`}</p>
          <div>
            <ChefFilters values={filters} specialties={response?.specialties ?? []} onApply={update} emptyFilters={emptyChefFilters} />
            <label className="sr-only" htmlFor="chef-sort">Sort chefs</label>
            <select id="chef-sort" className="field__control" value={sort} onChange={(event) => update({ sort: event.target.value })}>
              {Object.entries(sorts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
        </div>
        {!result && <div className="catalog__grid" aria-hidden="true">{Array.from({ length: 4 }, (_, index) => <div key={index} className="chef-directory-skeleton"><div /><span /><span /><span /></div>)}</div>}
        {result?.error && <div className="catalog__state" role="alert"><p>Could not load chefs.</p><Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>Retry</Button></div>}
        {total === 0 && <div className="catalog__state"><h2>{filtered ? "No chefs match your search." : "No chefs are currently available."}</h2>{filtered && <Button variant="secondary" onClick={() => update({ q: "", ...emptyChefFilters })}>Clear Filters</Button>}</div>}
        {result?.chefs?.length > 0 && <div className="catalog__grid">{result.chefs.map((chef) => <ChefCard key={chef.id} chef={chef} />)}</div>}
        {total > 0 && lastPage > 1 && <nav className="catalog__pagination" aria-label="Chef pages">
          <Button variant="secondary" disabled={page <= 1} onClick={() => goToPage(page - 1)}>Previous</Button>
          {visiblePages.map((number, index) => <Fragment key={number}>
            {index > 0 && number - visiblePages[index - 1] > 1 && <span aria-hidden="true">…</span>}
            <Button variant={page === number ? "primary" : "secondary"} aria-current={page === number ? "page" : undefined} aria-label={`Page ${number}`} onClick={() => { if (page !== number) goToPage(number); }}>{number}</Button>
          </Fragment>)}
          <Button variant="secondary" disabled={page >= lastPage} onClick={() => goToPage(page + 1)}>Next</Button>
        </nav>}
      </section>
    </div>
  );
}
