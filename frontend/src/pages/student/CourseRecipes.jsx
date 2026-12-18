import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpen, Clock3, ListOrdered, Printer, RotateCcw, ShoppingBasket, X } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import Button from "../../components/ui/Button";
import Loader from "../../components/ui/Loader";
import placeholder from "../../assets/home/category-placeholder.svg";
import { toggleChecklistItem } from "./recipeChecklistState";
import "./CourseRecipes.css";

function RecipeImage({ src, alt, print = false }) {
  const [failed, setFailed] = useState(false);
  if (print && (!src || failed)) return null;
  return <img src={src && !failed ? src : placeholder} alt={alt} onError={() => setFailed(true)} />;
}

function RecipeChecklist({ items, checked, setChecked, instructions = false }) {
  const title = instructions ? "Instructions" : "Ingredients";
  const List = instructions ? "ol" : "ul";

  function toggle(index) {
    setChecked((previous) => toggleChecklistItem(previous, index));
  }

  return <section className="recipe-checklist">
    <div className="recipe-checklist__heading">
      <h3>{title}</h3>
      <span aria-live="polite">{checked.length}/{items.length} {instructions ? "completed" : "ready"}</span>
    </div>
    <progress aria-label={`${title} progress`} value={checked.length} max={items.length || 1} />
    {items.length === 0 ? <p>No {title.toLowerCase()} are available.</p> : <>
      <List className="recipe-checklist__items">
        {items.map((item, index) => <li key={index}>
          <label className={checked.includes(index) ? "recipe-checklist__checked" : ""}>
            <input type="checkbox" checked={checked.includes(index)} onChange={() => toggle(index)} />
            {instructions && <span className="recipe-checklist__number">{index + 1}.</span>}
            <span>{item}</span>
          </label>
        </li>)}
      </List>
      <Button variant="ghost" disabled={!checked.length} onClick={() => setChecked([])} className="recipe-checklist__reset">
        <RotateCcw size={16} aria-hidden="true" /> {instructions ? "Reset Steps" : "Reset Checklist"}
      </Button>
    </>}
  </section>;
}

function PrintableRecipe({ recipe, courseTitle }) {
  return <article className="recipe-print">
    <header><strong>BeChef</strong><p>{courseTitle}</p><h1>{recipe.title}</h1></header>
    <RecipeImage src={recipe.image_url} alt={recipe.title} print />
    {recipe.prep_time_minutes != null && <p>Preparation time: {recipe.prep_time_minutes} min</p>}
    {recipe.description && <p>{recipe.description}</p>}
    <h2>Ingredients</h2>
    {recipe.ingredients.length ? <ul>{recipe.ingredients.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p>No ingredients are available.</p>}
    <h2>Instructions</h2>
    {recipe.steps.length ? <ol>{recipe.steps.map((item, index) => <li key={index}>{item}</li>)}</ol> : <p>No instructions are available.</p>}
  </article>;
}

function RecipeContent({ recipe }) {
  const [tab, setTab] = useState("ingredients");
  const [ingredientsChecked, setIngredientsChecked] = useState([]);
  const [stepsChecked, setStepsChecked] = useState([]);
  const tabRefs = useRef([]);

  function onTabKey(event, index) {
    let next;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") next = 1 - index;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = 1;
    else return;
    event.preventDefault();
    setTab(next === 0 ? "ingredients" : "instructions");
    tabRefs.current[next]?.focus();
  }

  return <>
    <RecipeImage src={recipe.image_url} alt={recipe.title} />
    <h2 className="recipe-drawer__name">{recipe.title}</h2>
    <div className="recipe-drawer__metadata">
      {recipe.prep_time_minutes != null && <span><Clock3 size={16} aria-hidden="true" /> {recipe.prep_time_minutes} min</span>}
      <span><ShoppingBasket size={16} aria-hidden="true" /> {recipe.ingredients.length} ingredients</span>
      <span><ListOrdered size={16} aria-hidden="true" /> {recipe.steps.length} steps</span>
    </div>
    {recipe.description && <p className="recipe-drawer__description">{recipe.description}</p>}
    <div className="recipe-drawer__tabs" role="tablist" aria-label="Recipe preparation">
      {["ingredients", "instructions"].map((name, index) => <button key={name} type="button" role="tab"
        id={`recipe-tab-${name}`} aria-controls="recipe-tab-content" aria-selected={tab === name}
        tabIndex={tab === name ? 0 : -1} ref={(element) => { tabRefs.current[index] = element; }}
        onClick={() => setTab(name)} onKeyDown={(event) => onTabKey(event, index)}>
        {name === "ingredients" ? "Ingredients" : "Instructions"}
      </button>)}
    </div>
    <div id="recipe-tab-content" role="tabpanel" aria-labelledby={`recipe-tab-${tab}`} tabIndex={0}>
      {tab === "ingredients"
        ? <RecipeChecklist items={recipe.ingredients} checked={ingredientsChecked} setChecked={setIngredientsChecked} />
        : <RecipeChecklist items={recipe.steps} checked={stepsChecked} setChecked={setStepsChecked} instructions />}
    </div>
  </>;
}

function RecipeDrawer({ course, recipeId, onClose }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const [closing, setClosing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const recipe = result?.attempt === attempt ? result.recipe : null;
  const error = result?.attempt === attempt ? result.error : null;

  useEffect(() => {
    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (closing) return;
    const controller = new AbortController();
    axiosClient.get(`/student/courses/${course.id}/recipes/${recipeId}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResult({ recipe: data.recipe, attempt });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ error: error.response?.status ?? 500, attempt });
      });
    return () => controller.abort();
  }, [course.id, recipeId, attempt, closing]);

  useEffect(() => {
    if (!closing) return;
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 200;
    const timer = window.setTimeout(onClose, delay);
    return () => window.clearTimeout(timer);
  }, [closing, onClose]);

  function close() {
    setClosing(true);
  }

  return createPortal(<>
    <dialog ref={dialogRef} className={`recipe-drawer${closing ? " recipe-drawer--closing" : ""}`} aria-labelledby="recipe-drawer-title"
      onCancel={(event) => { event.preventDefault(); close(); }}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="recipe-drawer__panel">
        <header className="recipe-drawer__header">
          <h2 id="recipe-drawer-title"><BookOpen size={20} aria-hidden="true" /> Recipe Details</h2>
          <div>
            <button type="button" className="recipe-drawer__icon" disabled={!recipe || closing} onClick={() => window.print()} aria-label="Print Recipe" title="Print Recipe"><Printer size={20} /></button>
            <button type="button" className="recipe-drawer__icon" ref={closeRef} onClick={close} aria-label="Close recipe details" title="Close"><X size={22} /></button>
          </div>
        </header>
        <div className="recipe-drawer__body">
          {recipe && <RecipeContent recipe={recipe} />}
          {!recipe && !error && <div className="recipe-drawer__message" role="status"><Loader /> Loading recipe…</div>}
          {error && <div className="recipe-drawer__message" role="alert">
            <p>{error === 403 || error === 401 ? "You do not have access to this recipe." : error === 404 ? "This recipe is no longer available." : "Could not load the recipe."}</p>
            {![401, 403, 404].includes(error) && <Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>Retry</Button>}
          </div>}
        </div>
      </div>
    </dialog>
    {recipe && <PrintableRecipe recipe={recipe} courseTitle={course.title} />}
  </>, document.body);
}

export default function CourseRecipes({ course, recipes }) {
  const [selected, setSelected] = useState(null);
  const closeDrawer = useCallback(() => setSelected(null), []);

  return <>
    <h2>Course Recipes</h2>
    {recipes.length === 0 && <p>No recipes are available yet.</p>}
    <ul className="learning-recipe-list">
      {recipes.map((recipe) => <li key={recipe.id}>
        <RecipeImage src={recipe.image_url} alt={recipe.title} />
        <div className="learning-recipe-list__copy">
          <h3>{recipe.title}</h3>
          <div className="learning-recipe-list__meta">
            {recipe.prep_time_minutes != null && <span><Clock3 size={15} aria-hidden="true" /> {recipe.prep_time_minutes} min</span>}
            <span><ShoppingBasket size={15} aria-hidden="true" /> {recipe.ingredient_count} ingredients</span>
          </div>
        </div>
        <Button size="sm" variant="ghost" onClick={() => setSelected(recipe.id)}>View Recipe →</Button>
      </li>)}
    </ul>
    {selected != null && <RecipeDrawer key={selected} course={course} recipeId={selected} onClose={closeDrawer} />}
  </>;
}
