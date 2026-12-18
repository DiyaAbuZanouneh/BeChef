import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import Avatar from "../../components/ui/Avatar";
import Loader from "../../components/ui/Loader";
import "./MeetOurChefs.css";

function ChefPortrait({ chef }) {
  const [imageFailed, setImageFailed] = useState(false);
  const profile = `/chefs/${chef.id}`;

  return (
    <li className="meet-chefs__chef">
      <Link to={profile} className="meet-chefs__portrait" aria-label={`View ${chef.name}'s profile`} onError={() => setImageFailed(true)}>
        <Avatar user={imageFailed ? { name: chef.name } : chef} />
      </Link>
      <div className="meet-chefs__details">
        <h3 title={chef.name}>{chef.name}</h3>
        <p title={chef.specialty || undefined}>{chef.specialty}</p>
        <Link to={profile} aria-label={`View profile for ${chef.name}`}>
          View Profile <span aria-hidden="true">→</span>
        </Link>
      </div>
    </li>
  );
}

export default function MeetOurChefs() {
  const [chefs, setChefs] = useState([]);
  const [status, setStatus] = useState("loading");
  const [entered, setEntered] = useState(false);
  const section = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    axiosClient.get("/chefs/featured", { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setChefs(data.chefs);
        setStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("error");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < 0.15) return;
      setEntered(true);
      observer.disconnect();
    }, { threshold: 0.15 });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);

  const gallery = chefs.length === 3 ? [chefs[1], chefs[0], chefs[2]] : chefs;

  return (
    <section ref={section} id="meet-our-chefs" className="home-section meet-chefs" aria-labelledby="meet-chefs-title">
      <div className="meet-chefs__inner">
        <header className="meet-chefs__header">
          <div>
            <p className="meet-chefs__label">OUR CULINARY EXPERTS</p>
            <h2 id="meet-chefs-title">Behind every great dish is a great chef.</h2>
            <p className="meet-chefs__description">Discover the people who bring cooking to life.</p>
          </div>
          <Link to="/chefs" className="meet-chefs__all">All Chefs <span aria-hidden="true">→</span></Link>
        </header>

        {gallery.length ? (
          <ul className="meet-chefs__gallery" data-count={gallery.length} data-entered={entered}>
            {gallery.map((chef) => <ChefPortrait key={chef.id} chef={chef} />)}
          </ul>
        ) : (
          <div className="meet-chefs__status" role="status">
            {status === "loading" && <Loader label="Loading chefs…" />}
            {status === "ready" && "No chefs are available yet."}
            {status === "error" && "Could not load our chefs."}
          </div>
        )}
      </div>
    </section>
  );
}
