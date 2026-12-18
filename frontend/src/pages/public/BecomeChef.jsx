import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAppSelector } from "../../app/hooks";
import plating from "../../assets/home/chef-story/plating.jpg";
import recording from "../../assets/home/chef-story/recording.jpg";
import teaching from "../../assets/home/chef-story/teaching.jpg";
import { selectSessionChecked, selectUserRole } from "../../features/auth/authSelectors";
import { dashboardPath, ROLES } from "../../features/auth/roles";
import "./BecomeChef.css";

const steps = [
  { title: "Create", description: "Build your own cooking courses." },
  { title: "Teach", description: "Share your skills with passionate learners." },
  { title: "Earn", description: "Earn income from your expertise." },
];

const photos = [
  { image: plating, alt: "Professional chef carefully garnishing a plated dish" },
  { image: recording, alt: "Cook preparing a dish while recording a cooking video" },
  { image: teaching, alt: "Culinary students preparing food together during a cooking class" },
];

export default function BecomeChef() {
  const role = useAppSelector(selectUserRole);
  const sessionChecked = useAppSelector(selectSessionChecked);
  const section = useRef(null);
  const [entered, setEntered] = useState(false);
  const isChef = role === ROLES.CHEF;

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < 0.15) return;
      setEntered(true);
      observer.disconnect();
    }, { threshold: 0.15 });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={section} id="become-a-chef" className="home-section become-chef" aria-labelledby="become-chef-title" data-entered={entered}>
      <div className="become-chef__inner">
        <div className="become-chef__copy">
          <p className="become-chef__label">TEACH WHAT YOU LOVE</p>
          <h2 id="become-chef-title">From your kitchen to the world.</h2>
          <p>Share your passion for cooking, inspire learners, and turn your expertise into income.</p>
          <ol className="become-chef__steps" role="list">
            {steps.map(({ title, description }, index) => (
              <li key={title}>
                <span className="become-chef__number" aria-hidden="true">0{index + 1}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ol>
          {sessionChecked && (!role || isChef) && (
            <Link className="btn btn--primary become-chef__cta" to={isChef ? dashboardPath(role) : "/register"}>
              {isChef ? "Go to Chef Dashboard" : "Become a Chef"} <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
        <div className="become-chef__gallery">
          {photos.map(({ image, alt }) => (
            <div key={image} className="become-chef__photo">
              <img src={image} alt={alt} loading="lazy" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
