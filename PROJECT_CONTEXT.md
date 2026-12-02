# RK7 Website — Project Context

This document describes the implementation currently in this repository. It is a handoff reference for future work; it separates functioning frontend behavior from Supabase resources that are only configured or described in a migration.

## What RK7 does

RK7 presents three services: construction, event management, and tool rentals. The site introduces the company, shows work and equipment photos, and gives visitors ways to enquire or contact the team.

## Technology

- Vite and React, with React Router for client-side routes.
- Mostly JavaScript/JSX. `src/motion/GlyphPortal.tsx` is an isolated TypeScript/TSX component; the app is not a TypeScript project.
- Styling is plain CSS in `src/styles.css`; there is no Tailwind or shadcn setup.
- Installed UI and motion packages include Lucide React, Framer Motion, and Lenis. The service deck uses Framer Motion scroll progress; the site-level Lenis instance provides smooth scrolling.
- Images are rendered with regular `<img>` elements (including the shared `ParallaxFrame` wrapper). The RK7 logo is `public/RK7-1-Photoroom.png`; sample content imagery uses remote Unsplash URLs. Admin image selections are read as browser data URLs.

## Public site

The shared public layout includes the RK7 logo, pill-style navigation, and footer. The navigation links to Home, About, Construction, Events, Rent tools, and Gallery. On the homepage the header overlays the hero transparently; the header is sticky while scrolling. The header “Let’s talk” button and hero eyebrow/footer captions have been removed.

Homepage order:

1. Hero with service/contact calls to action.
2. Services marquee.
3. About introduction with a project photo.
4. “What we do” heading and scroll-driven stack of service cards. Cards link to their service pages; the mobile layout places the image above the copy.
5. “Why RK7” section.
6. Selected work cards.
7. Full-screen RK7 contact portal: scroll zooms through a letter, then reveals the contact details and enquiry form.
8. Footer.

The former “Kind words” testimonials section is hidden from the homepage. The separate review form remains available at `/review`.

### Public routes

- `/` — Home
- `/about` — Company information
- `/construction` — Construction details and related photos
- `/events` — Event management details and related photos
- `/tools` — Tool catalogue with search/filter and photo detail modal
- `/gallery` — Gallery with category filters and photo detail modal
- `/contact` — Contact details and enquiry form
- `/review` — Submit a review

## Admin area

`/admin/login` is a frontend demo login. A successful login stores a flag in `sessionStorage`; `AdminGuard` uses that flag to protect `/admin/*`. The demo credentials are defined in `src/data.js` and also shown on the login screen. This is not production authentication.

Demo sign-in: `admin@rk7.in` / `rk7demo`.

The currently routed admin pages are:

- `/admin/tools` — Add, edit, and delete tool entries. An image is required; the tool name is optional.
- `/admin/construction` — Add, edit, and delete site photos. An image is required; site name and description are optional.
- `/admin/events` — Add, edit, and delete event photos. An image is required; description is optional.

Image selection uses a file input and `FileReader` to convert files to data URLs. The frontend stores the content in browser local storage; it does not upload these files to Supabase Storage. Older dashboard, service-editing, enquiry-admin, and review-admin components exist in `src/App.jsx`, but they are not included in the current admin route menu.

## Data and forms

`src/data.js` contains the sample services, tools, gallery entries, reviews, and enquiries. `readData()` loads each collection from `localStorage` and falls back to the sample arrays; `writeData()` saves changes back to `localStorage` under `rk7_<collection>` keys. Changes are local to that browser and are not shared across devices or users.

The contact form validates the visitor’s name, phone, selected service, and message; email is optional. Enquiries are saved to local storage. Review submissions are also saved locally. These forms do not currently submit to an API or database.

## Supabase status

- `@supabase/supabase-js` is installed.
- `src/lib/supabase.js` creates and exports a Supabase client when `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are present. The environment variable names are in `.env.example`; `.env.local` is ignored by Git and must not be committed.
- No page or admin screen imports this client. The frontend currently makes no Supabase Auth, database, or Storage requests.
- `supabase/migrations/20261115070534_rk7_content_catalog.sql` defines `tools`, `construction_sites`, and `event_photos`, enables RLS with public read policies, and configures a public `rk7-media` bucket with a 5 MB file limit and image MIME allowlist. It intentionally grants no write policies before administrator authentication is implemented.
- The migration file’s presence does not prove it has been applied to the hosted Supabase project. Its deployment status has not been verified here. Its `image_path` schema also is not yet connected to the frontend’s local-storage `image` fields.

## Running the project

- `npm run dev` starts Vite bound to `0.0.0.0`, so it can show a local URL and a LAN URL for other devices on the same network.
- `npm run build` creates the production bundle.
- `npm run preview` serves the built bundle on the network interface.

## Main files

- `src/App.jsx` — Public routes, page content, shared components, contact/review forms, and admin screens.
- `src/data.js` — Demo content, local-storage helpers, and demo admin credentials.
- `src/lib/supabase.js` — Supabase client initialization only.
- `src/motion/SmoothScroll.jsx` — Lenis setup and controls.
- `src/motion/ScrollServiceDeck.jsx` — Scroll-driven service card stack.
- `src/motion/GlyphPortal.tsx` — Scroll-zoom RK7 portal.
- `src/styles.css` — Responsive layout and visual styles.
- `supabase/migrations/20261115070534_rk7_content_catalog.sql` — Proposed database and Storage setup.
