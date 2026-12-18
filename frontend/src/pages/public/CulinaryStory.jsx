import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppSelector } from "../../app/hooks";
import discover from "../../assets/home/story/discover.jpg";
import learn from "../../assets/home/story/learn.jpg";
import practice from "../../assets/home/story/practice.jpg";
import achieve from "../../assets/home/story/achieve.jpg";
import Button from "../../components/ui/Button";
import { selectIsAuthenticated } from "../../features/auth/authSelectors";
import "./CulinaryStory.css";

const steps = [
  { title: "Discover", description: "Find the perfect cooking course.", image: discover, alt: "Cookbook beside tomatoes, lemon, and fresh cooking ingredients" },
  { title: "Learn", description: "Learn from professional chefs.", image: learn, alt: "Chef demonstrating a cooking technique to a class" },
  { title: "Practice", description: "Turn knowledge into real skills.", image: practice, alt: "Hands preparing fresh pasta on a flour-dusted work surface" },
  { title: "Achieve", description: "Track progress and earn badges.", image: achieve, alt: "Finished pasta dish plated and ready to serve" },
];

export default function CulinaryStory() {
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const navigate = useNavigate();
  const section = useRef(null);
  const [entered, setEntered] = useState(false);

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
    <section ref={section} id="how-it-works" className="home-section culinary-story" aria-labelledby="culinary-story-title">
      <div className="culinary-story__inner">
        <header className="culinary-story__header">
          <p className="culinary-story__label">YOUR LEARNING JOURNEY</p>
          <h2 id="culinary-story-title">Every great chef starts somewhere.</h2>
          <p>Four simple steps to transform your passion into skills.</p>
        </header>

        <ol className="culinary-story__steps" data-entered={entered} role="list">
          {steps.map(({ title, description, image, alt }, index) => (
            <li className="culinary-story__step" key={title}>
              <div className="culinary-story__photo">
                <img src={image} alt={alt} width="750" height="1000" loading="lazy" />
              </div>
              <p className="culinary-story__number" aria-hidden="true">0{index + 1}</p>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ol>

        <Button onClick={() => navigate(isAuthenticated ? "/courses" : "/register")}>
          Start Learning Today <span aria-hidden="true">→</span>
        </Button>
      </div>
    </section>
  );
}
