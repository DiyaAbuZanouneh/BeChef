import { Link } from "react-router-dom";
import "../../components/ui/Button.css";
import "./Faq.css";

const groups = [
  {
    title: "Getting started",
    items: [
      {
        q: "What is BeChef?",
        a: "BeChef is a cooking learning platform. Professional chefs publish video lessons, recipes and quizzes, and students learn at their own pace, earn badges and analyze their own dishes with AI.",
      },
      {
        q: "Do I need an account to browse?",
        a: "No. You can browse courses, chefs and this page without an account. You need a free student account to follow lessons and keep your progress.",
      },
      {
        q: "How do I create an account?",
        a: "Choose Sign up, pick Student, and fill in your name, email and a password of at least 8 characters. Students are signed in automatically after registering.",
      },
    ],
  },
  {
    title: "Courses and learning",
    items: [
      {
        q: "What does a course include?",
        a: "Each course has video lessons, step-by-step recipes and short quizzes so you can check what you have learned.",
      },
      {
        q: "Can I learn at my own pace?",
        a: "Yes. Lessons are recorded, so you can pause, repeat and come back whenever you like. Your progress is saved on your account.",
      },
      {
        q: "What are badges?",
        a: "Badges are rewards you earn as you finish lessons and reach learning milestones. You can see them on your student profile.",
      },
    ],
  },
  {
    title: "Becoming a chef",
    items: [
      {
        q: "How can I teach on BeChef?",
        a: "Register and choose Chef. Tell us your specialty, write a short bio and upload your chef certificate (PDF, JPG or PNG, up to 5 MB).",
      },
      {
        q: "Why is my chef application pending?",
        a: "Every chef is reviewed by our team before publishing. You can log in once your application is approved. If it is rejected, you will see the reason and can apply again.",
      },
      {
        q: "Is my certificate public?",
        a: "No. Your certificate is only used for verification and is visible to the BeChef admin team, not to other users.",
      },
    ],
  },
  {
    title: "AI Food Analyzer",
    items: [
      {
        q: "What does the AI Food Analyzer do?",
        a: "Upload a photo of a dish and the analyzer tells you what it is and helps you learn how to cook it yourself.",
      },
      {
        q: "Are the results always correct?",
        a: "The analyzer is a helpful guide, not a guarantee. Look-alike dishes can be confused, so use the result as a starting point and always check allergens yourself.",
      },
    ],
  },
  {
    title: "Account and support",
    items: [
      {
        q: "I forgot something about my account. Who can help?",
        a: "Send us a message from the Contact page with your account email and we will get back to you.",
      },
      {
        q: "How do I report a problem or give feedback?",
        a: "Use the Contact page. Tell us what happened and, if you can, which page you were on.",
      },
    ],
  },
];

const slug = (title) => `faq-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`;

export default function Faq() {
  return (
    <div className="faq">
      <header className="faq-hero">
        <p className="faq-label">HELP CENTER</p>
        <h1>Frequently asked questions</h1>
        <p>Quick answers about learning, teaching and the AI Food Analyzer.</p>
      </header>

      <nav className="faq-nav" aria-label="Question topics">
        {groups.map((group) => (
          <a key={group.title} href={`#${slug(group.title)}`}>{group.title}</a>
        ))}
      </nav>

      <div className="faq-body">
        {groups.map((group) => (
          <section className="faq-group" key={group.title} id={slug(group.title)} aria-labelledby={`${slug(group.title)}-title`}>
            <h2 id={`${slug(group.title)}-title`}>{group.title}</h2>
            {group.items.map(({ q, a }) => (
              <details className="faq-item" key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </section>
        ))}

        <aside className="faq-contact">
          <h2>Still have a question?</h2>
          <p>Our team is happy to help.</p>
          <Link to="/contact" className="btn btn--primary">Contact us</Link>
        </aside>
      </div>
    </div>
  );
}
