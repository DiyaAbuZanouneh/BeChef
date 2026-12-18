import { useRef, useState } from "react";
import Button from "../../components/ui/Button";
import FormInput from "../../components/ui/FormInput";

export default function ChefFilters({ values, specialties, onApply, emptyFilters }) {
  const dialog = useRef(null);
  const [draft, setDraft] = useState(values);
  const active = Object.values(values).filter(Boolean).length;

  function open(event) {
    const { bottom, left } = event.currentTarget.getBoundingClientRect();
    dialog.current.style.setProperty("--catalog-filter-top", `${bottom + 8}px`);
    dialog.current.style.setProperty("--catalog-filter-left", `${left}px`);
    setDraft(values);
    dialog.current.showModal();
  }

  function apply(values) {
    onApply(values);
    dialog.current.close();
  }

  return <>
    <Button variant="secondary" aria-haspopup="dialog" onClick={open}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M3 6h7m4 0h7M3 12h12m4 0h2M3 18h3m4 0h11M10 3v6m9 0v6M6 15v6" /></svg>
      Filters{active ? ` (${active})` : ""}
    </Button>
    <dialog ref={dialog} className="catalog-filters chef-directory-filters" aria-labelledby="chef-filter-title" onClick={(event) => {
      if (event.target === event.currentTarget) dialog.current.close();
    }}>
      <form onSubmit={(event) => { event.preventDefault(); apply(draft); }}>
        <header><h2 id="chef-filter-title">Chef filters</h2><Button variant="ghost" size="sm" aria-label="Close filters" onClick={() => dialog.current.close()}>×</Button></header>
        <FormInput as="select" label="Specialty" name="specialty" value={draft.specialty} onChange={(event) => setDraft({ ...draft, specialty: event.target.value })}>
          <option value="">All specialties</option>
          {draft.specialty && !specialties.includes(draft.specialty) && <option value={draft.specialty}>{draft.specialty}</option>}
          {specialties.map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}
        </FormInput>
        <fieldset>
          <legend>Rating</legend>
          {[["", "Any rating"], ["4", "4 stars and above"], ["3", "3 stars and above"]].map(([value, label]) => (
            <label key={value}><input type="radio" name="min_rating" value={value} checked={draft.min_rating === value} onChange={() => setDraft({ ...draft, min_rating: value })} /> {label}</label>
          ))}
        </fieldset>
        <label><input type="checkbox" checked={draft.published_only === "1"} onChange={(event) => setDraft({ ...draft, published_only: event.target.checked ? "1" : "" })} /> Only chefs with published courses</label>
        <footer><Button variant="secondary" onClick={() => apply(emptyFilters)}>Clear Filters</Button><Button type="submit">Apply Filters</Button></footer>
      </form>
    </dialog>
  </>;
}
