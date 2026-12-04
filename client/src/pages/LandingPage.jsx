import { useEffect, useState } from "react";
import { ChevronRight, MapPin, Clock, Wifi, Star, ArrowRight } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../lib/api";

const CATEGORIES = ["All", "Coffee", "Tea", "Food", "Dessert", "Cold"];
const HERO_IMAGE = "https://images.unsplash.com/photo-1556742526-795a8eac090e?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDF8MHxzZWFyY2h8MXx8Y29mZmVlfGVufDB8fDB8fHww";
const GALLERY_IMAGES = [
  "https://images.unsplash.com/photo-1525193612562-0ec53b0e5d7c?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTV8fGNvZmZlZSUyMHNob3B8ZW58MHx8MHx8fDA%3D",
  "https://images.unsplash.com/photo-1445116572660-236099ec97a0?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTZ8fGNvZmZlZSUyMHNob3B8ZW58MHx8MHx8fDA%3D",
  "https://images.unsplash.com/photo-1529676468696-f3a47aba7d5d?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mzh8fGNvZmZlZSUyMHNob3B8ZW58MHx8MHx8fDA%3D",
  "https://images.unsplash.com/photo-1704671063018-86a06dda18fa?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Nnx8Y29mZmVlJTIwSW5kb29yJTIwVGVycmFjZSUyMEdhcmRlbiUyMExvdW5nZXxlbnwwfHwwfHx8MA%3D%3D",
  "https://images.unsplash.com/photo-1722654585792-fbe7b2e1f5fd?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTB8fGNvZmZlZSUyMEluZG9vciUyMFRlcnJhY2UlMjBHYXJkZW4lMjBMb3VuZ2V8ZW58MHx8MHx8fDA%3D",
  "https://plus.unsplash.com/premium_photo-1712736395898-02844eeb1968?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTd8fGNvZmZlZSUyMEluZG9vciUyMFRlcnJhY2UlMjBHYXJkZW4lMjBMb3VuZ2V8ZW58MHx8MHx8fDA%3D",
];

const menuImageSrc = (item) => item.image_url || "/images/menu/placeholder.jpg";

export default function LandingPage() {
  const { user } = useAuth();
  const navigate  = useNavigate();
  const location = useLocation();

  const [menuItems, setMenuItems]     = useState([]);
  const [activeTab, setActiveTab]     = useState("All");
  const [menuLoading, setMenuLoading] = useState(true);

  /* Redirect logged-in staff/admin to their panel */
  useEffect(() => {
    if (user?.role === "staff") navigate("/staff", { replace: true });
    if (user?.role === "admin") navigate("/admin", { replace: true });
  }, [user, navigate]);

  /* Fetch public menu */
  useEffect(() => {
    const refreshMenu = () => {
      api
        .get("/menu")
        .then((r) => setMenuItems(r.data.items ?? []))
        .catch(() => {})
        .finally(() => setMenuLoading(false));
    };

    setMenuLoading(true);
    refreshMenu();
    const timer = setInterval(refreshMenu, 7000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const hash = location.hash?.replace("#", "");
    if (!hash) return;

    const node = document.getElementById(hash);
    if (!node) return;

    // Delay ensures section exists and layout has settled before scrolling.
    const timer = window.setTimeout(() => {
      node.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [location.hash]);

  const filtered =
    activeTab === "All" ? menuItems : menuItems.filter((i) => i.category === activeTab);

  return (
    <div className="min-h-screen bg-ristaMesh font-body">
      {/* ── HOME / HERO ─────────────────────────────────────────────── */}
      <section id="home" className="relative overflow-hidden px-5 pb-20 pt-16 md:px-14 md:pt-24">
        {/* Decorative blurs */}
        <div className="pointer-events-none absolute -right-24 -top-16 h-80 w-80 rounded-full bg-rista-cedar/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 bottom-0 h-64 w-64 rounded-full bg-rista-moss/15 blur-3xl" />

        <div className="relative mx-auto max-w-3xl text-center">
          <img
            src={HERO_IMAGE}
            alt="Rista Coffee"
            className="mx-auto mb-6 h-20 w-20 rounded-full border-4 border-rista-cedar/30 object-cover shadow-soft"
            onError={(e) => (e.currentTarget.style.display = "none")}
          />
          <div className="mb-2 inline-block rounded-full border border-rista-cedar/25 bg-rista-cream/70 px-4 py-1 text-xs font-semibold uppercase tracking-widest text-rista-sage">
            Artisan Café &amp; Roastery
          </div>
          <h1 className="mt-3 font-display text-5xl font-semibold leading-tight text-rista-bark md:text-7xl">
            Where Every<br />Cup Tells a Story
          </h1>
          <p className="mx-auto mt-5 max-w-lg text-base text-rista-espresso/75">
            Specialty single-origin brews, handcrafted with care. Find your perfect moment
            across our Indoor, Garden, Terrace, and Lounge spaces.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => navigate("/login")}
              className="flex items-center gap-2 rounded-full bg-rista-bark px-6 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-rista-espresso"
            >
              Staff Login <ArrowRight size={15} />
            </button>
            <a
              href="#menu"
              className="flex items-center gap-2 rounded-full border border-rista-cedar/30 bg-rista-cream px-6 py-3 text-sm font-semibold text-rista-bark transition hover:bg-rista-oat"
            >
              Browse Menu <ChevronRight size={15} />
            </a>
          </div>
        </div>
      </section>

      {/* ── QUICK INFO STRIP ───────────────────────────────────────── */}
      <section className="border-y border-rista-cedar/15 bg-rista-cream/80">
        <div className="mx-auto flex max-w-4xl flex-wrap justify-center gap-6 px-4 py-5 text-sm text-rista-espresso">
          {[
            { icon: Clock, text: "Mon – Sun  8 AM – 10 PM" },
            { icon: MapPin, text: "MG Road, Koramangala" },
            { icon: Wifi,  text: "High-speed Wi-Fi" },
            { icon: Star,  text: "4.8 ★  on Google" },
          ].map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-center gap-2 font-medium">
              <Icon size={15} className="text-rista-cedar" /> {text}
            </div>
          ))}
        </div>
      </section>

      {/* ── MENU ───────────────────────────────────────────────────── */}
      <section id="menu" className="mx-auto max-w-6xl px-5 py-16 md:px-10">
        <div className="mb-8 text-center">
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-rista-sage">
            Our Offerings
          </p>
          <h2 className="font-display text-4xl text-rista-bark">The Menu</h2>
        </div>

        {/* Category filter */}
        <div className="mb-6 flex flex-wrap justify-center gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveTab(cat)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                activeTab === cat
                  ? "bg-rista-bark text-white"
                  : "border border-rista-cedar/25 bg-rista-cream text-rista-bark hover:bg-rista-oat"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {menuLoading ? (
          <div className="flex justify-center py-12 text-rista-sage">Loading menu…</div>
        ) : filtered.length === 0 && !menuLoading ? (
          <div className="rounded-2xl border border-rista-cedar/15 bg-rista-cream/70 py-16 text-center text-rista-sage">
            No items in this category.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="group flex flex-col justify-between rounded-2xl border border-rista-cedar/15 bg-rista-cream/90 p-4 shadow-sm transition hover:shadow-soft hover:-translate-y-0.5"
              >
                <img
                  src={menuImageSrc(item)}
                  alt={item.name}
                  className="mb-3 h-28 w-full rounded-xl object-cover"
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.src = "/images/menu/placeholder.jpg";
                  }}
                />
                {/* Category badge */}
                <span className="mb-2 inline-block rounded-full bg-rista-oat px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rista-cedar">
                  {item.category}
                </span>
                <h3 className="font-display text-lg leading-snug text-rista-bark">
                  {item.name}
                </h3>
                {item.inventory_count != null &&
                  Number(item.inventory_count) < 5 && (
                    <p className="mt-1 text-[10px] font-semibold text-amber-600">
                      Low availability
                    </p>
                  )}
                <p className="mt-3 font-semibold text-rista-espresso">
                  ₹{Number(item.unit_price).toFixed(2)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── PHOTO GALLERY (masonry-like CSS grid) ──────────────────── */}
      <section className="bg-rista-oat/50 px-5 py-16 md:px-10">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8 text-center">
            <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-rista-sage">
              Our Spaces
            </p>
            <h2 className="font-display text-4xl text-rista-bark">The Rista Experience</h2>
          </div>

          <div className="grid auto-rows-[160px] grid-cols-3 gap-3 md:grid-cols-4">
            {[
              { col: "col-span-2 row-span-2", label: "Garden  Terrace", src: GALLERY_IMAGES[0] },
              { col: " ", label: "Cold Brew Bar", src: GALLERY_IMAGES[1] },
              { col: " ", label: "Specialty Roasts", src: GALLERY_IMAGES[2] },
              { col: "col-span-2", label: "Lounge Seating", src: GALLERY_IMAGES[3] },
              { col: " ", label: "Indoor Cosy", src: GALLERY_IMAGES[4] },
              { col: " ", label: "Pastries", src: GALLERY_IMAGES[5] },
            ].map(({ col, label, src }, i) => (
              <div
                key={i}
                className={`${col} relative overflow-hidden rounded-2xl`}
              >
                <img src={src} alt={label} className="h-full w-full object-cover" loading="lazy" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" />
                <span className="absolute bottom-3 left-3 text-xs font-semibold text-white">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CONTACT ────────────────────────────────────────────────── */}
      <section id="contact" className="scroll-mt-24 mx-auto max-w-4xl px-5 py-16 md:px-10">
        <div className="rounded-3xl border border-rista-cedar/20 bg-rista-cream/80 p-6 text-center shadow-soft md:p-10">
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-rista-sage">
            Contact Us
          </p>
          <h2 className="mb-3 font-display text-3xl text-rista-bark md:text-4xl">
            Visit or Call Rista Coffee
          </h2>
          <p className="mx-auto mb-6 max-w-xl text-sm text-rista-espresso/75">
            We are here for dine-in, takeaway, and group reservations. Reach out for custom events or corporate coffee catering.
          </p>

          <div className="grid gap-3 text-sm text-rista-espresso md:grid-cols-3">
            <div className="rounded-2xl border border-rista-cedar/15 bg-white/70 px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-rista-sage">Address</p>
              <p className="mt-1 font-medium">MG Road, Koramangala</p>
            </div>
            <div className="rounded-2xl border border-rista-cedar/15 bg-white/70 px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-rista-sage">Phone</p>
              <p className="mt-1 font-medium">+91 98765 43210</p>
            </div>
            <div className="rounded-2xl border border-rista-cedar/15 bg-white/70 px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-rista-sage">Email</p>
              <p className="mt-1 font-medium">hello@ristacoffee.com</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── FOOTER ─────────────────────────────────────────────────── */}
      <footer className="border-t border-rista-cedar/15 bg-rista-bark px-6 py-8 text-center text-sm text-rista-oat/75">
        <p className="font-display text-xl text-rista-oat">RISTA COFFEE</p>
        <p className="mt-1">MG Road, Koramangala · +91 98765 43210 · hello@ristacoffee.com</p>
        <p className="mt-3 text-xs opacity-60">© 2026 Rista Coffee Pvt. Ltd. All rights reserved.</p>
      </footer>
    </div>
  );
}
