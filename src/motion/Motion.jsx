import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";

export function Reveal({
  as = "div",
  children,
  delay = 0,
  className,
  ...props
}) {
  const reduced = useReducedMotion();
  const Element = typeof as === "string" ? motion[as] : as;
  if (reduced) {
    const StaticElement = typeof as === "string" ? as : as;
    return (
      <StaticElement className={className} {...props}>
        {children}
      </StaticElement>
    );
  }
  return (
    <Element
      className={className}
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10%" }}
      transition={{ duration: 0.8, delay, ease: [0.2, 0.8, 0.2, 1] }}
      {...props}
    >
      {children}
    </Element>
  );
}

const staggerVariants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.09, delayChildren: 0.02 },
  },
};
const itemVariants = {
  hidden: { opacity: 0, y: 32 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.2, 0.8, 0.2, 1] } },
};

export function Stagger({ as = "div", children, className, variants, initial, animate, exit, layout, transition, whileInView, viewport, ...props }) {
  const reduced = useReducedMotion();
  const Element = typeof as === "string" ? motion[as] : as;
  if (reduced) {
    const StaticElement = as;
    return <StaticElement className={className} {...props}>{children}</StaticElement>;
  }
  return (
    <Element
      className={className}
      variants={staggerVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-10%" }}
      {...props}
    >
      {children}
    </Element>
  );
}

export function StaggerItem({ as = "div", children, className, ...props }) {
  const reduced = useReducedMotion();
  const Element = typeof as === "string" ? motion[as] : as;
  if (reduced) {
    const StaticElement = as;
    const { variants, initial, animate, exit, layout, transition, whileInView, viewport, ...staticProps } = props;
    return <StaticElement className={className} {...staticProps}>{children}</StaticElement>;
  }
  return (
    <Element className={className} variants={itemVariants} {...props}>
      {children}
    </Element>
  );
}

function getAccessibleText(children) {
  return Children.toArray(children).map((child) => {
    if (typeof child === "string" || typeof child === "number") return child;
    if (!isValidElement(child)) return "";
    if (child.type === "br") return " ";
    return getAccessibleText(child.props.children);
  }).join("").replace(/\s+/g, " ").trim();
}

function splitChildren(children, keyPrefix = "word") {
  return Children.toArray(children).flatMap((child, index) => {
    if (typeof child === "string" || typeof child === "number") {
      const parts = String(child).split(/(\s+)/);
      return parts.map((part, partIndex) => {
        if (!part || /^\s+$/.test(part)) return part;
        const key = `${keyPrefix}-${index}-${partIndex}`;
        return (
          <span style={{ display: "inline-block", overflow: "hidden", verticalAlign: "bottom" }} key={key}>
            <motion.span style={{ display: "inline-block" }} variants={{
              hidden: { y: "110%" },
              visible: { y: 0, transition: { duration: 0.75, ease: [0.2, 0.8, 0.2, 1] } },
            }}>{part}</motion.span>
          </span>
        );
      });
    }
    if (!isValidElement(child)) return child;
    if (child.type === "br") return cloneElement(child, { key: `${keyPrefix}-br-${index}` });
    return cloneElement(child, {
      key: `${keyPrefix}-el-${index}`,
      children: splitChildren(child.props.children, `${keyPrefix}-${index}`),
    });
  });
}

export function SplitWords({ as = "h2", children, trigger = "view", className, ...props }) {
  const reduced = useReducedMotion();
  const Element = motion[as];
  const StaticElement = as;
  const text = getAccessibleText(children);
  if (reduced) return <StaticElement className={className} aria-label={text} {...props}>{children}</StaticElement>;
  const triggerProps = trigger === "load"
    ? { initial: "hidden", animate: "visible" }
    : { initial: "hidden", whileInView: "visible", viewport: { once: true, margin: "-10%" } };
  return (
    <Element className={className} aria-label={text} variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.075 } } }} {...triggerProps} {...props}>
      {splitChildren(children)}
    </Element>
  );
}

export function ParallaxFrame({
  children,
  className,
  hero = false,
  ...props
}) {
  const ref = useRef(null);
  const [smallScreen, setSmallScreen] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    const media = window.matchMedia("(max-width: 720px)");
    const update = () => setSmallScreen(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: hero ? ["start start", "end start"] : ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], hero ? ["0%", "6%"] : ["-8%", "8%"]);
  const scale = useTransform(scrollYProgress, [0, 1], hero ? [1, 1.08] : [1.15, 1.15]);
  if (reduced || smallScreen) return <img ref={ref} className={className} {...props} />;
  return (
    <ParallaxImage
      ref={ref}
      className={className}
      style={{ y, scale }}
      {...props}
    />
  );
}

const ParallaxImage = motion.create("img");

export function ScrollFade({ as = "div", children, targetRef, ...props }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: targetRef || ref,
    offset: ["start start", "end start"],
  });
  const opacity = useTransform(scrollYProgress, [0, 0.85], [1, 0]);
  const y = useTransform(scrollYProgress, [0, 0.85], [0, -48]);
  if (reduced) {
    const StaticElement = as;
    return <StaticElement ref={ref} {...props}>{children}</StaticElement>;
  }
  const Element = typeof as === "string" ? motion[as] : as;
  return <Element ref={ref} style={{ opacity, y }} {...props}>{children}</Element>;
}

export function ScrollShift({ as = "span", children, ...props }) {
  const ref = useRef(null);
  const [smallScreen, setSmallScreen] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    const media = window.matchMedia("(max-width: 720px)");
    const update = () => setSmallScreen(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const x = useTransform(scrollYProgress, [0, 1], [120, -120]);
  if (reduced || smallScreen) {
    const StaticElement = as;
    return <StaticElement ref={ref} {...props}>{children}</StaticElement>;
  }
  const Element = typeof as === "string" ? motion[as] : as;
  return <Element ref={ref} style={{ x }} {...props}>{children}</Element>;
}

export function InlineError({ children }) {
  const reduced = useReducedMotion();
  if (reduced) return children ? <small className="error">{children}</small> : null;
  return (
    <AnimatePresence>
      {children && (
        <motion.small
          className="error"
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -3 }}
        >
          {children}
        </motion.small>
      )}
    </AnimatePresence>
  );
}

