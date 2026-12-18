import { useRef, useState } from "react";
import Button from "../../components/ui/Button";
import FormInput from "../../components/ui/FormInput";

const emptyFilters = { min_price: "", max_price: "", min_rating: "", chef_id: "" };

export default function CourseFilters({ values, chefs, unavailable, onApply }) {
  const dialog = useRef(null);
  const [draft, setDraft] = useState(emptyFilters);
  const [error, setError] = useState("");
  const active = Object.values(values).filter(Boolean).length;

  function open(event) {
    const { bottom, left } = event.currentTarget.getBoundingClientRect();
    const panel = dialog.current;
    panel.style.setProperty("--catalog-filter-top", `${bottom + 8}px`);
    panel.style.setProperty("--catalog-filter-left", `${left}px`);
    setDraft(values);
    setError("");
    panel.showModal();
  }

  function change(event) {
    const { name, value } = event.target;
    setDraft((previous) => ({ ...previous, [name]: value }));
    setError("");
  }

  function apply(event) {
    event.preventDefault();
    if (draft.min_price && draft.max_price && Number(draft.min_price) > Number(draft.max_price)) {
      setError("Maximum price must be at least the minimum price.");
      return;
    }
    onApply({
      ...draft,
      min_price: draft.min_price === "" ? "" : String(Number(draft.min_price)),
      max_price: draft.max_price === "" ? "" : String(Number(draft.max_price)),
    });
    dialog.current.close();
  }

  return (
    <>
      <Button variant="secondary" aria-haspopup="dialog" onClick={open}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M3 6h7m4 0h7M3 12h12m4 0h2M3 18h3m4 0h11M10 3v6m9 0v6M6 15v6" />
        </svg>
        Filters{active ? ` (${active})` : ""}
      </Button>
      <dialog
        ref={dialog}
        className="catalog-filters"
        aria-labelledby="catalog-filter-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current.close();
        }}
      >
        <form onSubmit={apply}>
          <header>
            <h2 id="catalog-filter-title">Course filters</h2>
            <Button variant="ghost" size="sm" onClick={() => dialog.current.close()} aria-label="Close filters">×</Button>
          </header>
          <div className="catalog-filters__prices">
            <FormInput label="Minimum price" name="min_price" type="number" min="0" max="999999.99" step="0.01" value={draft.min_price} onChange={change} />
            <FormInput label="Maximum price" name="max_price" type="number" min="0" max="999999.99" step="0.01" value={draft.max_price} onChange={change} error={error} />
          </div>
          <FormInput as="select" label="Minimum rating" name="min_rating" value={draft.min_rating} onChange={change}>
            <option value="">Any rating</option>
            <option value="3">3 stars and above</option>
            <option value="4">4 stars and above</option>
          </FormInput>
          <FormInput as="select" label="Chef" name="chef_id" value={draft.chef_id} onChange={change} hint={unavailable ? "Chef options are unavailable." : undefined}>
            <option value="">All chefs</option>
            {draft.chef_id && !chefs.some((chef) => String(chef.id) === draft.chef_id) && <option value={draft.chef_id}>Selected chef</option>}
            {chefs.map((chef) => <option key={chef.id} value={chef.id}>{chef.name}</option>)}
          </FormInput>
          <footer>
            <Button variant="secondary" onClick={() => { onApply(emptyFilters); dialog.current.close(); }}>Clear Filters</Button>
            <Button type="submit">Apply Filters</Button>
          </footer>
        </form>
      </dialog>
    </>
  );
}
