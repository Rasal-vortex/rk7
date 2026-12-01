import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { motion, useScroll, useTransform } from "framer-motion";

function DeckCard({ card, index, count, progress }) {
  const y = useTransform(progress, (value) => {
    const phase = value * (count - 1);
    const local = phase - index;
    if (local < 0) return `${Math.min(5 * -local, 24)}vh`;
    if (local < 1) return `${-118 * local}vh`;
    return "-118vh";
  });
  const scale = useTransform(progress, (value) => {
    const phase = value * (count - 1);
    const local = phase - index;
    return local < 0 ? 1 - Math.min(-local * 0.04, 0.16) : 1 - Math.min(local, 1) * 0.06;
  });
  const rotate = useTransform(progress, (value) => {
    const local = value * (count - 1) - index;
    return local <= 0 ? 0 : -24 * Math.min(local, 1);
  });
  const opacity = useTransform(progress, (value) => {
    const local = value * (count - 1) - index;
    return local < 1 ? 1 : 0;
  });
  const to = card.id === "events" ? "/events" : card.id === "tools" ? "/tools" : "/construction";

  return (
    <motion.article
      className="service-deck-card"
      data-tone={index % 3 + 1}
      style={{ y, scale, rotate, opacity, zIndex: count - index }}
      aria-label={`${card.title} service`}
    >
      <div className="service-deck-copy">
        <div className="service-deck-heading">
          <span className="eyebrow">{card.eyebrow || "RK7 SERVICES"}</span>
          <span className="service-deck-index">0{index + 1}</span>
        </div>
        <h3>{card.title}</h3>
        <p className="service-deck-lede">{card.description}</p>
        <Link className="service-deck-link" to={to}>
          Explore this service <ArrowUpRight size={17} />
        </Link>
      </div>
      <div className="service-deck-image">
        <img src={card.image} alt={card.title} loading="lazy" decoding="async" />
      </div>
    </motion.article>
  );
}

export default function ScrollServiceDeck({ cards = [] }) {
  const trackRef = useRef(null);
  const count = cards.length;
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  if (!count) return null;

  return (
    <div className="service-deck-track" ref={trackRef} style={{ height: `${count * 100}svh` }}>
      <div className="service-deck-sticky">
        <div className="service-deck-stack" aria-label="RK7 services">
          {cards.map((card, index) => (
            <DeckCard key={card.id} card={card} index={index} count={count} progress={scrollYProgress} />
          ))}
        </div>
        <span className="service-deck-progress" aria-hidden="true">
          <motion.span style={{ scaleX: scrollYProgress }} />
        </span>
      </div>
    </div>
  );
}
