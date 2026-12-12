import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useScroll, useTransform } from "framer-motion";
import {
  Link,
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Check,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  Search,
  ShieldCheck,
  Star,
  Wrench,
  X,
  Construction,
  Images,
  LogOut,
  LockKeyhole,
  Plus,
  Pencil,
  Trash2,
} from "lucide-react";
import { readData, writeData } from "./data";
import { supabase, isSupabaseConfigured } from "./lib/supabase";
import { createContentEntry, deleteContentEntry, removeContentFiles, updateContentEntry, validateImage } from "./lib/content";
import { useContentEntries } from "./lib/useContentEntries";
import SmoothScroll, { useLenisControl } from "./motion/SmoothScroll";
import GlyphPortal from "./motion/GlyphPortal";
import ScrollServiceDeck from "./motion/ScrollServiceDeck";
import Chatbot from "./chatbot/Chatbot";
import {
  ParallaxFrame,
  Reveal,
  ScrollFade,
  ScrollShift,
  SplitWords,
  Stagger,
  StaggerItem,
  InlineError,
} from "./motion/Motion";

const MotionLink = motion.create(Link);

const PHONE = "+91 97443 65509",
  WA = "919744365509",
  MAP_URL = "https://share.google/prQvXiWHuBX0UrlAg",
  MAP_EMBED_URL = "https://maps.google.com/maps?q=Manjeri-Kuttippara%20%E2%80%93%20Cherukode-Wandoor%20Road%2C%20Cherukulam%2C%20Kuttipara%2C%20Kerala%20676122&output=embed",
  ADDRESS = "Manjeri-Kuttippara – Cherukode-Wandoor Road, Cherukulam, Kuttipara, Kerala 676122";
const SHOW_CHATBOT = false;
const LanguageContext = createContext({ language: "en", t: (text) => text, toggleLanguage: () => {} });
const translations = {
  "Bringing spaces, celebrations and projects to life.": "ഇടങ്ങളും ആഘോഷങ്ങളും പദ്ധതികളും ജീവിതത്തിലേക്ക് കൊണ്ടുവരുന്നു.",
  "RK7 is a hands-on team serving our community across construction, event management and tool rentals. We bring clear communication, steady workmanship and a genuine commitment to doing things right.": "നിർമ്മാണം, ഇവന്റ് മാനേജ്മെന്റ്, ഉപകരണ വാടക എന്നീ മേഖലകളിൽ നമ്മുടെ സമൂഹത്തിന് സേവനം നൽകുന്ന പ്രവർത്തനപരിചയമുള്ള സംഘമാണ് RK7. വ്യക്തമായ ആശയവിനിമയം, വിശ്വസനീയമായ ജോലി, കാര്യങ്ങൾ ശരിയായി ചെയ്യാനുള്ള ആത്മാർത്ഥമായ പ്രതിബദ്ധത എന്നിവയാണ് ഞങ്ങളുടെ ശക്തി.",
  "Whether you’re planning a build, gathering or project, we’re here to make it happen.": "നിർമ്മാണമോ ഒത്തുചേരലോ മറ്റൊരു പദ്ധതിയോ ആസൂത്രണം ചെയ്യുകയാണെങ്കിൽ, അത് യാഥാർത്ഥ്യമാക്കാൻ ഞങ്ങൾ ഒപ്പമുണ്ട്.",
  "We take your plans personally. That means showing up, saying what we mean and paying attention to the little things that make all the difference.": "നിങ്ങളുടെ പദ്ധതികളെ ഞങ്ങൾ സ്വന്തം കാര്യമായി കാണുന്നു. സമയത്ത് എത്തുക, തുറന്ന് സംസാരിക്കുക, വലിയ മാറ്റമുണ്ടാക്കുന്ന ചെറിയ കാര്യങ്ങളിൽ ശ്രദ്ധിക്കുക—ഇവയെല്ലാം അതിന്റെ ഭാഗമാണ്.",
  "Clear answers and a real person at the other end.": "വ്യക്തമായ മറുപടികളും നിങ്ങളോട് സംസാരിക്കാൻ ഒരാളും.",
  "Thoughtful work from the first conversation to handover.": "ആദ്യ സംഭാഷണം മുതൽ കൈമാറ്റം വരെ ശ്രദ്ധയോടെ ചെയ്യുന്ന ജോലി.",
  "Local knowledge, lasting relationships and work we stand behind.": "പ്രാദേശിക പരിചയം, നിലനിൽക്കുന്ന ബന്ധങ്ങൾ, ഞങ്ങൾ അഭിമാനത്തോടെ ഏറ്റെടുക്കുന്ന ജോലി.",
  "Loading gallery photos…": "ഗാലറി ചിത്രങ്ങൾ ലോഡ് ചെയ്യുന്നു…",
  "Gallery photos will appear here when they’re added.": "ചിത്രങ്ങൾ ചേർക്കുമ്പോൾ അവ ഇവിടെ കാണാം.",
  "A local team with a simple idea: care about the outcome.": "ലളിതമായൊരു ആശയമുള്ള പ്രാദേശിക സംഘം: ഫലത്തെക്കുറിച്ച് ആത്മാർത്ഥമായി കരുതുക.",
  "RK7 Group of Companies brings together construction, event management and tool rental under one roof. We started with a belief that reliable service is personal: it comes from people who listen, keep their word and take pride in what they do.": "RK7 Group of Companies-ൽ നിർമ്മാണം, ഇവന്റ് മാനേജ്മെന്റ്, ഉപകരണ വാടക എന്നീ സേവനങ്ങൾ ഒരുമിക്കുന്നു. വിശ്വസനീയമായ സേവനം വ്യക്തിപരമായ കരുതലിൽ നിന്നാണ് വരുന്നതെന്ന് ഞങ്ങൾ വിശ്വസിക്കുന്നു—ശ്രദ്ധിച്ചു കേൾക്കുന്ന, വാക്ക് പാലിക്കുന്ന, ചെയ്യുന്ന ജോലിയിൽ അഭിമാനിക്കുന്ന ആളുകളിൽ നിന്ന്.",
  "Based in Manjeri, we work across Malappuram and beyond, helping families, businesses and community groups bring their plans to life.": "മഞ്ചേരി ആസ്ഥാനമായി മലപ്പുറത്തും അതിനപ്പുറവും കുടുംബങ്ങൾക്കും സ്ഥാപനങ്ങൾക്കും കൂട്ടായ്മകൾക്കും അവരുടെ പദ്ധതികൾ യാഥാർത്ഥ്യമാക്കാൻ ഞങ്ങൾ സഹായിക്കുന്നു.",
  "To be the team you’re glad you called.": "വിളിച്ചതിൽ സന്തോഷം തോന്നുന്ന സംഘമാകുക.",
  "We want every project and gathering to feel considered, every customer to feel heard, and every piece of work to reflect the care we put into it.": "ഓരോ പദ്ധതിയും ഒത്തുചേരലും കരുതലോടെ ഒരുക്കപ്പെടണം, ഓരോ ഉപഭോക്താവിനും പറയാനുള്ളത് കേൾക്കപ്പെടണം, ഓരോ ജോലിയിലും ഞങ്ങളുടെ ശ്രദ്ധ പ്രതിഫലിക്കണം എന്നാണ് ഞങ്ങളുടെ ആഗ്രഹം.",
  "Clear expectations, honest updates and follow-through you can count on.": "വ്യക്തമായ ധാരണകൾ, സത്യസന്ധമായ വിവരങ്ങൾ, വിശ്വസിക്കാവുന്ന തുടർനടപടികൾ.",
  "Skilled hands and practical experience, with pride in the finish.": "പ്രായോഗിക പരിചയവും പ്രാവീണ്യമുള്ള കൈകളും; മികച്ച പൂർത്തീകരണത്തിൽ അഭിമാനം.",
  "Your needs shape the plan. We make space for questions at every stage.": "നിങ്ങളുടെ ആവശ്യങ്ങളാണ് പദ്ധതിക്ക് രൂപം നൽകുന്നത്. ഓരോ ഘട്ടത്തിലും ചോദ്യങ്ങൾ ചോദിക്കാൻ ഞങ്ങൾ അവസരം നൽകുന്നു.",
  "No photos in this collection yet.": "ഈ ശേഖരത്തിൽ ഇപ്പോൾ ചിത്രങ്ങളില്ല.",
  "A project, a celebration or just a question — we’d love to hear from you.": "ഒരു പദ്ധതിയോ ആഘോഷമോ ചെറിയൊരു ചോദ്യമോ—നിങ്ങളിൽ നിന്ന് കേൾക്കാൻ ഞങ്ങൾ ആഗ്രഹിക്കുന്നു.",
  "Reliable equipment, straightforward enquiries and a local team ready to help you find the right fit.": "വിശ്വസനീയമായ ഉപകരണങ്ങളും ലളിതമായ അന്വേഷണവും; നിങ്ങൾക്ക് അനുയോജ്യമായത് കണ്ടെത്താൻ തയ്യാറുള്ള പ്രാദേശിക സംഘവും.",
  "Loading tools…": "ഉപകരണങ്ങൾ ലോഡ് ചെയ്യുന്നു…",
  "No tools are available right now.": "ഇപ്പോൾ ഉപകരണങ്ങൾ ലഭ്യമല്ല.",
  "Need help choosing the right tool?": "ശരിയായ ഉപകരണം തിരഞ്ഞെടുക്കാൻ സഹായം വേണോ?",
  "Loading photos…": "ചിത്രങ്ങൾ ലോഡ് ചെയ്യുന്നു…",
  "No event photos are available yet.": "ഇവന്റ് ചിത്രങ്ങൾ ഇനിയും ലഭ്യമല്ല.",
  "No construction photos are available yet.": "നിർമ്മാണ ചിത്രങ്ങൾ ഇനിയും ലഭ്യമല്ല.",
  "Good work starts with good people.": "നല്ല ജോലി തുടങ്ങുന്നത് നല്ല ആളുകളോടെയാണ്.",
  "Let’s build something that lasts.": "നിലനിൽക്കുന്ന എന്തെങ്കിലും നമുക്ക് ഒരുമിച്ച് നിർമ്മിക്കാം.",
  "Tell us what you’re planning.": "നിങ്ങൾ എന്താണ് ആസൂത്രണം ചെയ്യുന്നതെന്ന് പറയൂ.",
  "We’ll help you find a good way forward.": "മുന്നോട്ട് പോകാനുള്ള നല്ല വഴി കണ്ടെത്താൻ ഞങ്ങൾ സഹായിക്കും.",
};
const WHATSAPP_MESSAGES = {
  general: "Hello RK7, I have a general enquiry.",
  construction: "Hello RK7, I’m interested in your construction services.",
  events: "Hello RK7, I’m interested in your event management services.",
  tools: "Hello RK7, I’m interested in renting tools.",
};
const whatsappUrl = (service = "general") => `https://wa.me/${WA}?text=${encodeURIComponent(WHATSAPP_MESSAGES[service] || WHATSAPP_MESSAGES.general)}`;
const categoryLabel = (category) => ({ tools: "Tools", construction: "Construction", events: "Events" })[category] || category;
const HERO_COMBINED_IMAGE = "/hero-images/combined-image.png";
const heroRevealVariants = {
  hidden: { opacity: 0, y: 32 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.72, ease: [0.22, 1, 0.36, 1] } },
};
const heroTitleGroupVariants = {
  hidden: {},
  visible: { transition: { delayChildren: 0.12, staggerChildren: 0.17 } },
};
const heroSceneListVariants = {
  hidden: {},
  visible: { transition: { delayChildren: 0.08, staggerChildren: 0.28 } },
};
const heroSceneItemVariants = { hidden: {}, visible: {} };
const heroMobileSceneListVariants = { hidden: {}, visible: {} };
const heroDetailsVariants = {
  hidden: {},
  visible: { transition: { delayChildren: 1.55, staggerChildren: 0.12 } },
};
const useStore = (key) => {
  const [value, setValue] = useState(() => readData(key));
  const save = (next) => {
    setValue(next);
    writeData(key, next);
  };
  return [value, save];
};
const photo = (id, w = 1600) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=85`;

function Button({ to, children, variant = "dark", className = "", ...props }) {
  const cls = `button button-${variant} ${className}`;
  if (to && /^https?:/.test(to))
    return (
      <a href={to} className={cls} {...props}>
        {children}
      </a>
    );
  return to ? (
    <Link to={to} className={cls} {...props}>
      {children}
    </Link>
  ) : (
    <button className={cls} {...props}>
      {children}
    </button>
  );
}
function useLanguage() {
  return useContext(LanguageContext);
}
function SectionTitle({ eyebrow, title, copy, light = false }) {
  return (
    <Reveal as="div" className={`section-title ${light ? "light" : ""}`}>
      <span className="eyebrow">{eyebrow}</span>
      <SplitWords as="h2">{title}</SplitWords>
      {copy && <p>{copy}</p>}
    </Reveal>
  );
}
function Notice({ message, onClose, animated = false }) {
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClose, 3400);
    return () => clearTimeout(t);
  }, [message]);
  if (animated && !reduced) {
    return (
      <AnimatePresence>
        {message && (
          <motion.div
            className="toast"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.24 }}
          >
            <Check size={17} />
            {message}
            <button onClick={onClose}>
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    );
  }
  return message ? (
    <div className="toast">
      <Check size={17} />
      {message}
      <button onClick={onClose}>
        <X size={16} />
      </button>
    </div>
  ) : null;
}
function Header() {
  const [open, setOpen] = useState(false);
  const { language, setLanguage } = useLanguage();
  const { stop, start } = useLenisControl();
  const loc = useLocation();
  const reducedMotion = useReducedMotion();
  const links = [
    ["Home", "/"],
    ["About", "/about"],
    ["Construction", "/construction"],
    ["Events", "/events"],
    ["Rent tools", "/tools"],
    ["Gallery", "/gallery"],
  ];

  function openMenu() {
    stop();
    setOpen(true);
  }

  function closeMenu() {
    setOpen(false);
    start();
  }

  useEffect(() => {
    if (open) closeMenu();
  }, [loc.pathname, loc.search]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKeys = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
        return;
      }
      if ([" ", "ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End"].includes(event.key)) event.preventDefault();
    };
    document.addEventListener("keydown", handleKeys);
    return () => {
      document.removeEventListener("keydown", handleKeys);
    };
  }, [open]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 769px)");
    const closeOnDesktop = () => {
      if (!desktop.matches) return;
      closeMenu();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  useEffect(() => () => start(), [start]);

  return (
    <header className={`site-header${["/", "/about", "/construction", "/events", "/tools", "/gallery"].includes(loc.pathname) ? " site-header-overlay" : ""}`}>
      <Link to="/" className="brand">
        <img className="brand-logo" src="/RK7-1-Photoroom.png" alt="RK7" />
      </Link>
      <button
        type="button"
        className="mobile-menu"
        aria-label={open ? "Close navigation" : "Open navigation"}
        aria-expanded={open}
        aria-controls="rk7-mobile-primary-nav"
        onClick={open ? closeMenu : openMenu}
      >
        {open ? <X size={24} /> : <Menu size={24} />}
      </button>
      <div className="language-switch" role="group" aria-label="Select language">
        <button type="button" aria-pressed={language === "en"} onClick={() => setLanguage("en")}>EN</button>
        <button type="button" aria-pressed={language === "ml"} onClick={() => setLanguage("ml")}>മലയാളം</button>
      </div>
      {open && <button className="mobile-nav-backdrop" type="button" aria-label="Close navigation" onClick={closeMenu} />}
      <nav id="rk7-mobile-primary-nav" className={`site-header-primary-nav${open ? " nav-open" : ""}`}>
        {links.map(([label, to]) => (
          <NavLink key={to} to={to} onClick={closeMenu} className={({ isActive }) => isActive ? "active" : ""}>
            {({ isActive }) => <>{isActive && <motion.span layoutId="rk7-site-nav-active-pill" className="rk7-site-nav-active-pill" transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 440, damping: 36, mass: 0.8 }} />}<span className="rk7-site-nav-label">{label}</span></>}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}
function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="footer">
      <Stagger as="div" className="footer-top">
        <StaggerItem as="div">
          <Link to="/" className="brand footer-brand">
            <img className="brand-logo" src="/RK7-1-Photoroom.png" alt="RK7" />
          </Link>
          <p>
            {t("Good work starts with good people.")}
            <br />
            {t("Let’s build something that lasts.")}
          </p>
        </StaggerItem>
        <StaggerItem as="div">
          <span className="footer-label">Explore</span>
          <Link to="/about">Our story</Link>
          <Link to="/construction">Construction</Link>
          <Link to="/events">Event management</Link>
          <Link to="/tools">Tool rentals</Link>
          <Link to="/gallery">Selected work</Link>
        </StaggerItem>
        <StaggerItem as="div">
          <span className="footer-label">Get in touch</span>
          <a href={`tel:${PHONE}`}>{PHONE}</a>
          <a href={MAP_URL} target="_blank" rel="noreferrer">{ADDRESS}</a>
        </StaggerItem>
        <StaggerItem as="div">
          <span className="footer-label">A note from our team</span>
          <p>
            {t("Tell us what you’re planning.")}
            <br />
            {t("We’ll help you find a good way forward.")}
          </p>
          <Button to={whatsappUrl()} target="_blank" rel="noreferrer" variant="line">
            Start a conversation <ArrowRight size={15} />
          </Button>
        </StaggerItem>
      </Stagger>
      <div className="footer-bottom">
        <span>© 2026 RK7 Group of Companies.</span>
        <Link to="/admin/login" className="footer-admin-login">
          <LockKeyhole size={13} aria-hidden="true" />
          Admin login
        </Link>
      </div>
      <div className="footer-credit">
        <span>Crafted by </span>
        <a
          href="https://www.vortexglobaltechnologies.in/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Vortex Global Technologies
          <ArrowUpRight size={12} aria-hidden="true" />
        </a>
      </div>
    </footer>
  );
}
function PublicLayout() {
  const [language, setLanguage] = useState(() => {
    try {
      return localStorage.getItem("rk7-language") === "ml" ? "ml" : "en";
    } catch {
      return "en";
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("rk7-language", language);
    } catch {
      // Keep the current selection for this visit when storage is unavailable.
    }
  }, [language]);
  const languageValue = {
    language,
    setLanguage,
    t: (text) => language === "ml" ? (translations[text] || text) : text,
  };
  return (
    <LanguageContext.Provider value={languageValue}>
      <SmoothScroll>
        <Header />
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route
              path="/construction"
              element={<ServicePage id="construction" />}
            />
            <Route path="/events" element={<ServicePage id="events" />} />
            <Route path="/tools" element={<ToolsPage />} />
            <Route path="/gallery" element={<GalleryPage />} />
            {/* Temporarily hidden; keep the review page and route implementation for later. */}
            {/* <Route path="/review" element={<ReviewForm />} /> */}
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
        <Footer />
        {SHOW_CHATBOT && <Chatbot />}
      </SmoothScroll>
    </LanguageContext.Provider>
  );
}
function HomeHero({ reducedMotion }) {
  const { t } = useLanguage();
  const heroRef = useRef(null);
  const scrollProgress = useMotionValue(0);
  const imageY = useTransform(scrollProgress, [0, 1], ["-2%", "2%"]);
  const imageScale = useTransform(scrollProgress, [0, 1], [1.02, 1.055]);
  const mobileImageY = useTransform(scrollProgress, [0, 1], ["-0.5%", "0.5%"]);
  const mobileImageScale = useTransform(scrollProgress, [0, 1], [1.02, 1.04]);
  const shadeOpacity = useTransform(scrollProgress, [0, 1], [0, 0.38]);
  const detailsOpacity = useTransform(scrollProgress, [0, 0.86], [1, 0]);
  const detailsY = useTransform(scrollProgress, [0, 0.86], [0, -16]);
  const titles = [
    "We Build",
    "We Create",
    "We Equip",
  ];

  useEffect(() => {
    if (reducedMotion) return undefined;
    let frame = 0;
    const updateProgress = () => {
      frame = 0;
      const hero = heroRef.current;
      if (!hero) return;
      const documentTop = hero.getBoundingClientRect().top + window.scrollY;
      const heroHeight = Math.max(1, hero.offsetHeight);
      const progress = Math.min(1, Math.max(0, (window.scrollY - documentTop) / heroHeight));
      scrollProgress.set(progress);
    };
    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [reducedMotion, scrollProgress]);

  return (
    <section ref={heroRef} className="hero-combined" role="region" aria-label="RK7 services">
      <link rel="preload" as="image" href={HERO_COMBINED_IMAGE} fetchPriority="high" />
      <motion.img
        className="hero-combined-image"
        src={HERO_COMBINED_IMAGE}
        alt=""
        aria-hidden="true"
        loading="eager"
        decoding="async"
        fetchPriority="high"
        style={{ y: reducedMotion ? 0 : imageY, scale: reducedMotion ? 1 : imageScale }}
      />
      <motion.div className="hero-combined-mobile-bands" aria-hidden="true" style={{ y: reducedMotion ? 0 : mobileImageY, scale: reducedMotion ? 1 : mobileImageScale }}>
        {["0%", "47%", "100%"].map((position) => (
          <div key={position} className="hero-combined-mobile-band" style={{ "--hero-band-position": position, backgroundImage: `url(${HERO_COMBINED_IMAGE})` }} />
        ))}
      </motion.div>
      <div className="hero-combined-shade" aria-hidden="true" />
      <motion.div className="hero-combined-shade-deepen" aria-hidden="true" style={{ opacity: reducedMotion ? 0 : shadeOpacity }} />

      <motion.div className="hero-combined-titles" variants={reducedMotion ? heroMobileSceneListVariants : heroSceneListVariants} initial={reducedMotion ? false : "hidden"} animate="visible">
        {titles.map((scene, index) => {
          const Heading = index === 0 ? motion.h1 : motion.h2;
          return (
            <HeroSceneTitle
              key={scene}
              title={scene}
              index={index}
              Heading={Heading}
              progress={scrollProgress}
              reducedMotion={reducedMotion}
            />
          );
        })}
      </motion.div>

      <motion.div className="hero-combined-details" style={{ opacity: reducedMotion ? 1 : detailsOpacity, y: reducedMotion ? 0 : detailsY }}>
        <motion.div className="hero-combined-details-inner" variants={heroDetailsVariants} initial={reducedMotion ? false : "hidden"} animate="visible">
          <motion.p variants={heroRevealVariants}>
            {t("Bringing spaces, celebrations and projects to life.")}
          </motion.p>
          <motion.div className="hero-combined-actions" variants={heroRevealVariants}>
            <motion.a className="button button-hero-primary hero-explore-button" href="#services-section">
              <span className="hero-explore-label">Explore our services</span>
              <span className="hero-explore-fill" aria-hidden="true" />
              <span className="hero-explore-fill-copy" aria-hidden="true">Explore our services</span>
              <span className="hero-explore-icon" aria-hidden="true">
                <ArrowRight className="hero-explore-arrow-current" size={18} />
                <ArrowRight className="hero-explore-arrow-enter" size={18} />
              </span>
            </motion.a>
            <motion.a
              className="button hero-explore-button hero-contact-button"
              href={whatsappUrl()}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Contact RK7 on WhatsApp"
            >
              <span className="hero-explore-label">Contact us</span>
              <span className="hero-explore-fill" aria-hidden="true" />
              <span className="hero-explore-fill-copy" aria-hidden="true">Contact us</span>
              <span className="hero-explore-icon" aria-hidden="true">
                <ArrowRight className="hero-explore-arrow-current" size={18} />
                <ArrowRight className="hero-explore-arrow-enter" size={18} />
              </span>
            </motion.a>
          </motion.div>
        </motion.div>
      </motion.div>
    </section>
  );
}

function HeroSceneTitle({ title, index, Heading, progress, reducedMotion }) {
  const y = useTransform(progress, [0, 1], ["0px", `${-(1 + index * 0.8)}vw`]);
  const x = useTransform(progress, [0, 1], ["0px", `${(index - 1) * 1.5}vw`]);
  const opacity = useTransform(progress, [0, 0.88], [1, 0]);
  return (
    <motion.div className={`hero-combined-title hero-combined-title-${index + 1}`} variants={heroSceneItemVariants} style={{ x: reducedMotion ? 0 : x, y: reducedMotion ? 0 : y, opacity: reducedMotion ? 1 : opacity }}>
      <motion.div className="hero-combined-title-entrance" variants={heroTitleGroupVariants}>
        <Heading className="hero-combined-headline" variants={heroRevealVariants}>{title}</Heading>
      </motion.div>
    </motion.div>
  );
}

function IntroPhoto({ reducedMotion }) {
  const frameRef = useRef(null);
  const [smallScreen, setSmallScreen] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 720px)").matches);
  const { scrollYProgress } = useScroll({
    target: frameRef,
    offset: ["start end", "end start"],
  });
  const parallaxY = useTransform(scrollYProgress, [0, 1], ["-4%", "4%"]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 720px)");
    const update = () => setSmallScreen(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const revealProps = reducedMotion
    ? { initial: false, animate: "visible" }
    : { initial: "hidden", whileInView: "visible", viewport: { once: true, margin: "-10%" } };
  const wipeVariants = reducedMotion
    ? { hidden: { scaleY: 1 }, visible: { scaleY: 1, transition: { duration: 0 } } }
    : { hidden: { scaleY: 0.001 }, visible: { scaleY: 1, transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } } };

  return (
    <div ref={frameRef} className="intro-photo">
      <motion.div className="intro-photo-wipe" variants={wipeVariants} {...revealProps}>
        <motion.img
          src={photo("photo-1504307651254-35680f356dfd", 900)}
          alt="Construction team at work"
          loading="lazy"
          decoding="async"
          style={{ y: reducedMotion || smallScreen ? 0 : parallaxY, scale: reducedMotion || smallScreen ? 1 : 1.08 }}
        />
      </motion.div>
      <span>Good work. Good people.</span>
    </div>
  );
}

function Home() {
  const { t } = useLanguage();
  const reducedMotion = useReducedMotion();
  const [services] = useStore("services");
  const { entries: contentEntries, loading: workLoading, error: workError, reload: reloadWork } = useContentEntries();
  const [selectedWork, setSelectedWork] = useState(null);
  const workPhotos = contentEntries.filter((entry) => entry.category === "construction" || entry.category === "events");
  const constructionPhotos = workPhotos.filter((entry) => entry.category === "construction");
  const eventPhotos = workPhotos.filter((entry) => entry.category === "events");
  const featured = [
    ...constructionPhotos.slice(0, 2),
    ...eventPhotos.slice(0, 1),
  ];
  if (featured.length < 3) {
    featured.push(...workPhotos.filter((item) => !featured.includes(item)).slice(0, 3 - featured.length));
  }

  return (
    <>
      <HomeHero reducedMotion={reducedMotion} />
      <section className="intro section" id="intro">
        <div className="intro-copy">
          <Reveal as="span" className="eyebrow intro-eyebrow" delay={0.02}>Who we are</Reveal>
          <SplitWords as="h2">
            We believe good work should feel <em>personal.</em>
          </SplitWords>
          <Reveal as="p" delay={0.28}>
            {t("RK7 is a hands-on team serving our community across construction, event management and tool rentals. We bring clear communication, steady workmanship and a genuine commitment to doing things right.")}
          </Reveal>
          <Reveal as={MotionLink} className="text-link intro-about-link" to="/about" delay={0.4}>
            Get to know us <ArrowRight size={17} />
          </Reveal>
          <div className="intro-service-list" aria-label="Our services">
            {[
              ["01", "Construction", "/construction"],
              ["02", "Event management", "/events"],
              ["03", "Tool rentals", "/tools"],
            ].map(([number, label, path], index) => (
              <Reveal
                key={path}
                as={MotionLink}
                className="intro-service-row"
                to={path}
                delay={0.5 + index * 0.09}
              >
                <span className="intro-service-number">{number}</span>
                <span className="intro-service-name">{label}</span>
                <ArrowRight className="intro-service-arrow" size={17} />
              </Reveal>
            ))}
          </div>
        </div>
        <IntroPhoto reducedMotion={reducedMotion} />
      </section>
      <section className="services-section section" id="services-section">
        <div className="services-heading">
          <SectionTitle
            eyebrow="What we do"
            title={
              <>
                One trusted team.
                <br />
                <em>Three ways to help.</em>
              </>
            }
            copy={t("Whether you’re planning a build, gathering or project, we’re here to make it happen.")}
          />
          <span className="index-note">
            LOCAL KNOW-HOW
            <br />
            THOUGHTFUL DELIVERY
          </span>
        </div>
        <ScrollServiceDeck cards={services.filter((service) => service.published)} />
      </section>
      <section className="why-section">
        <div className="why-image">
          <ParallaxFrame
            src={photo("photo-1600585154340-be6161a56a0c", 1200)}
            alt="A finished RK7 home"
            loading="lazy"
            decoding="async"
          />
          <span className="photo-caption">MADE WITH CARE IN MALAPPURAM</span>
        </div>
        <div className="why-copy">
          <span className="eyebrow">03 / Why RK7</span>
          <SplitWords as="h2">
            Good things happen when people <em>care.</em>
          </SplitWords>
          <p>
            {t("We take your plans personally. That means showing up, saying what we mean and paying attention to the little things that make all the difference.")}
          </p>
          <Stagger as="div" className="value-list">
            <StaggerItem as="div">
              <span>01</span>
              <div>
                <h4>People you can reach</h4>
                <p>{t("Clear answers and a real person at the other end.")}</p>
              </div>
            </StaggerItem>
            <StaggerItem as="div">
              <span>02</span>
              <div>
                <h4>Care in every detail</h4>
                <p>{t("Thoughtful work from the first conversation to handover.")}</p>
              </div>
            </StaggerItem>
            <StaggerItem as="div">
              <span>03</span>
              <div>
                <h4>Rooted in our community</h4>
                <p>
                  {t("Local knowledge, lasting relationships and work we stand behind.")}
                </p>
              </div>
            </StaggerItem>
          </Stagger>
          <Link to="/about" className="text-link">
            How we work <ArrowRight size={17} />
          </Link>
        </div>
      </section>
      <section className="work-section section home-gallery-preview">
        <div className="work-heading">
          <SectionTitle
            eyebrow="OUR GALLERY"
            title={
              <>
                Our work,
                <br />
                <em>in pictures.</em>
              </>
            }
          />
          <Link className="text-link" to="/gallery">
            View gallery <ArrowRight size={17} />
          </Link>
        </div>
        {workLoading && <p className="content-state">{t("Loading gallery photos…")}</p>}
        {workError && <p className="content-state" role="alert">{workError} <button className="text-link" onClick={reloadWork}>Try again</button></p>}
        {!workLoading && !workError && !featured.length && <p className="content-state">{t("Gallery photos will appear here when they’re added.")}</p>}
        {!workLoading && !workError && featured.length > 0 && <Stagger as="div" className="work-grid">
          {featured.map((item, i) => (
            <StaggerItem
              as="button"
              type="button"
              onClick={() => setSelectedWork(item)}
              className={`work-item work-item-${i + 1}`}
              key={item.id}
              aria-label={`View ${item.category} photo${item.description ? `: ${item.description}` : ""}`}
            >
              <ParallaxFrame src={item.images[0].url} alt={`${item.category} photo`} loading="lazy" decoding="async" />
              <div>
                <span>{item.category}</span>
                {item.description && <h3>{item.description}</h3>}
              </div>
              <span className="work-arrow">
                <ArrowUpRight size={18} />
              </span>
            </StaggerItem>
          ))}
        </Stagger>}
      </section>
      <GalleryLightbox item={selectedWork} onClose={() => setSelectedWork(null)} />
      <ContactBand />
    </>
  );
}
function ContactBand({ whatsappService = "general" }) {
  return (
    <GlyphPortal
      className="rk7-contact-portal"
      word="RK7"
      fontFamily='"Manrope", Arial, sans-serif'
      fontWeight={800}
      interactive={false}
      scrollLength={2.4}
      enterLabel=""
      style={{
        "--gp-paper": "#172c40",
        "--gp-ink": "#d4e278",
        "--gp-field": "radial-gradient(circle at 18% 8%, rgba(119,190,245,.42), transparent 34%), radial-gradient(circle at 82% 20%, rgba(212,226,120,.14), transparent 28%), linear-gradient(135deg,#0877c9 0%,#1464a5 48%,#0a4a7a 100%)",
        "--gp-foreground": "#f5f5ef",
      }}
      front={
        <div className="rk7-portal-opening">
          <div>
            <span className="eyebrow">Have a plan in mind?</span>
            <h2>
              Let’s make a good
              <br />
              <em>start together.</em>
            </h2>
          </div>
        </div>
      }
    >
      <ContactPage portal whatsappService={whatsappService} />
    </GlyphPortal>
  );
}
function About() {
  const { t } = useLanguage();
  return (
    <>
      <PageHero
        eyebrow="A little about RK7"
        title={
          <>
            Good work, built
            <br />
            <em>on good relationships.</em>
          </>
        }
        image={photo("photo-1600607687939-ce8a6c25118c")}
      />
      <section className="about-story section">
        <Reveal as="div" className="eyebrow">OUR STORY</Reveal>
        <Reveal as="div" delay={0.1}>
          <SplitWords as="h2">
            A local team with a simple idea: <em>care about the outcome.</em>
          </SplitWords>
          <p>
            {t("RK7 Group of Companies brings together construction, event management and tool rental under one roof. We started with a belief that reliable service is personal: it comes from people who listen, keep their word and take pride in what they do.")}
          </p>
          <p>
            {t("Based in Manjeri, we work across Malappuram and beyond, helping families, businesses and community groups bring their plans to life.")}
          </p>
        </Reveal>
      </section>
      <section className="vision-section">
        <ParallaxFrame
          src={photo("photo-1517248135467-4c7edcad34c4", 1200)}
          alt="A beautifully prepared gathering"
          loading="lazy"
          decoding="async"
        />
        <Reveal as="div">
          <span className="eyebrow">OUR VISION</span>
          <SplitWords as="h2">To be the team you’re glad you called.</SplitWords>
          <p>
            {t("We want every project and gathering to feel considered, every customer to feel heard, and every piece of work to reflect the care we put into it.")}
          </p>
          <Button to={whatsappUrl()} target="_blank" rel="noreferrer" variant="light">
            Meet our team <ArrowRight size={16} />
          </Button>
        </Reveal>
      </section>
      <section className="about-values section">
        <SectionTitle
          eyebrow="WHAT MAKES RK7 RELIABLE"
          title="The way we work is the promise."
        />
        <Stagger as="div" className="values-grid">
          <StaggerItem as="div">
            <ShieldCheck />
            <h3>We keep our word</h3>
            <p>
              {t("Clear expectations, honest updates and follow-through you can count on.")}
            </p>
          </StaggerItem>
          <StaggerItem as="div">
            <Wrench />
            <h3>We know our craft</h3>
            <p>
              {t("Skilled hands and practical experience, with pride in the finish.")}
            </p>
          </StaggerItem>
          <StaggerItem as="div">
            <MessageCircle />
            <h3>We listen first</h3>
            <p>
              {t("Your needs shape the plan. We make space for questions at every stage.")}
            </p>
          </StaggerItem>
        </Stagger>
      </section>
      <ContactBand />
    </>
  );
}
function PageHero({ eyebrow, title, image, copy }) {
  const heroRef = useRef(null);
  return (
    <section className="page-hero" ref={heroRef}>
      <ParallaxFrame src={image} alt="" hero />
      <div className="page-hero-shade" />
      <ScrollFade targetRef={heroRef}>
        <Reveal as="span" className="eyebrow" delay={0.05}>{eyebrow}</Reveal>
        <SplitWords as="h1" trigger="view">{title}</SplitWords>
        {copy && <Reveal as="p" delay={0.2}>{copy}</Reveal>}
      </ScrollFade>
      <Reveal as="span" className="page-hero-bottom" delay={0.35}>RK7 / MANJERI, KERALA</Reveal>
    </section>
  );
}
function Modal({ title, onClose, children, animated = false, className = "" }) {
  const { stop, start } = useLenisControl();
  const reduced = useReducedMotion();
  const shouldAnimate = animated && !reduced;
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  useEffect(() => {
    if (!shouldAnimate) return undefined;
    stop();
    return start;
  }, [shouldAnimate, stop, start]);
  useEffect(() => {
    const previousFocus = document.activeElement;
    closeButtonRef.current?.focus();
    return () => {
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, []);
  const handleDialogKeyDown = (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...(dialogRef.current?.querySelectorAll("button:not(:disabled), a[href], [tabindex]:not([tabindex='-1'])") || [])];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };
  const dialogProps = {
    ref: dialogRef,
    className: `modal${className ? ` ${className}` : ""}`,
    role: "dialog",
    "aria-modal": true,
    "aria-label": title || "Photo viewer",
    tabIndex: -1,
    onKeyDown: handleDialogKeyDown,
    onClick: (event) => event.stopPropagation(),
  };
  const content = (
    <div {...dialogProps} data-lenis-prevent={shouldAnimate ? "" : undefined}>
      <button ref={closeButtonRef} className="modal-close" onClick={onClose} aria-label="Close">
        <X />
      </button>
      {title && <><span className="eyebrow">RK7 / DETAILS</span><h2>{title}</h2></>}
      {children}
    </div>
  );
  return (
    shouldAnimate ? (
      <motion.div
        className="modal-backdrop"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        <motion.div
          {...dialogProps}
          data-lenis-prevent=""
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.2 }}
        >
          <button ref={closeButtonRef} className="modal-close" onClick={onClose} aria-label="Close"><X /></button>
          {title && <><span className="eyebrow">RK7 / DETAILS</span><h2>{title}</h2></>}
          {children}
        </motion.div>
      </motion.div>
    ) : (
      <div className="modal-backdrop" onClick={onClose}>{content}</div>
    )
  );
}
function GalleryPage() {
  const { t } = useLanguage();
  const { entries: allEntries, loading, error, reload } = useContentEntries();
  const [category, setCategory] = useState("all");
  const [selected, setSelected] = useState(null);
  const cats = [
    { label: "All", value: "all" },
    { label: "Construction", value: "construction" },
    { label: "Events", value: "events" },
    { label: "Tools", value: "tools" },
  ];
  const shown = category === "all"
    ? allEntries
    : allEntries.filter((entry) => entry.category === category);
  return (
    <>
      <section className="gallery-page section" aria-labelledby="gallery-page-heading">
        <h1 id="gallery-page-heading" className="gallery-page-heading">Gallery</h1>
        <div className="gallery-filter" role="group" aria-label="Filter gallery by category">
          {cats.map(({ label, value }) => (
            <button
              key={value}
              type="button"
              className={category === value ? "active" : ""}
              aria-pressed={category === value}
              onClick={() => setCategory(value)}
            >
              {label}
            </button>
          ))}
        </div>
        {loading && <p className="content-state" role="status">{t("Loading gallery photos…")}</p>}
        {error && <p className="content-state" role="alert">{error} <button className="text-link" onClick={reload}>Try again</button></p>}
        {!loading && !error && !shown.length && <p className="content-state">{t("No photos in this collection yet.")}</p>}
        {!loading && !error && shown.length > 0 && <div className="gallery-grid">
          {shown.map((entry) => <button
            type="button"
            key={entry.id}
            className="gallery-tile"
            onClick={() => setSelected(entry)}
            aria-label={`View ${categoryLabel(entry.category)} photos${entry.description ? `: ${entry.description}` : ""}`}
          >
            <img src={entry.images[0].url} alt={`${categoryLabel(entry.category)} photo`} loading="lazy" decoding="async" onError={(event) => event.currentTarget.parentElement?.classList.add("is-unavailable")} />
            <span className="gallery-tile-fallback">Photo unavailable</span>
            <div>
              <span>{categoryLabel(entry.category)}</span>
              {entry.description && <h3>{entry.description}</h3>}
            </div>
            <span className="tile-open"><ArrowUpRight size={18} /></span>
          </button>)}
        </div>}
      </section>
      <GalleryLightbox item={selected} onClose={() => setSelected(null)} />
    </>
  );
}

function GalleryLightbox({ item, onClose }) {
  const images = item?.images || [];
  const [activeIndex, setActiveIndex] = useState(0);
  useEffect(() => setActiveIndex(0), [item?.id]);
  const step = useCallback((direction) => {
    if (images.length < 2) return;
    setActiveIndex((index) => (index + direction + images.length) % images.length);
  }, [images.length]);
  useEffect(() => {
    if (!item || images.length < 2) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "ArrowLeft") { event.preventDefault(); step(-1); }
      if (event.key === "ArrowRight") { event.preventDefault(); step(1); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [item, images.length, step]);
  const activeImage = images[activeIndex];
  return <AnimatePresence>{item && <Modal animated className="gallery-entry-lightbox" onClose={onClose}>
    <div className="gallery-entry-lightbox-content">
      <div className={`gallery-lightbox-photo${activeImage?.url ? "" : " is-unavailable"}`}>
        {activeImage?.url && <img className="modal-photo" src={activeImage.url} alt={`${categoryLabel(item.category)} photo ${activeIndex + 1}`} onError={(event) => event.currentTarget.parentElement?.classList.add("is-unavailable")} />}
        <span className="gallery-photo-fallback">Photo unavailable</span>
      </div>
      <span className="eyebrow">{categoryLabel(item.category)}</span>
      {item.description && <p>{item.description}</p>}
      {images.length > 1 && <div className="gallery-lightbox-controls">
        <button type="button" onClick={() => step(-1)} aria-label="Previous photo"><ArrowLeft size={18}/></button>
        <span aria-live="polite">{activeIndex + 1} / {images.length}</span>
        <button type="button" onClick={() => step(1)} aria-label="Next photo"><ArrowRight size={18}/></button>
      </div>}
    </div>
  </Modal>}</AnimatePresence>;
}
function ContactPage({ portal = false, whatsappService = "general" }) {
  const { t } = useLanguage();
  return (
    <>
      {!portal && <PageHero
        eyebrow="Start a conversation"
        title={
          <>
            Tell us what
            <br />
            <em>you have in mind.</em>
          </>
        }
        image={photo("photo-1486406146926-c627a92ad1ab")}
        copy={t("A project, a celebration or just a question — we’d love to hear from you.")}
      />}
      <section className={`contact-page section${portal ? " contact-portal-content" : ""}`}>
        <Reveal as="div" className="contact-details contact-details-centered">
          <span className="eyebrow">WE’RE EASY TO REACH</span>
          <h2>
            Real people.
            <br />
            <em>Good conversations.</em>
          </h2>
          <a href={`tel:${PHONE}`}>
            <Phone />
            <span>
              <small>Call our team</small>
              {PHONE}
            </span>
            <ArrowUpRight />
          </a>
          <a href={whatsappUrl(whatsappService)} target="_blank" rel="noreferrer">
            <MessageCircle />
            <span>
              <small>WhatsApp</small>Start a conversation
            </span>
            <ArrowUpRight />
          </a>
          <div className="location">
            <MapPin />
            <span>
              <small>Come say hello</small>{ADDRESS}
            </span>
          </div>
          <div className="contact-map">
            <iframe src={MAP_EMBED_URL} title="RK7 location on Google Maps" loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
            <a href={MAP_URL} target="_blank" rel="noreferrer"><MapPin size={16} /> Open this location in Google Maps <ArrowUpRight size={16} /></a>
          </div>
        </Reveal>
      </section>
    </>
  );
}
function Field({ label, value, onChange, placeholder, error, type = "text", animateError = false }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
      {animateError ? (
        <InlineError>{error}</InlineError>
      ) : error && <small className="error">{error}</small>}
    </label>
  );
}
function ReviewForm() {
  const [reviews, save] = useStore("reviews"),
    [notice, setNotice] = useState(""),
    [v, setV] = useState({ name: "", service: "", rating: 5, review: "" }),
    [error, setError] = useState("");
  function submit(e) {
    e.preventDefault();
    if (v.name.trim().length < 2 || !v.service || v.review.trim().length < 10) {
      setError("Please complete each field and write at least 10 characters.");
      return;
    }
    save([
      {
        ...v,
        id: Date.now(),
        date: new Date().toISOString().slice(0, 10),
        status: "Pending",
      },
      ...reviews,
    ]);
    setV({ name: "", service: "", rating: 5, review: "" });
    setError("");
    setNotice("Thank you. Your review has been submitted for approval.");
  }
  return (
    <>
      <PageHero
        eyebrow="Your experience matters"
        title={
          <>
            A few words from you
            <br />
            <em>go a long way.</em>
          </>
        }
        image={photo("photo-1521737711867-e3b97375f902")}
      />
      <section className="review-form-wrap section">
        <Reveal as="div">
          <span className="eyebrow">SHARE YOUR EXPERIENCE</span>
          <h2>
            We’d love to hear
            <br />
            <em>how it went.</em>
          </h2>
          <p>
            Thoughtful feedback helps our team grow and helps others find the
            right people for their plans.
          </p>
        </Reveal>
        <Reveal as="form" className="form-card" onSubmit={submit} delay={0.1}>
          <Field
            label="Your name"
            value={v.name}
            onChange={(name) => setV({ ...v, name })}
            placeholder="Name"
          />
          <label className="field">
            <span>Service you used</span>
            <select
              value={v.service}
              onChange={(e) => setV({ ...v, service: e.target.value })}
            >
              <option value="">Choose a service</option>
              {["Construction", "Event Management", "Rent Tools"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <div className="field">
            <span>Your rating</span>
            <div className="rating-select">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  onClick={() => setV({ ...v, rating: n })}
                  className={n <= v.rating ? "selected" : ""}
                  key={n}
                  aria-label={`${n} stars`}
                >
                  <Star fill="currentColor" />
                </button>
              ))}
            </div>
          </div>
          <label className="field">
            <span>Your review</span>
            <textarea
              rows="5"
              value={v.review}
              onChange={(e) => setV({ ...v, review: e.target.value })}
              placeholder="What stood out to you?"
            />
          </label>
          <InlineError>{error}</InlineError>
          <button className="button button-dark">
            Submit review <ArrowRight size={16} />
          </button>
          <p className="form-note">
            Reviews are checked by our team before being shared publicly.
          </p>
        </Reveal>
      </section>
      <Notice animated message={notice} onClose={() => setNotice("")} />
    </>
  );
}

function AdminLogin() {
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [checkingSession, setCheckingSession] = useState(Boolean(supabase));
  const nav = useNavigate();
  useEffect(() => {
    let active = true;
    async function redirectAuthorizedAdmin() {
      if (!supabase) return;
      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (session) {
          const { data: { user }, error: userError } = await supabase.auth.getUser();
          if (userError) throw userError;
          if (user?.app_metadata?.rk7_admin === true) {
            nav("/admin/tools", { replace: true });
            return;
          }
          await supabase.auth.signOut();
        }
      } catch (sessionCheckError) {
        if (active) setError(sessionCheckError?.message || "Could not verify administrator access.");
      } finally {
        if (active) setCheckingSession(false);
      }
    }
    redirectAuthorizedAdmin();
    return () => { active = false; };
  }, [nav]);
  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!supabase) { setError("Supabase is not configured. Add the project URL and publishable key."); return; }
    setLoading(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) throw signInError;
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (user?.app_metadata?.rk7_admin !== true) {
        await supabase.auth.signOut();
        throw new Error("This account does not have RK7 administrator access.");
      }
      nav("/admin/tools", { replace: true });
    } catch (signInError) {
      setError(signInError.message === "Invalid login credentials"
        ? "Email or password is incorrect. Please try again."
        : signInError.message || "Could not sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  }
  if (checkingSession) {
    return <div className="login-page"><p>Checking administrator access…</p></div>;
  }
  return (
    <div className="login-page">
      <Link to="/" className="brand">
        <img className="brand-logo" src="/RK7-1-Photoroom.png" alt="RK7" />
      </Link>
      <form className="login-card" onSubmit={submit}>
        <span className="eyebrow">RK7 / TEAM ACCESS</span>
        <h1>Welcome back.</h1>
        <p>Sign in to manage RK7 photos.</p>
        <Field
          label="Email address"
          value={email}
          onChange={setEmail}
          placeholder="Enter your admin email"
          type="email"
        />
        <Field
          label="Password"
          value={password}
          onChange={setPassword}
          placeholder="Enter your password"
          type="password"
        />
        {error && <small className="error">{error}</small>}
        <button className="button button-dark" disabled={loading || !isSupabaseConfigured}>
          {loading ? "Signing in…" : "Sign in"} {!loading && <ArrowRight size={16} />}
        </button>
      </form>
      <Link to="/" className="login-back">
        ← Back to rk7.in
      </Link>
    </div>
  );
}
const adminNav = [
  ["Tools", "/admin/tools"],
  ["Construction", "/admin/construction"],
  ["Events", "/admin/events"],
];
function AdminGuard() {
  const [auth, setAuth] = useState({ loading: true, allowed: false, error: "" });
  const [attempt, setAttempt] = useState(0);
  const verifySession = useCallback(async () => {
    if (!supabase) { setAuth({ loading: false, allowed: false, error: "Supabase is not configured." }); return; }
    setAuth({ loading: true, allowed: false, error: "" });
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session) { setAuth({ loading: false, allowed: false, error: "" }); return; }
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (user?.app_metadata?.rk7_admin === true) {
        setAuth({ loading: false, allowed: true, error: "" });
      } else {
        await supabase.auth.signOut();
        setAuth({ loading: false, allowed: false, error: "" });
      }
    } catch (error) {
      setAuth({ loading: false, allowed: false, error: error?.message || "Could not verify administrator access." });
    }
  }, []);
  useEffect(() => { verifySession(); }, [verifySession, attempt]);
  useEffect(() => {
    if (!supabase) return undefined;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) setAuth({ loading: false, allowed: false, error: "" });
      else if (["SIGNED_IN", "TOKEN_REFRESHED", "USER_UPDATED"].includes(event)) {
        const allowed = session.user?.app_metadata?.rk7_admin === true;
        setAuth({ loading: false, allowed, error: "" });
        if (!allowed) supabase.auth.signOut();
      }
    });
    return () => subscription.unsubscribe();
  }, []);
  if (auth.loading) return <div className="login-page"><p>Checking administrator access…</p></div>;
  if (auth.error) return <div className="login-page"><div className="login-card"><span className="error" role="alert">{auth.error}</span><button className="button button-dark" onClick={() => setAttempt((value) => value + 1)}>Try again</button><Link className="login-back" to="/admin/login">Sign in</Link></div></div>;
  return auth.allowed ? <Outlet /> : <Navigate to="/admin/login" replace />;
}
function AdminLayout() {
  const [logoutError, setLogoutError] = useState("");
  const nav = useNavigate();
  const reducedMotion = useReducedMotion();
  async function logout() {
    const { error } = await supabase.auth.signOut();
    if (error) { setLogoutError("Could not sign out. Please try again."); return; }
    nav("/admin/login", { replace: true });
  }
  return (
    <div className="rk7-admin-shell">
      <header className="rk7-admin-header">
        <Link to="/" className="rk7-admin-brand" aria-label="RK7 homepage">
          <img src="/RK7-1-Photoroom.png" alt="RK7" />
          <span>RK7 Admin</span>
        </Link>
        <div className="rk7-admin-header-actions">
          <Link to="/" target="_blank" rel="noreferrer">View website <ArrowUpRight size={16} /></Link>
          <button type="button" onClick={logout}><LogOut size={16} /> Logout</button>
        </div>
      </header>
      <main className="rk7-admin-main">
        <nav className="rk7-admin-tabs" aria-label="Content categories">
          {adminNav.map(([name, to]) => <NavLink key={to} to={to} end className={({ isActive }) => isActive ? "active" : ""}>{({ isActive }) => <>{isActive && <motion.span layoutId="rk7-admin-active-tab" className="rk7-admin-tab-highlight" transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 440, damping: 36, mass: 0.8 }} />}<span className="rk7-admin-tab-label">{name}</span></>}</NavLink>)}
        </nav>
        <Outlet />
      </main>
      {logoutError && <Notice animated message={logoutError} onClose={() => setLogoutError("")} />}
    </div>
  );
}
function ContentAdmin({ category }) {
  const { entries, loading, error, reload } = useContentEntries(category);
  const [draft, setDraft] = useState(null);
  const [notice, setNotice] = useState("");
  const [saveError, setSaveError] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [pendingCleanup, setPendingCleanup] = useState([]);
  const [previewEntry, setPreviewEntry] = useState(null);
  const inputRef = useRef(null);
  const draftRef = useRef(null);
  const isTool = category === "tools";
  const title = categoryLabel(category);

  useEffect(() => { draftRef.current = draft; }, [draft]);
  useEffect(() => () => {
    draftRef.current?.images?.forEach((image) => { if (image.kind === "new") URL.revokeObjectURL(image.url); });
  }, []);

  function disposeDraft(value = draft) {
    value?.images?.forEach((image) => { if (image.kind === "new") URL.revokeObjectURL(image.url); });
  }
  function beginCreate() {
    setSaveError("");
    setDraft({ entry: null, description: "", images: [] });
  }
  function beginEdit(entry) {
    setSaveError("");
    setDraft({ entry, description: entry.description || "", images: entry.images.map((image) => ({ kind: "existing", image })) });
  }
  function closeDraft() {
    disposeDraft();
    setDraft(null);
    setSaveError("");
    setProgress(null);
  }
  function addFiles(fileList) {
    const files = [...(fileList || [])];
    const errors = files.map(validateImage).filter(Boolean);
    if (errors.length) { setSaveError(errors.join(" ")); return; }
    setSaveError("");
    setDraft((current) => {
      if (!current) return current;
      const seen = new Set(current.images.filter((item) => item.kind === "new").map((item) => `${item.file.name}:${item.file.size}:${item.file.lastModified}`));
      const additions = files.filter((file) => {
        const key = `${file.name}:${file.size}:${file.lastModified}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }).map((file) => ({ kind: "new", file, url: URL.createObjectURL(file), key: crypto.randomUUID() }));
      return { ...current, images: [...current.images, ...additions] };
    });
  }
  function removeDraftImage(index) {
    setDraft((current) => {
      const image = current.images[index];
      if (image?.kind === "new") URL.revokeObjectURL(image.url);
      return { ...current, images: current.images.filter((_, position) => position !== index) };
    });
  }
  function moveDraftImage(index, offset) {
    setDraft((current) => {
      const nextIndex = index + offset;
      if (nextIndex < 0 || nextIndex >= current.images.length) return current;
      const images = [...current.images];
      [images[index], images[nextIndex]] = [images[nextIndex], images[index]];
      return { ...current, images };
    });
  }
  async function saveDraft(event) {
    event.preventDefault();
    if (!draft?.images.length) { setSaveError("Add at least one image before saving."); return; }
    setBusy(true);
    setSaveError("");
    setProgress(null);
    const onProgress = (next) => setProgress(next);
    try {
      if (draft.entry) {
        const result = await updateContentEntry({ entry: draft.entry, description: draft.description, imageOrder: draft.images, onProgress });
        if (result.cleanupPaths?.length) setPendingCleanup((current) => [...new Set([...current, ...result.cleanupPaths])]);
      } else {
        await createContentEntry({ category, description: draft.description, files: draft.images.map((item) => item.file), onProgress });
      }
      disposeDraft();
      setDraft(null);
      setNotice(`${title} photos saved.`);
      await reload();
    } catch (saveFailure) {
      if (saveFailure.cleanupPaths?.length) setPendingCleanup((current) => [...new Set([...current, ...saveFailure.cleanupPaths])]);
      setSaveError(saveFailure.message || "Could not save these photos. Please try again.");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }
  async function deleteEntry(entry) {
    const label = entry.description ? `“${entry.description}”` : `this ${title.toLowerCase()} photo group`;
    if (!window.confirm(`Delete ${label}? This removes all its photos.`)) return;
    setBusy(true);
    try {
      const failedPaths = await deleteContentEntry(entry);
      if (failedPaths.length) setPendingCleanup((current) => [...new Set([...current, ...failedPaths])]);
      setNotice(`${title} photos deleted.`);
      await reload();
    } catch (deleteError) {
      setSaveError(deleteError.message || "Could not delete this photo group.");
    } finally { setBusy(false); }
  }
  async function retryCleanup() {
    setBusy(true);
    try {
      await removeContentFiles(pendingCleanup);
      setPendingCleanup([]);
      setNotice("Pending image cleanup completed.");
    } catch {
      setNotice("Some stored images could not be removed yet. Try cleanup again shortly.");
    } finally { setBusy(false); }
  }

  return <>
    <section className="rk7-admin-category" aria-labelledby="rk7-admin-category-heading">
      <div className="rk7-admin-category-heading">
        <div><span className="eyebrow">{isTool ? "RENTAL PHOTOS" : `${title.toUpperCase()} PHOTOS`}</span><h2 id="rk7-admin-category-heading">{title}</h2><p><strong>{entries.length}</strong> {entries.length === 1 ? "entry" : "entries"}</p></div>
        <button className="button button-dark rk7-admin-add" onClick={beginCreate}><Plus size={17} /> Add new</button>
      </div>
    {pendingCleanup.length > 0 && <div className="content-admin-cleanup" role="status"><span>{pendingCleanup.length} image file{pendingCleanup.length === 1 ? "" : "s"} still need cleanup.</span><button className="icon-button" disabled={busy} onClick={retryCleanup}>Retry cleanup</button></div>}
    {loading ? <div className="rk7-admin-state" role="status"><span className="rk7-admin-spinner" />Loading entries…</div> : error ? <div className="rk7-admin-state rk7-admin-state-error" role="alert"><p>Could not load entries: {error}</p><button className="button button-line-dark" onClick={reload}>Retry</button></div> : !entries.length ? <div className="rk7-admin-state rk7-admin-empty"><Images size={34} strokeWidth={1.5} /><p>No entries yet. Add your first entry.</p><button className="button button-dark" onClick={beginCreate}><Plus size={17} /> Add first entry</button></div> : <div className="content-admin-grid">
      {entries.map((entry) => <article className="content-admin-card" key={entry.id}>
        <button type="button" className="content-admin-cover" onClick={() => setPreviewEntry(entry)} aria-label={`View all ${entry.images.length} photos`}><img src={entry.images[0]?.url} alt={`${title} cover`} loading="lazy" /><span>{entry.images.length} {entry.images.length === 1 ? "photo" : "photos"} · View</span></button>
        <div className="content-admin-card-copy">{entry.description && <p>{entry.description}</p>}<div className="rk7-admin-card-actions"><button type="button" className="icon-button" disabled={busy} onClick={() => beginEdit(entry)}><Pencil size={15} /> Edit</button><button type="button" className="icon-button danger" disabled={busy} onClick={() => deleteEntry(entry)}><Trash2 size={15} /> Delete</button></div></div>
      </article>)}
    </div>}
    </section>
    {draft && <Modal title={`${draft.entry ? "Edit" : "Add"} ${title.toLowerCase()} photos`} onClose={() => !busy && closeDraft()}>
      <form className="content-admin-form" onSubmit={saveDraft}>
        <label className="field"><span>Description <small>(optional)</small></span><textarea rows="3" value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} placeholder={isTool ? "Tool name or details, if useful" : "Project or event details, if useful"} /></label>
        <input ref={inputRef} className="content-admin-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple onChange={(event) => { addFiles(event.target.files); event.target.value = ""; }} />
        <button className="content-admin-drop" type="button" disabled={busy} onClick={() => inputRef.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); addFiles(event.dataTransfer.files); }}><Images size={19} /><b>Choose or drop photos</b><span>JPEG, PNG, WebP or AVIF · up to 5 MB each</span></button>
        {draft.images.length > 0 && <ol className="content-admin-sort-list">{draft.images.map((item, index) => <li key={item.kind === "existing" ? item.image.id : item.key}><img src={item.kind === "existing" ? item.image.url : item.url} alt="" /><span>{item.kind === "existing" ? `Photo ${index + 1}` : item.file.name}</span><button type="button" className="icon-button" aria-label={`Move photo ${index + 1} up`} disabled={busy || index === 0} onClick={() => moveDraftImage(index, -1)}>↑</button><button type="button" className="icon-button" aria-label={`Move photo ${index + 1} down`} disabled={busy || index === draft.images.length - 1} onClick={() => moveDraftImage(index, 1)}>↓</button><button type="button" className="icon-button danger" aria-label={`Remove photo ${index + 1}`} disabled={busy} onClick={() => removeDraftImage(index)}><X size={15} /></button></li>)}</ol>}
        {progress && <div className="content-admin-progress" role="status">Uploading {progress.complete} of {progress.total}: {progress.fileName}</div>}
        {saveError && <small className="error" role="alert">{saveError}</small>}
        <div className="content-admin-form-actions"><button type="button" className="button button-line-dark" disabled={busy} onClick={closeDraft}>Cancel</button><button className="button button-dark" disabled={busy}>{busy ? "Saving…" : draft.entry ? "Save changes" : "Add entry"} {!busy && <Check size={16} />}</button></div>
      </form>
    </Modal>}
    <GalleryLightbox item={previewEntry} onClose={() => setPreviewEntry(null)} />
    <Notice animated message={notice} onClose={() => setNotice("")} />
  </>;
}
function AdminHeading({ eyebrow, title, copy, action }) {
  return (
    <div className="admin-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{copy}</p>
      </div>
      {action}
    </div>
  );
}
function Status({ status }) {
  return (
    <span
      className={`status status-${status.toLowerCase().replaceAll(" ", "-")}`}
    >
      {status}
    </span>
  );
}
function ServicesAdmin() {
  const [items, save] = useStore("services"),
    [editing, setEditing] = useState(null),
    [notice, setNotice] = useState("");
  function update(k, v) {
    setEditing({ ...editing, [k]: v });
  }
  function commit() {
    save(items.map((s) => (s.id === editing.id ? editing : s)));
    setEditing(null);
    setNotice("Service updates saved. Public pages now reflect your changes.");
  }
  return (
    <>
      <AdminHeading
        eyebrow="PUBLIC CONTENT"
        title="Services"
        copy="Update the three ways RK7 helps customers."
      />
      {items.map((s) => (
        <div className="manage-card service-manage" key={s.id}>
          <img src={s.image} alt="" />
          <div className="manage-card-copy">
            <span className="eyebrow">{s.id.toUpperCase()}</span>
            <h3>{s.title}</h3>
            <p>{s.description}</p>
            <Status status={s.published ? "Published" : "Unpublished"} />
          </div>
          <div className="manage-actions">
            <button
              className="icon-button"
              onClick={() => setEditing({ ...s })}
            >
              <Pencil size={16} /> Edit
            </button>
            <button
              className="icon-button"
              onClick={() =>
                save(
                  items.map((x) =>
                    x.id === s.id ? { ...x, published: !x.published } : x,
                  ),
                )
              }
            >
              {s.published ? <EyeOff size={16} /> : <Eye size={16} />}{" "}
              {s.published ? "Unpublish" : "Publish"}
            </button>
          </div>
        </div>
      ))}
      {editing && (
        <Modal title="Edit service" onClose={() => setEditing(null)}>
          <div className="edit-form">
            <Field
              label="Service title"
              value={editing.title}
              onChange={(v) => update("title", v)}
            />
            <Field
              label="Short description"
              value={editing.description}
              onChange={(v) => update("description", v)}
            />
            <label className="field">
              <span>Service content</span>
              <textarea
                rows="3"
                value={editing.content}
                onChange={(e) => update("content", e.target.value)}
              />
            </label>
            <Field
              label="Image URL"
              value={editing.image}
              onChange={(v) => update("image", v)}
            />
            <ImageUpload onImage={(image) => update("image", image)} />
            <img className="edit-preview" src={editing.image} alt="Preview" />
            <label className="check-label">
              <input
                type="checkbox"
                checked={editing.published}
                onChange={(e) => update("published", e.target.checked)}
              />{" "}
              Published on public site
            </label>
            <button className="button button-dark" onClick={commit}>
              Save changes <Check size={16} />
            </button>
          </div>
        </Modal>
      )}
      <Notice message={notice} onClose={() => setNotice("")} />
    </>
  );
}
function EnquiriesAdmin() {
  const [items, save] = useStore("enquiries"),
    [q, setQ] = useState(""),
    [status, setStatus] = useState("All"),
    [selected, setSelected] = useState(null);
  const statuses = [
    "All",
    "New",
    "Contacted",
    "In Progress",
    "Completed",
    "Closed",
  ];
  const shown = items.filter(
    (i) =>
      (status === "All" || i.status === status) &&
      `${i.name} ${i.phone} ${i.service} ${i.message}`
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <>
      <AdminHeading
        eyebrow="CUSTOMER CONVERSATIONS"
        title="Enquiries"
        copy="Keep track of every conversation and what happens next."
      />
      <div className="table-toolbar">
        <div className="search-box">
          <Search size={17} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search customers or messages"
          />
        </div>
        <label>
          <Filter size={15} />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {statuses.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>CUSTOMER</th>
              <th>SERVICE</th>
              <th>MESSAGE</th>
              <th>DATE</th>
              <th>STATUS</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((i) => (
              <tr key={i.id}>
                <td>
                  <b>{i.name}</b>
                  <small>{i.phone}</small>
                </td>
                <td>{i.service}</td>
                <td className="message-cell">{i.message}</td>
                <td>{i.date}</td>
                <td>
                  <select
                    className="status-select"
                    value={i.status}
                    onChange={(e) =>
                      save(
                        items.map((x) =>
                          x.id === i.id ? { ...x, status: e.target.value } : x,
                        ),
                      )
                    }
                  >
                    {statuses.slice(1).map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <button
                    className="icon-button"
                    onClick={() => setSelected(i)}
                  >
                    <Eye size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && (
          <div className="admin-empty">No enquiries match those filters.</div>
        )}
      </div>
      {selected && (
        <Modal title="Enquiry details" onClose={() => setSelected(null)}>
          <div className="detail-list">
            <span>
              <small>CUSTOMER</small>
              {selected.name}
            </span>
            <span>
              <small>PHONE</small>
              <a href={`tel:${selected.phone}`}>{selected.phone}</a>
            </span>
            <span>
              <small>EMAIL</small>
              {selected.email || "Not provided"}
            </span>
            <span>
              <small>SERVICE</small>
              {selected.service}
            </span>
            <span>
              <small>DATE</small>
              {selected.date}
            </span>
            <span>
              <small>MESSAGE</small>
              {selected.message}
            </span>
            <Button
              to={`https://wa.me/${selected.phone.replace(/\D/g, "")}`}
              variant="line-dark"
            >
              Open WhatsApp <ArrowUpRight size={15} />
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
function ReviewsAdmin() {
  const [items, save] = useStore("reviews"),
    [q, setQ] = useState(""),
    [tab, setTab] = useState("All");
  const shown = items.filter(
    (i) =>
      (tab === "All" || i.status === tab) &&
      `${i.name} ${i.review} ${i.service}`
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  function setStatus(id, s) {
    save(items.map((x) => (x.id === id ? { ...x, status: s } : x)));
  }
  return (
    <>
      <AdminHeading
        eyebrow="CUSTOMER FEEDBACK"
        title="Reviews"
        copy="Approve reviews to share them on the public website."
      />
      <div className="review-admin-controls">
        <div className="filter-chips">
          {["All", "Pending", "Approved", "Rejected"].map((x) => (
            <button
              key={x}
              className={tab === x ? "active" : ""}
              onClick={() => setTab(x)}
            >
              {x}{" "}
              <small>
                {x === "All"
                  ? items.length
                  : items.filter((r) => r.status === x).length}
              </small>
            </button>
          ))}
        </div>
        <div className="search-box">
          <Search size={16} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search reviews"
          />
        </div>
      </div>
      <div className="review-admin-list">
        {shown.map((r) => (
          <article key={r.id}>
            <div className="review-admin-head">
              <span className="row-avatar">
                {r.name.slice(0, 2).toUpperCase()}
              </span>
              <span>
                <b>{r.name}</b>
                <small>
                  {r.service} · {r.date}
                </small>
              </span>
              <div className="stars">
                {Array.from({ length: r.rating }, (_, i) => (
                  <Star size={14} fill="currentColor" key={i} />
                ))}
              </div>
              <Status status={r.status} />
            </div>
            <p>“{r.review}”</p>
            <div className="review-actions">
              {r.status !== "Approved" && (
                <button
                  className="button button-dark small-button"
                  onClick={() => setStatus(r.id, "Approved")}
                >
                  <Check size={15} /> Approve
                </button>
              )}
              {r.status !== "Rejected" && (
                <button
                  className="button button-line-dark small-button"
                  onClick={() => setStatus(r.id, "Rejected")}
                >
                  Reject
                </button>
              )}
              <button
                className="icon-button danger"
                onClick={() => save(items.filter((x) => x.id !== r.id))}
              >
                <Trash2 size={15} /> Delete
              </button>
            </div>
          </article>
        ))}
        {!shown.length && (
          <div className="admin-empty">No reviews in this view.</div>
        )}
      </div>
    </>
  );
}
function ToolsPage() {
  const { t } = useLanguage();
  const { entries, loading, error, reload } = useContentEntries("tools");
  const [selected, setSelected] = useState(null);
  return (
    <>
      <PageHero eyebrow="Tools for the work ahead" title={<>Get the gear.<br/><em>Get on with it.</em></>} image={photo("photo-1504307651254-35680f356dfd")} copy={t("Reliable equipment, straightforward enquiries and a local team ready to help you find the right fit.")} />
      <section className="tool-listing section">
        {loading && <p className="content-state">{t("Loading tools…")}</p>}
        {error && <p className="content-state" role="alert">{error} <button className="text-link" onClick={reload}>Try again</button></p>}
        {!loading && !error && !entries.length && <p className="content-state">{t("No tools are available right now.")}</p>}
        {!loading && !error && entries.length > 0 && <Stagger as="div" className="tool-grid">
          {entries.map((entry) => <StaggerItem as="article" className="tool-card" key={entry.id}>
            <button className="tool-image" onClick={() => setSelected(entry)} aria-label={`View ${entry.images.length} ${entry.images.length === 1 ? "tool photo" : "tool photos"}`}>
              <img src={entry.images[0].url} alt="Tool rental" loading="lazy" decoding="async" onError={(event) => event.currentTarget.parentElement?.classList.add("is-unavailable")} />
              <span>View photo <ArrowUpRight size={15}/></span>
            </button>
            {entry.description && <div className="tool-card-body"><p>{entry.description}</p></div>}
          </StaggerItem>)}
        </Stagger>}
        <div className="tool-enquiry-cta">
          <p>{t("Need help choosing the right tool?")}</p>
          <Button to={whatsappUrl("tools")} target="_blank" rel="noopener noreferrer" variant="dark" className="small-button">
            Enquire about tools <ArrowRight size={15} />
          </Button>
        </div>
      </section>
      <GalleryLightbox item={selected} onClose={() => setSelected(null)} />
      <ContactBand />
    </>
  );
}

function ServicePage({ id }) {
  const { t } = useLanguage();
  const [services] = useStore("services");
  const { entries, loading, error, reload } = useContentEntries(id);
  const [selectedId, setSelectedId] = useState(null);
  const s = services.find(x => x.id === id);
  const event = id === "events", kind = event ? "Events" : "Construction";
  const heading = event ? "Our events" : "Our construction work";
  const serviceType = event ? "events" : "construction";
  if (!s?.published) return <div className="empty-public">This service is currently unavailable. <a href={whatsappUrl(serviceType)} target="_blank" rel="noreferrer">Contact our team</a></div>;
  const selected = entries.find((entry) => entry.id === selectedId) || null;

  return <>
    <PageHero eyebrow={s.eyebrow} title={event ? <>Good days deserve<br/><em>good planning.</em></> : <>A solid start.<br/><em>A lasting finish.</em></>} image={s.image} copy={s.description}/>
    <section className="service-portfolio section" aria-labelledby="service-portfolio-heading">
      <h2 id="service-portfolio-heading" className="service-portfolio-heading">{heading}</h2>
      {loading && <p className="service-gallery-empty">{t("Loading photos…")}</p>}
      {error && <p className="service-gallery-empty" role="alert">{error} <button className="text-link" onClick={reload}>Try again</button></p>}
      {!loading && !error && !entries.length && <p className="service-gallery-empty">{t(event ? "No event photos are available yet." : "No construction photos are available yet.")}</p>}
      {!loading && !error && entries.length > 0 && <Stagger as="div" className="service-photo-grid">
        {entries.map((entry) => <StaggerItem as="button" type="button" className="service-photo-card" key={entry.id} onClick={() => setSelectedId(entry.id)} aria-label={`View ${entry.images.length} ${kind.toLowerCase()} photos${entry.description ? `: ${entry.description}` : ""}`}>
          <span className={`service-photo-frame${entry.images[0]?.url ? "" : " is-unavailable"}`}>
            {entry.images[0]?.url && <img src={entry.images[0].url} alt={`${kind} photo`} loading="lazy" decoding="async" onError={(event) => event.currentTarget.parentElement?.classList.add("is-unavailable")} />}
            <span className="service-photo-fallback">Photo unavailable</span>
          </span>
          {entry.description && <span className="service-photo-caption"><span>{entry.description}</span></span>}
        </StaggerItem>)}
      </Stagger>}
    </section>
    <GalleryLightbox item={selected} onClose={() => setSelectedId(null)} />
    <ContactBand whatsappService={serviceType} />
  </>;
}

function App() {
  const loc = useLocation();
  useEffect(() => {
    if (loc.pathname.startsWith("/admin")) window.scrollTo(0, 0);
  }, [loc.pathname]);
  return (
    <Routes>
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminGuard />}>
        <Route element={<AdminLayout />}>
          <Route index element={<Navigate to="tools" replace />} />
          <Route path="tools" element={<ContentAdmin category="tools" />} />
          <Route path="construction" element={<ContentAdmin category="construction" />} />
          <Route path="events" element={<ContentAdmin category="events" />} />
          <Route path="*" element={<Navigate to="/admin/tools" replace />} />
        </Route>
      </Route>
      <Route path="/*" element={<PublicLayout />} />
    </Routes>
  );
}

export default App;
