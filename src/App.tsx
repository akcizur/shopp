import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { initHeroCanvas } from './webgl/heroCanvas';
import { initSpecsCanvas } from './webgl/specsCanvas';

gsap.registerPlugin(ScrollTrigger);

type FinishId = 'sage' | 'basalt' | 'glacier';
type SizeLabel = '750 ml' | '950 ml' | '1.2 L';

interface BagItem {
  finish: FinishId;
  size: SizeLabel;
  price: number;
  qty: number;
}

const FINISH_META: Record<FinishId, { name: string; dot: string }> = {
  sage: { name: 'Alpine Sage', dot: '#48634B' },
  basalt: { name: 'Basalt Black', dot: '#222624' },
  glacier: { name: 'Glacier Silver', dot: '#B4BDB8' },
};

const FINISH_IDS: FinishId[] = ['sage', 'basalt', 'glacier'];

const SIZE_OPTIONS: { size: SizeLabel; price: number; scale: number }[] = [
  { size: '750 ml', price: 42, scale: 0.94 },
  { size: '950 ml', price: 48, scale: 1.0 },
  { size: '1.2 L', price: 54, scale: 1.06 },
];

type Theme = 'dark' | 'light';
type CheckoutStep = 'cart' | 'details' | 'delivery' | 'payment' | 'complete';
type DemoDeliveryMethod = 'standard' | 'express';
type DemoPaymentMethod = 'demo-card' | 'cash-on-delivery';

interface CheckoutDetails {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  postalCode: string;
  country: string;
}

interface DemoOrder {
  id: string;
  createdAt: string;
  items: BagItem[];
  subtotal: number;
  shipping: number;
  total: number;
  delivery: DemoDeliveryMethod;
  payment: DemoPaymentMethod;
}

const DEMO_ORDERS_KEY = 'material-flask:demo-orders:v1';

const APP_STORAGE_KEY = 'material-flask:state:v1';

interface PersistedAppState {
  theme: Theme;
  bag: BagItem[];
}

function readPersistedState(): PersistedAppState {
  const fallback: PersistedAppState = { theme: 'light', bag: [] };
  try {
    const raw = window.localStorage.getItem(APP_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
      (parsed as Record<string, unknown>).version !== 1) return fallback;

    const record = parsed as Record<string, unknown>;
    const theme: Theme = record.theme === 'dark' ? 'dark' : 'light';
    const storedItems = Array.isArray(record.bag) ? record.bag : [];
    const bag = storedItems.flatMap((entry): BagItem[] => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
      const item = entry as Record<string, unknown>;
      if (item.finish !== 'sage' && item.finish !== 'basalt' && item.finish !== 'glacier') return [];
      const option = SIZE_OPTIONS.find((candidate) => candidate.size === item.size);
      if (!option || typeof item.qty !== 'number' || !Number.isInteger(item.qty) || item.qty < 1) return [];
      return [{ finish: item.finish, size: option.size, price: option.price, qty: Math.min(item.qty, 99) }];
    });
    return { theme, bag };
  } catch {
    return fallback;
  }
}

const SHOWCASE_STAGES = [
  {
    src: 'https://www.gstatic.com/aistudio/starter-apps/flask-applet/flask-showcase-studio.webp',
    alt: 'Material Flask standing on honed dark basalt slate in an architectural studio',
    title: 'Alpine Sage Matte',
    sub: 'Powder-coated 18/8 stainless steel',
  },
  {
    src: 'https://www.gstatic.com/aistudio/starter-apps/flask-applet/flask-showcase-river.webp',
    alt: 'Material Flask on a sunlit cedar picnic table beside a clear mountain river',
    title: 'Made for the Outside',
    sub: 'Zero condensation from morning trails to sunny riverbanks',
  },
  {
    src: 'https://www.gstatic.com/aistudio/starter-apps/flask-applet/flask-showcase-trail.webp',
    alt: 'Material Flask resting on a sunlit granite boulder overlooking golden alpine meadows',
    title: 'Machined Steel Collar',
    sub: 'Leakproof chug lid built to take a knock',
  },
  {
    src: 'https://www.gstatic.com/aistudio/starter-apps/flask-applet/flask-showcase-lake.webp',
    alt: 'Material Flask on a stone lakeside dock at dusk overlooking calm alpine water',
    title: 'All-Day Carry',
    sub: 'Built to go from sunny ridge hikes to quiet evening camp',
  },
];

export default function App() {
  const [persistedState] = useState<PersistedAppState>(readPersistedState);
  const [theme, setTheme] = useState<Theme>(persistedState.theme);
  const [finish, setFinish] = useState<FinishId>('sage');
  const [size, setSize] = useState<SizeLabel>('950 ml');
  const [price, setPrice] = useState<number>(48);
  const [activeStage, setActiveStage] = useState<number>(0);
  const [captionBlur, setCaptionBlur] = useState<boolean>(false);
  const [splitPct, setSplitPct] = useState<number>(50);
  const [splitAnimate, setSplitAnimate] = useState<boolean>(false);
  const [bag, setBag] = useState<BagItem[]>(persistedState.bag);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [checkoutStep, setCheckoutStep] = useState<CheckoutStep>('cart');
  const [checkoutDetails, setCheckoutDetails] = useState<CheckoutDetails>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    street: '',
    city: '',
    postalCode: '',
    country: 'Czechia',
  });
  const [deliveryMethod, setDeliveryMethod] = useState<DemoDeliveryMethod>('standard');
  const [paymentMethod, setPaymentMethod] = useState<DemoPaymentMethod>('demo-card');
  const [demoOrder, setDemoOrder] = useState<DemoOrder | null>(null);
  const [demoOrderSaved, setDemoOrderSaved] = useState(false);

  const heroCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const specsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const heroStageRef = useRef<HTMLDivElement | null>(null);
  const tiltWrapRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const showcaseRef = useRef<HTMLElement | null>(null);
  const frameRefs = useRef<(HTMLElement | null)[]>([]);
  const bentoGridRef = useRef<HTMLDivElement | null>(null);
  const compWrapRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef<boolean>(false);
  const stageIdxRef = useRef<number>(0);
  const stageTimerRef = useRef<number | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const checkoutHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const selectedConfigRef = useRef<{
    finish: FinishId;
    size: SizeLabel;
    price: number;
  }>({ finish: 'sage', size: '950 ml', price: 48 });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(APP_STORAGE_KEY, JSON.stringify({
        version: 1,
        theme,
        bag: bag.map(({ finish, size, qty }) => ({ finish, size, qty })),
      }));
    } catch {
      // Storage may be disabled or full; in-memory state remains available.
    }
  }, [theme, bag]);

  useEffect(() => {
    if (!drawerOpen) return;
    const drawer = drawerRef.current;
    if (!drawer) return;

    const previouslyFocused = returnFocusRef.current;
    const previousBodyOverflow = document.body.style.overflow;
    const focusableSelector = [
      'a[href]',
      'button:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      '[tabindex]:not([tabindex="-1"])',
    ].join(',');

    const getFocusable = () =>
      Array.from(drawer.querySelectorAll<HTMLElement>(focusableSelector)).filter(
        (element) => !element.hidden &&
          element.getAttribute('aria-hidden') !== 'true' &&
          element.getClientRects().length > 0
      );

    drawer.querySelector<HTMLElement>('#drawer-close')?.focus();
    document.body.style.overflow = 'hidden';

    const onDialogKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setDrawerOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        drawer.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const activeIndex = focusable.indexOf(document.activeElement as HTMLElement);
      if (event.shiftKey && activeIndex <= 0) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (activeIndex === -1 || activeIndex === focusable.length - 1)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onDialogKeyDown);
    return () => {
      document.removeEventListener('keydown', onDialogKeyDown);
      document.body.style.overflow = previousBodyOverflow;
      window.requestAnimationFrame(() => {
        if (previouslyFocused?.isConnected) previouslyFocused.focus();
        returnFocusRef.current = null;
      });
    };
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen || checkoutStep === 'cart') return;
    const frame = window.requestAnimationFrame(() => checkoutHeadingRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [checkoutStep, drawerOpen]);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const cleanupHeroGl = initHeroCanvas(heroCanvasRef.current);
    const cleanupSpecsGl = initSpecsCanvas(specsCanvasRef.current);

    let lenis: InstanceType<typeof Lenis> | null = null;
    let lenisTicker: ((time: number) => void) | null = null;
    if (!prefersReduced) {
      lenis = new Lenis({
        duration: 1.05,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });
      lenis.on('scroll', ScrollTrigger.update);
      lenisTicker = (time: number) => {
        lenis?.raf(time * 1000);
      };
      gsap.ticker.add(lenisTicker);
      gsap.ticker.lagSmoothing(0);
    }

    let targetRotX = 0;
    let targetRotY = 0;
    let curRotX = 0;
    let curRotY = 0;
    let velX = 0;
    let velY = 0;
    let tiltTicker: (() => void) | null = null;

    const heroStage = heroStageRef.current;
    const onHeroMove = (e: PointerEvent) => {
      if (!heroStage) return;
      const rect = heroStage.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      targetRotY = nx * 14;
      targetRotX = -ny * 10;
    };
    const onHeroLeave = () => {
      targetRotX = 0;
      targetRotY = 0;
    };

    if (heroStage && tiltWrapRef.current && !prefersReduced) {
      heroStage.addEventListener('pointermove', onHeroMove);
      heroStage.addEventListener('pointerleave', onHeroLeave);
      tiltTicker = () => {
        const ax = (targetRotX - curRotX) * 0.08;
        const ay = (targetRotY - curRotY) * 0.08;
        velX = (velX + ax) * 0.82;
        velY = (velY + ay) * 0.82;
        curRotX += velX;
        curRotY += velY;
        if (tiltWrapRef.current) {
          tiltWrapRef.current.style.transform = `rotateX(${curRotX.toFixed(2)}deg) rotateY(${curRotY.toFixed(2)}deg)`;
        }
        if (shadowRef.current) {
          shadowRef.current.style.transform = `translateX(${(-curRotY * 1.4).toFixed(1)}px) scale(${1 - Math.abs(curRotX) * 0.01})`;
        }
      };
      gsap.ticker.add(tiltTicker);
    }

    const gsapCtx = gsap.context(() => {
      if (prefersReduced) return;

      const frames = frameRefs.current.filter(
        (el): el is HTMLElement => el !== null
      );
      if (showcaseRef.current && frames.length === 4) {
        // Explicit dwell + wipe cadence: caption advances only once incoming image is >= 90% revealed
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: showcaseRef.current,
            start: 'top top',
            end: '+=280%',
            pin: true,
            scrub: 0.65,
            onUpdate: (self: { progress: number }) => {
              const t = self.progress * 3.5;
              let nextIdx = 0;
              if (t >= 3.07) nextIdx = 3;
              else if (t >= 2.02) nextIdx = 2;
              else if (t >= 0.97) nextIdx = 1;

              if (nextIdx !== stageIdxRef.current) {
                stageIdxRef.current = nextIdx;
                setCaptionBlur(true);
                if (stageTimerRef.current !== null) {
                  window.clearTimeout(stageTimerRef.current);
                }
                stageTimerRef.current = window.setTimeout(() => {
                  stageTimerRef.current = null;
                  setActiveStage(nextIdx);
                  setCaptionBlur(false);
                }, 100);
              }
            },
          },
        });

        const wipeStarts = [0.25, 1.3, 2.35];
        frames.forEach((frame, i) => {
          if (i === 0) return;
          tl.fromTo(
            frame,
            { clipPath: 'inset(0 0 0 100%)' },
            { clipPath: 'inset(0 0 0 0%)', ease: 'none', duration: 0.8 },
            wipeStarts[i - 1]
          );
        });
        tl.set({}, {}, 3.5);
      }

      if (bentoGridRef.current) {
        gsap.from('.reveal-tile', {
          y: 28,
          scale: 0.96,
          opacity: 0,
          duration: 0.65,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: bentoGridRef.current,
            start: 'top 82%',
            once: true,
          },
        });
      }
    });

    return () => {
      if (stageTimerRef.current !== null) {
        window.clearTimeout(stageTimerRef.current);
        stageTimerRef.current = null;
      }
      cleanupHeroGl();
      cleanupSpecsGl();
      gsapCtx.revert();
      if (tiltTicker) gsap.ticker.remove(tiltTicker);
      if (lenisTicker) gsap.ticker.remove(lenisTicker);
      lenis?.destroy();
      heroStage?.removeEventListener('pointermove', onHeroMove);
      heroStage?.removeEventListener('pointerleave', onHeroLeave);
    };
  }, []);

  const selectStage = (idx: number) => {
    stageIdxRef.current = idx;
    setCaptionBlur(true);
    if (stageTimerRef.current !== null) {
      window.clearTimeout(stageTimerRef.current);
    }
    stageTimerRef.current = window.setTimeout(() => {
      stageTimerRef.current = null;
      setActiveStage(idx);
      setCaptionBlur(false);
    }, 110);
    frameRefs.current.forEach((frame, i) => {
      if (!frame) return;
      frame.style.clipPath =
        i <= idx ? 'inset(0 0 0 0%)' : 'inset(0 0 0 100%)';
    });
  };

  const updateSplit = (pct: number, animate: boolean) => {
    const clamped = Math.max(0, Math.min(100, pct));
    setSplitAnimate(animate);
    setSplitPct(clamped);
  };

  const handleCompPointerDown = (e: {
    currentTarget: HTMLDivElement;
    pointerId: number;
    clientX: number;
  }) => {
    isDraggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    updateSplit(((e.clientX - rect.left) / rect.width) * 100, false);
  };

  const handleCompPointerMove = (e: {
    currentTarget: HTMLDivElement;
    clientX: number;
  }) => {
    if (!isDraggingRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    updateSplit(((e.clientX - rect.left) / rect.width) * 100, false);
  };

  const handleCompPointerUp = () => {
    isDraggingRef.current = false;
  };

  const selectFinish = (nextFinish: FinishId) => {
    selectedConfigRef.current.finish = nextFinish;
    setFinish(nextFinish);
  };

  const selectSize = (nextSize: SizeLabel, nextPrice: number) => {
    selectedConfigRef.current.size = nextSize;
    selectedConfigRef.current.price = nextPrice;
    setSize(nextSize);
    setPrice(nextPrice);
  };

  const openDrawer = (returnFocusTo?: HTMLElement) => {
    returnFocusRef.current = returnFocusTo ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    if (checkoutStep === 'complete') {
      setCheckoutStep('cart');
      setDemoOrder(null);
      setDemoOrderSaved(false);
    }
    setDrawerOpen(true);
  };

  const updateCheckoutDetails = (field: keyof CheckoutDetails, value: string) => {
    setCheckoutDetails((current) => ({ ...current, [field]: value }));
  };

  const completeDemoOrder = () => {
    if (bag.length === 0) return;

    const shipping = deliveryMethod === 'express' ? 8 : 0;
    const order: DemoOrder = {
      id: `MF-DEMO-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`,
      createdAt: new Date().toISOString(),
      items: bag.map((item) => ({ ...item })),
      subtotal: totalPrice,
      shipping,
      total: totalPrice + shipping,
      delivery: deliveryMethod,
      payment: paymentMethod,
    };

    let saved = false;
    try {
      const rawOrders = window.localStorage.getItem(DEMO_ORDERS_KEY);
      const parsedOrders: unknown = rawOrders ? JSON.parse(rawOrders) : [];
      const previousOrders = Array.isArray(parsedOrders) ? parsedOrders : [];
      window.localStorage.setItem(
        DEMO_ORDERS_KEY,
        JSON.stringify([...previousOrders, order].slice(-10))
      );
      saved = true;
    } catch {
      // The demo confirmation still works when browser storage is unavailable.
    }

    setDemoOrder(order);
    setDemoOrderSaved(saved);
    setBag([]);
    setCheckoutStep('complete');
  };

  const addToBag = () => {
    const activeCfg = selectedConfigRef.current;
    setBag((prev) => {
      const idx = prev.findIndex(
        (item) =>
          item.finish === activeCfg.finish && item.size === activeCfg.size
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [
        ...prev,
        {
          finish: activeCfg.finish,
          size: activeCfg.size,
          price: activeCfg.price,
          qty: 1,
        },
      ];
    });
    openDrawer();
  };

  const updateBagQty = (idx: number, delta: number) => {
    setBag((prev) => {
      const next = [...prev];
      const updatedQty = next[idx].qty + delta;
      if (updatedQty <= 0) {
        next.splice(idx, 1);
      } else {
        next[idx] = { ...next[idx], qty: updatedQty };
      }
      return next;
    });
  };

  const totalQty = bag.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = bag.reduce((sum, item) => sum + item.price * item.qty, 0);
  const activeScale =
    SIZE_OPTIONS.find((s) => s.size === size)?.scale ?? 1.0;

  return (
    <>
      <a className="skip-link" href="#main-content" inert={drawerOpen}>Skip to content</a>
      <div className="grain-overlay" aria-hidden="true" />

      <header className="site-header" id="site-header" inert={drawerOpen}>
        <div className="container header-inner">
          <a href="#hero" className="brand-lockup" aria-label="Material Flask Home">
            <svg
              className="brand-mark"
              width="24"
              height="15"
              viewBox="0 0 28 18"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M2 16L10.5 3L16 11.5L19.5 6.5L26 16H2Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
            <span className="brand-wordmark">Material</span>
          </a>

          <nav className="header-nav" aria-label="Primary">
            <a href="#showcase" className="nav-link">
              Showcase
            </a>
            <a href="#craft" className="nav-link">
              Specs
            </a>
            <button
              type="button"
              className="icon-btn theme-toggle"
              id="theme-toggle"
              aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
              aria-pressed={theme === 'dark'}
              title="Switch light or dark theme"
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            >
              <svg
                id="theme-icon-sun"
                width="19"
                height="19"
                viewBox="0 0 256 256"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="128" cy="128" r="56" stroke="currentColor" strokeWidth="18" />
                <line x1="128" y1="24" x2="128" y2="44" stroke="currentColor" strokeWidth="18" strokeLinecap="round" />
                <line x1="128" y1="212" x2="128" y2="232" stroke="currentColor" strokeWidth="18" strokeLinecap="round" />
                <line x1="24" y1="128" x2="44" y2="128" stroke="currentColor" strokeWidth="18" strokeLinecap="round" />
                <line x1="212" y1="128" x2="232" y2="128" stroke="currentColor" strokeWidth="18" strokeLinecap="round" />
                <line x1="54" y1="54" x2="68" y2="68" stroke="currentColor" strokeWidth="18" strokeLinecap="round" />
                <line x1="188" y1="188" x2="202" y2="202" stroke="currentColor" strokeWidth="18" strokeLinecap="round" />
                <line x1="54" y1="202" x2="68" y2="188" stroke="currentColor" strokeWidth="18" strokeLinecap="round" />
                <line x1="188" y1="68" x2="202" y2="54" stroke="currentColor" strokeWidth="18" strokeLinecap="round" />
              </svg>
              <svg
                id="theme-icon-moon"
                width="19"
                height="19"
                viewBox="0 0 256 256"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M210.69 158.18A96.78 96.78 0 0 1 192 160 96.11 96.11 0 0 1 96 64a96.78 96.78 0 0 1 1.82-18.69A96.04 96.04 0 1 0 210.69 158.18Z"
                  stroke="currentColor"
                  strokeWidth="18"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <button
              type="button"
              className="icon-btn bag-trigger"
              id="bag-trigger"
              aria-label="Open order bag"
              aria-controls="bag-drawer"
              aria-expanded={drawerOpen}
              onClick={(event) => openDrawer(event.currentTarget)}
            >
              <svg
                width="19"
                height="19"
                viewBox="0 0 256 256"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="32"
                  y="72"
                  width="192"
                  height="144"
                  rx="16"
                  stroke="currentColor"
                  strokeWidth="18"
                />
                <path
                  d="M88 72V64a40 40 0 0 1 80 0v8"
                  stroke="currentColor"
                  strokeWidth="18"
                  strokeLinecap="round"
                />
              </svg>
              <span className="bag-count" id="bag-count" aria-live="polite" aria-atomic="true">
                {totalQty}
              </span>
            </button>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} inert={drawerOpen}>
        {/* SECTION 1: Asymmetric Split Hero */}
        <section id="hero" className="hero">
          <canvas
            ref={heroCanvasRef}
            id="hero-gl-canvas"
            className="hero-canvas"
            aria-hidden="true"
          />

          <div className="container hero-grid">
            <div className="hero-copy">
              <h1 className="hero-title">Built for altitude.</h1>
              <p className="hero-sub">
                A sturdy stainless steel bottle made for long trail days and
                everyday commutes, keeping drinks cold or steaming without ever
                sweating in your bag.
              </p>

              <div className="hero-actions">
                <a href="#order" className="btn btn-primary magnetic-btn">
                  Shop Flask
                </a>
                <a href="#showcase" className="btn btn-ghost">
                  Explore
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 256 256"
                    fill="none"
                    aria-hidden="true"
                  >
                    <line
                      x1="64"
                      y1="64"
                      x2="192"
                      y2="192"
                      stroke="currentColor"
                      strokeWidth="20"
                      strokeLinecap="round"
                    />
                    <polyline
                      points="88 192 192 192 192 88"
                      stroke="currentColor"
                      strokeWidth="20"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </a>
              </div>
            </div>

            <div className="hero-stage" ref={heroStageRef} id="hero-stage">
              <div
                className="flask-tilt-wrap"
                ref={tiltWrapRef}
                id="flask-tilt-wrap"
              >
                <img
                  src="https://www.gstatic.com/aistudio/starter-apps/flask-applet/flask-cutout.webp"
                  alt="Material Flask 950 ml in matte olive-sage green powder coat with black chug lid"
                  className="flask-hero-img"
                  id="hero-flask-img"
                  data-finish={finish}
                  width={519}
                  height={940}
                  fetchPriority="high"
                  decoding="async"
                />
              </div>
              <div className="flask-shadow" ref={shadowRef} aria-hidden="true" />

              <div
                className="hero-swatches"
                role="radiogroup"
                aria-label="Select flask finish"
              >
                {FINISH_IDS.map((key, index) => {
                  const meta = FINISH_META[key];
                  const isActive = finish === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      className={`swatch-btn${isActive ? ' is-active' : ''}`}
                      data-finish={key}
                      aria-checked={isActive}
                      aria-label={`${meta.name} finish`}
                      tabIndex={isActive ? 0 : -1}
                      onClick={() => selectFinish(key)}
                      onKeyDown={(event) => {
                        let nextIndex = index;
                        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % FINISH_IDS.length;
                        else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + FINISH_IDS.length) % FINISH_IDS.length;
                        else if (event.key === 'Home') nextIndex = 0;
                        else if (event.key === 'End') nextIndex = FINISH_IDS.length - 1;
                        else return;
                        event.preventDefault();
                        selectFinish(FINISH_IDS[nextIndex]);
                        event.currentTarget.parentElement
                          ?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[nextIndex]
                          ?.focus();
                      }}
                    >
                      <span
                        className="swatch-dot"
                        style={{ background: meta.dot }}
                      />
                      <span className="swatch-label">{meta.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: Pinned 4-Angle Environmental Showcase */}
        <section id="showcase" ref={showcaseRef} className="showcase-pin">
          <div className="showcase-viewport" id="showcase-viewport">
            <div className="showcase-frames" id="showcase-frames">
              {SHOWCASE_STAGES.map((stage, i) => (
                <figure
                  key={stage.src}
                  id={`showcase-stage-${i}`}
                  role="tabpanel"
                  aria-labelledby={`showcase-tab-${i}`}
                  aria-hidden={activeStage !== i}
                  ref={(el: HTMLElement | null) => {
                    frameRefs.current[i] = el;
                  }}
                  className={`showcase-frame${i === 0 ? ' is-active' : ''}`}
                  data-index={i}
                >
                  <img
                    src={stage.src}
                    alt={stage.alt}
                    className="showcase-img"
                    loading={i === 0 ? 'eager' : 'lazy'}
                    decoding="async"
                  />
                </figure>
              ))}
            </div>

            <div className="showcase-hud">
              <div
                className={`showcase-caption${captionBlur ? ' is-blurring' : ''}`}
                id="showcase-caption"
              >
                <h2 className="caption-title" id="caption-title">
                  {SHOWCASE_STAGES[activeStage].title}
                </h2>
                <p className="caption-sub" id="caption-sub">
                  {SHOWCASE_STAGES[activeStage].sub}
                </p>
              </div>

              <div
                className="showcase-dots"
                role="tablist"
                aria-label="Showcase angles"
              >
                {SHOWCASE_STAGES.map((stage, i) => (
                  <button
                    key={stage.title}
                    id={`showcase-tab-${i}`}
                    type="button"
                    role="tab"
                    aria-controls={`showcase-stage-${i}`}
                    aria-selected={activeStage === i}
                    tabIndex={activeStage === i ? 0 : -1}
                    className={`stage-dot${activeStage === i ? ' is-active' : ''}`}
                    aria-label={`Angle ${i + 1}: ${stage.title}`}
                    onClick={() => selectStage(i)}
                    onKeyDown={(event) => {
                      let nextIndex = i;
                      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (i + 1) % SHOWCASE_STAGES.length;
                      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (i - 1 + SHOWCASE_STAGES.length) % SHOWCASE_STAGES.length;
                      else if (event.key === 'Home') nextIndex = 0;
                      else if (event.key === 'End') nextIndex = SHOWCASE_STAGES.length - 1;
                      else return;
                      event.preventDefault();
                      selectStage(nextIndex);
                      document.getElementById(`showcase-tab-${nextIndex}`)?.focus();
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: Interactive Thermal Comparison Slider */}
        <section id="thermal" className="thermal-section">
          <div className="container thermal-grid">
            <div
              className="comparison-wrap"
              ref={compWrapRef}
              id="comparison-wrap"
              onPointerDown={handleCompPointerDown}
              onPointerMove={handleCompPointerMove}
              onPointerUp={handleCompPointerUp}
              onPointerCancel={handleCompPointerUp}
            >
              <div className="comparison-layer comparison-hot">
                <img
                  src="https://www.gstatic.com/aistudio/starter-apps/flask-applet/flask-thermal-hot.webp"
                  alt="Material Flask in warm alpine sunrise light"
                  className="comparison-img"
                  loading="lazy"
                  decoding="async"
                />
              </div>

              <div
                className="comparison-layer comparison-cold"
                id="comparison-cold"
                style={{
                  clipPath: `inset(0 ${100 - splitPct}% 0 0)`,
                  transition: splitAnimate
                    ? 'clip-path 380ms var(--ease-out)'
                    : 'none',
                }}
              >
                <img
                  src="https://www.gstatic.com/aistudio/starter-apps/flask-applet/flask-thermal-cold.webp"
                  alt="Material Flask dry on frost-covered alpine ledge in sub-zero air"
                  className="comparison-img"
                  loading="lazy"
                  decoding="async"
                />
              </div>

              <div
                className={`comparison-handle${
                  splitPct <= 2 || splitPct >= 98 ? ' is-edge' : ''
                }`}
                id="comparison-handle"
                role="slider"
                tabIndex={0}
                aria-label="Compare cold and hot insulation"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(splitPct)}
                style={{
                  left: `clamp(22px, ${splitPct}%, calc(100% - 22px))`,
                  transition: splitAnimate
                    ? 'left 380ms var(--ease-out)'
                    : 'none',
                }}
                aria-orientation="horizontal"
                aria-valuetext={`${Math.round(splitPct)}% cold image visible`}
                onKeyDown={(e) => {
                  let nextValue = splitPct;
                  switch (e.key) {
                    case 'ArrowLeft':
                    case 'ArrowDown':
                      nextValue = splitPct - 8;
                      break;
                    case 'ArrowRight':
                    case 'ArrowUp':
                      nextValue = splitPct + 8;
                      break;
                    case 'Home':
                      nextValue = 0;
                      break;
                    case 'End':
                      nextValue = 100;
                      break;
                    case 'PageDown':
                      nextValue = splitPct - 20;
                      break;
                    case 'PageUp':
                      nextValue = splitPct + 20;
                      break;
                    default:
                      return;
                  }
                  e.preventDefault();
                  updateSplit(nextValue, true);
                }}
              >
                <div className="handle-line" />
                <div className="handle-knob">
                  <svg
                    width="19"
                    height="19"
                    viewBox="0 0 256 256"
                    fill="none"
                    aria-hidden="true"
                  >
                    <polyline
                      points="176 144 208 176 176 208"
                      stroke="currentColor"
                      strokeWidth="20"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <line
                      x1="48"
                      y1="176"
                      x2="208"
                      y2="176"
                      stroke="currentColor"
                      strokeWidth="20"
                      strokeLinecap="round"
                    />
                    <polyline
                      points="80 112 48 80 80 48"
                      stroke="currentColor"
                      strokeWidth="20"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <line
                      x1="208"
                      y1="80"
                      x2="48"
                      y2="80"
                      stroke="currentColor"
                      strokeWidth="20"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>
            </div>

            <div className="thermal-copy">
              <h2 className="section-title">Icy cold or piping hot.</h2>
              <p className="section-sub">
                Thick double-wall steel keeps water icy for 24 hours and morning
                coffee steaming for 12, while the outside stays completely dry.
              </p>

              <div
                className="segmented-control"
                role="group"
                aria-label="Thermal comparison shortcuts"
              >
                <button
                  type="button"
                  className={`seg-btn${splitPct >= 98 ? ' is-active' : ''}`}
                  aria-pressed={splitPct >= 98}
                  onClick={() => updateSplit(100, true)}
                >
                  24h Cold
                </button>
                <button
                  type="button"
                  className={`seg-btn${splitPct <= 2 ? ' is-active' : ''}`}
                  aria-pressed={splitPct <= 2}
                  onClick={() => updateSplit(0, true)}
                >
                  12h Hot
                </button>
              </div>

              <div className="thermal-metrics">
                <div className="metric-item">
                  <span className="metric-value">4°C</span>
                  <span className="metric-label">Cold retention</span>
                </div>
                <div className="metric-item">
                  <span className="metric-value">85°C</span>
                  <span className="metric-label">Heat retention</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: Asymmetric 3-Tile Editorial Bento */}
        <section id="craft" className="bento-section">
          <div className="container">
            <div className="section-header-stack">
              <h2 className="section-title">Engineered to endure.</h2>
            </div>

            <div className="bento-grid" ref={bentoGridRef}>
              <article className="bento-tile bento-tall reveal-tile">
                <img
                  src="https://www.gstatic.com/aistudio/starter-apps/flask-applet/flask-bento-lid.webp"
                  alt="Close-up of threaded black chug cap and brushed steel neck"
                  className="bento-img"
                  loading="lazy"
                  decoding="async"
                />
                <div className="bento-footer">
                  <h3 className="bento-title">Leakproof Chug Lid</h3>
                  <p className="bento-sub">
                    Dual-threaded seal with integrated carry loop
                  </p>
                </div>
              </article>

              <article className="bento-tile bento-top reveal-tile">
                <img
                  src="https://www.gstatic.com/aistudio/starter-apps/flask-applet/flask-bento-sunny.webp"
                  alt="Matte olive-sage green powder coat resting on sunlit trail timber"
                  className="bento-img"
                  loading="lazy"
                  decoding="async"
                />
                <div className="bento-footer">
                  <h3 className="bento-title">Powder Coat</h3>
                  <p className="bento-sub">
                    Tactile matte grip that never slips wet
                  </p>
                </div>
              </article>

              <article className="bento-tile bento-bottom reveal-tile">
                <canvas
                  ref={specsCanvasRef}
                  id="specs-gl-canvas"
                  className="specs-canvas"
                  aria-hidden="true"
                />
                <div className="bento-footer bento-footer-specs">
                  <div>
                    <h3 className="bento-title">950 ml</h3>
                    <p className="bento-sub">520 g empty weight</p>
                  </div>
                  <span className="spec-badge">18/8 Steel</span>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* SECTION 5: Interactive Finish & Size Configurator + Order */}
        <section id="order" className="order-section">
          <div className="container order-grid">
            <div className="order-preview" id="order-preview">
              <div className="order-plinth" aria-hidden="true" />
              <img
                src="https://www.gstatic.com/aistudio/starter-apps/flask-applet/flask-order-cutout.webp"
                alt="Configured Material Flask three-quarter preview"
                className="order-flask-img"
                id="order-flask-img"
                data-finish={finish}
                width={519}
                height={940}
                loading="lazy"
                decoding="async"
                style={{ transform: `scale(${activeScale})` }}
              />
            </div>

            <div className="order-panel">
              <h2 className="section-title">Material Flask</h2>
              <p className="order-price" id="order-price">
                ${price}
              </p>

              <div className="config-group">
                <span className="config-label">Finish</span>
                <div className="option-row" id="order-finish-row">
                  {FINISH_IDS.map((key) => {
                    const meta = FINISH_META[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`pill-option${
                          finish === key ? ' is-active' : ''
                        }`}
                        aria-pressed={finish === key}
                        onClick={() => selectFinish(key)}
                      >
                        <span
                          className="dot"
                          style={{ background: meta.dot }}
                        />
                        {meta.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="config-group">
                <span className="config-label">Capacity</span>
                <div className="option-row" id="order-size-row">
                  {SIZE_OPTIONS.map((opt) => (
                    <button
                      key={opt.size}
                      type="button"
                      className={`pill-option${
                        size === opt.size ? ' is-active' : ''
                      }`}
                      aria-pressed={size === opt.size}
                      onClick={() => {
                        selectSize(opt.size, opt.price);
                      }}
                    >
                      {opt.size}
                    </button>
                  ))}
                </div>
              </div>

              <div className="spec-list">
                <div className="spec-row">
                  <span className="spec-key">Insulation</span>
                  <span className="spec-val">24h cold, 12h hot</span>
                </div>
                <div className="spec-row">
                  <span className="spec-key">Steel</span>
                  <span className="spec-val">18/8 pro-grade double wall</span>
                </div>
                <div className="spec-row">
                  <span className="spec-key">Warranty</span>
                  <span className="spec-val">Lifetime replacement</span>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-full magnetic-btn"
                id="add-to-bag-btn"
                onClick={addToBag}
              >
                <span className="btn-label" id="add-to-bag-label">
                  Add to Bag - ${price}
                </span>
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer" inert={drawerOpen}>
        <div className="container footer-inner">
          <span className="footer-brand">Material</span>
          <span className="footer-tag">Built for altitude.</span>
          <span className="footer-copy">© 2026 Material</span>
        </div>
      </footer>

      {/* Slide-Over Order Bag Drawer */}
      <div
        className="drawer-backdrop"
        id="drawer-backdrop"
        hidden={!drawerOpen}
        onClick={() => setDrawerOpen(false)}
      />
      <aside
        ref={drawerRef}
        className="bag-drawer"
        id="bag-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        tabIndex={-1}
        hidden={!drawerOpen}
      >
        <div className="drawer-header">
          <div>
            <h2 id="drawer-title" className="drawer-title">
              {checkoutStep === 'cart' ? 'Bag' : checkoutStep === 'complete' ? 'Order confirmation' : 'Checkout'}
            </h2>
            {checkoutStep !== 'cart' && checkoutStep !== 'complete' && (
              <span className="drawer-header-note">DEMO CHECKOUT · NO REAL PAYMENT</span>
            )}
          </div>
          <button
            type="button"
            className="icon-btn"
            id="drawer-close"
            aria-label="Close bag"
            onClick={() => setDrawerOpen(false)}
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 256 256"
              fill="none"
              aria-hidden="true"
            >
              <line
                x1="200"
                y1="56"
                x2="56"
                y2="200"
                stroke="currentColor"
                strokeWidth="20"
                strokeLinecap="round"
              />
              <line
                x1="200"
                y1="200"
                x2="56"
                y2="56"
                stroke="currentColor"
                strokeWidth="20"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div className="drawer-body" id="drawer-body">
          {checkoutStep === 'cart' && (
            <>
              <div className="drawer-empty" id="drawer-empty" hidden={bag.length > 0}>
                <p>Your bag is empty.</p>
                <a
                  href="#order"
                  className="btn btn-primary btn-sm"
                  id="drawer-empty-cta"
                  onClick={() => setDrawerOpen(false)}
                >
                  Select Flask
                </a>
              </div>

              <div className="drawer-items" id="drawer-items" hidden={bag.length === 0}>
                {bag.map((item, idx) => (
                  <div key={`${item.finish}-${item.size}`} className="bag-item">
                    <img
                      src="https://www.gstatic.com/aistudio/starter-apps/flask-applet/flask-order-cutout.webp"
                      alt="Material Flask"
                      className="bag-item-thumb"
                      data-finish={item.finish}
                    />
                    <div className="bag-item-info">
                      <div className="bag-item-name">Material Flask</div>
                      <div className="bag-item-meta">
                        {FINISH_META[item.finish].name} - {item.size} (${item.price})
                      </div>
                      <div className="bag-qty-row">
                        <button
                          type="button"
                          className="qty-btn"
                          aria-label={`Decrease quantity of Material Flask, ${FINISH_META[item.finish].name}, ${item.size}`}
                          onClick={() => updateBagQty(idx, -1)}
                        >
                          −
                        </button>
                        <span className="bag-qty" aria-live="polite" aria-atomic="true">{item.qty}</span>
                        <button
                          type="button"
                          className="qty-btn"
                          aria-label={`Increase quantity of Material Flask, ${FINISH_META[item.finish].name}, ${item.size}`}
                          onClick={() => updateBagQty(idx, 1)}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {checkoutStep === 'details' && (
            <section className="checkout-flow" aria-labelledby="checkout-step-title">
              <ol className="checkout-progress" aria-label="Checkout progress">
                <li className="is-current" aria-current="step"><span>01</span> Details</li>
                <li><span>02</span> Delivery</li>
                <li><span>03</span> Payment</li>
              </ol>
              <div className="checkout-heading">
                <span className="checkout-kicker">01 / YOUR DETAILS</span>
                <h3 id="checkout-step-title" ref={checkoutHeadingRef} tabIndex={-1}>Where should we send it?</h3>
                <p>These details are used only to complete this local demo flow.</p>
              </div>

              <form className="checkout-form" onSubmit={(event) => {
                event.preventDefault();
                setCheckoutStep('delivery');
              }}>
                <div className="checkout-field-grid">
                  <label className="checkout-field">
                    <span>First name</span>
                    <input
                      autoComplete="given-name"
                      name="firstName"
                      value={checkoutDetails.firstName}
                      onChange={(event) => updateCheckoutDetails('firstName', event.target.value)}
                      required
                    />
                  </label>
                  <label className="checkout-field">
                    <span>Last name</span>
                    <input
                      autoComplete="family-name"
                      name="lastName"
                      value={checkoutDetails.lastName}
                      onChange={(event) => updateCheckoutDetails('lastName', event.target.value)}
                      required
                    />
                  </label>
                  <label className="checkout-field checkout-field-full">
                    <span>Email address</span>
                    <input
                      type="email"
                      autoComplete="email"
                      name="email"
                      value={checkoutDetails.email}
                      onChange={(event) => updateCheckoutDetails('email', event.target.value)}
                      required
                    />
                  </label>
                  <label className="checkout-field checkout-field-full">
                    <span>Phone <small>Optional</small></span>
                    <input
                      type="tel"
                      autoComplete="tel"
                      name="phone"
                      value={checkoutDetails.phone}
                      onChange={(event) => updateCheckoutDetails('phone', event.target.value)}
                    />
                  </label>
                  <label className="checkout-field checkout-field-full">
                    <span>Street and number</span>
                    <input
                      autoComplete="street-address"
                      name="street"
                      value={checkoutDetails.street}
                      onChange={(event) => updateCheckoutDetails('street', event.target.value)}
                      required
                    />
                  </label>
                  <label className="checkout-field">
                    <span>City</span>
                    <input
                      autoComplete="address-level2"
                      name="city"
                      value={checkoutDetails.city}
                      onChange={(event) => updateCheckoutDetails('city', event.target.value)}
                      required
                    />
                  </label>
                  <label className="checkout-field">
                    <span>Postal code</span>
                    <input
                      autoComplete="postal-code"
                      name="postalCode"
                      value={checkoutDetails.postalCode}
                      onChange={(event) => updateCheckoutDetails('postalCode', event.target.value)}
                      required
                    />
                  </label>
                  <label className="checkout-field checkout-field-full">
                    <span>Country</span>
                    <select
                      autoComplete="country-name"
                      name="country"
                      value={checkoutDetails.country}
                      onChange={(event) => updateCheckoutDetails('country', event.target.value)}
                      required
                    >
                      <option value="Czechia">Czechia</option>
                      <option value="Slovakia">Slovakia</option>
                      <option value="Germany">Germany</option>
                      <option value="Austria">Austria</option>
                      <option value="Poland">Poland</option>
                    </select>
                  </label>
                </div>
                <div className="checkout-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => setCheckoutStep('cart')}>Back to bag</button>
                  <button type="submit" className="btn btn-primary">Continue</button>
                </div>
              </form>
            </section>
          )}

          {checkoutStep === 'delivery' && (
            <section className="checkout-flow" aria-labelledby="checkout-step-title">
              <ol className="checkout-progress" aria-label="Checkout progress">
                <li className="is-done"><span>✓</span> Details</li>
                <li className="is-current" aria-current="step"><span>02</span> Delivery</li>
                <li><span>03</span> Payment</li>
              </ol>
              <div className="checkout-heading">
                <span className="checkout-kicker">02 / DELIVERY</span>
                <h3 id="checkout-step-title" ref={checkoutHeadingRef} tabIndex={-1}>Choose delivery.</h3>
                <p>Sample delivery options for the demo. No parcel will be dispatched.</p>
              </div>

              <div className="checkout-choice-list">
                <label className={`checkout-choice${deliveryMethod === 'standard' ? ' is-selected' : ''}`}>
                  <input
                    type="radio"
                    name="delivery"
                    value="standard"
                    checked={deliveryMethod === 'standard'}
                    onChange={() => setDeliveryMethod('standard')}
                  />
                  <span className="checkout-choice-copy">
                    <strong>Standard delivery</strong>
                    <small>2–4 business days · Demo estimate</small>
                  </span>
                  <strong className="checkout-choice-price">Free</strong>
                </label>
                <label className={`checkout-choice${deliveryMethod === 'express' ? ' is-selected' : ''}`}>
                  <input
                    type="radio"
                    name="delivery"
                    value="express"
                    checked={deliveryMethod === 'express'}
                    onChange={() => setDeliveryMethod('express')}
                  />
                  <span className="checkout-choice-copy">
                    <strong>Express delivery</strong>
                    <small>Next business day · Demo estimate</small>
                  </span>
                  <strong className="checkout-choice-price">$8</strong>
                </label>
              </div>

              <div className="checkout-address">
                <span>DELIVERING TO</span>
                <strong>{checkoutDetails.firstName} {checkoutDetails.lastName}</strong>
                <p>{checkoutDetails.street}, {checkoutDetails.postalCode} {checkoutDetails.city}, {checkoutDetails.country}</p>
                <button type="button" className="checkout-text-action" onClick={() => setCheckoutStep('details')}>Edit address</button>
              </div>

              <div className="checkout-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setCheckoutStep('details')}>Back</button>
                <button type="button" className="btn btn-primary" onClick={() => setCheckoutStep('payment')}>Continue</button>
              </div>
            </section>
          )}

          {checkoutStep === 'payment' && (
            <section className="checkout-flow" aria-labelledby="checkout-step-title">
              <ol className="checkout-progress" aria-label="Checkout progress">
                <li className="is-done"><span>✓</span> Details</li>
                <li className="is-done"><span>✓</span> Delivery</li>
                <li className="is-current" aria-current="step"><span>03</span> Payment</li>
              </ol>
              <div className="checkout-heading">
                <span className="checkout-kicker">03 / PAYMENT</span>
                <h3 id="checkout-step-title" ref={checkoutHeadingRef} tabIndex={-1}>Almost there.</h3>
                <p>Select a simulated payment method. No card data is requested or charged.</p>
              </div>

              <div className="checkout-choice-list">
                <label className={`checkout-choice${paymentMethod === 'demo-card' ? ' is-selected' : ''}`}>
                  <input
                    type="radio"
                    name="payment"
                    value="demo-card"
                    checked={paymentMethod === 'demo-card'}
                    onChange={() => setPaymentMethod('demo-card')}
                  />
                  <span className="checkout-choice-copy">
                    <strong>Card payment</strong>
                    <small>Demo only · No card details or real charge</small>
                  </span>
                  <span className="checkout-choice-tag">SIMULATED</span>
                </label>
                <label className={`checkout-choice${paymentMethod === 'cash-on-delivery' ? ' is-selected' : ''}`}>
                  <input
                    type="radio"
                    name="payment"
                    value="cash-on-delivery"
                    checked={paymentMethod === 'cash-on-delivery'}
                    onChange={() => setPaymentMethod('cash-on-delivery')}
                  />
                  <span className="checkout-choice-copy">
                    <strong>Cash on delivery</strong>
                    <small>Demo only · No cash will be collected</small>
                  </span>
                  <span className="checkout-choice-tag">SIMULATED</span>
                </label>
              </div>

              <div className="checkout-summary">
                <div className="checkout-summary-row"><span>Subtotal · {totalQty} items</span><span>${totalPrice}</span></div>
                <div className="checkout-summary-row"><span>{deliveryMethod === 'express' ? 'Express delivery' : 'Standard delivery'}</span><span>{deliveryMethod === 'express' ? '$8' : 'Free'}</span></div>
                <div className="checkout-summary-row checkout-summary-total"><strong>Total</strong><strong>${totalPrice + (deliveryMethod === 'express' ? 8 : 0)}</strong></div>
              </div>

              <div className="checkout-demo-warning" role="note">
                <strong>Demo checkout</strong>
                <span>This creates a local demo order only. It does not process a payment or send an order to a store.</span>
              </div>

              <div className="checkout-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setCheckoutStep('delivery')}>Back</button>
                <button type="button" className="btn btn-primary" onClick={completeDemoOrder}>Place demo order</button>
              </div>
            </section>
          )}

          {checkoutStep === 'complete' && (
            <section className="checkout-success" aria-labelledby="checkout-success-title">
              <div className="checkout-success-mark" aria-hidden="true">✓</div>
              <span className="checkout-kicker">DEMO ORDER CREATED</span>
              <h3 id="checkout-success-title" ref={checkoutHeadingRef} tabIndex={-1}>Your order is confirmed.</h3>
              <p className="checkout-success-copy">
                This is a front-end simulation. No payment was taken and nothing will be shipped.
              </p>
              {demoOrder && (
                <dl className="checkout-receipt">
                  <div><dt>Order reference</dt><dd>{demoOrder.id}</dd></div>
                  <div><dt>Items</dt><dd>{demoOrder.items.reduce((sum, item) => sum + item.qty, 0)}</dd></div>
                  <div><dt>Delivery</dt><dd>{demoOrder.delivery === 'express' ? 'Express' : 'Standard'}</dd></div>
                  <div><dt>Payment</dt><dd>{demoOrder.payment === 'demo-card' ? 'Card · simulated' : 'Cash on delivery · simulated'}</dd></div>
                  <div className="checkout-receipt-total"><dt>Demo total</dt><dd>${demoOrder.total}</dd></div>
                </dl>
              )}
              <p className="checkout-storage-status" role="status">
                {demoOrderSaved ? 'The demo order was saved in this browser.' : 'The confirmation is available for this session; browser storage is unavailable.'}
              </p>
              <button
                type="button"
                className="btn btn-primary btn-full"
                onClick={() => {
                  setCheckoutStep('cart');
                  setDemoOrder(null);
                  setDemoOrderSaved(false);
                  setDrawerOpen(false);
                }}
              >
                Continue shopping
              </button>
            </section>
          )}
        </div>

        <div className="drawer-footer" id="drawer-footer" hidden={checkoutStep !== 'cart' || bag.length === 0}>
          <div className="drawer-total-row">
            <span>Subtotal</span>
            <span className="drawer-total" id="drawer-total">${totalPrice}</span>
          </div>
          <p className="checkout-note" id="checkout-note">
            Demo checkout · no real payment, shipping or order fulfilment.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-full"
            id="checkout-btn"
            onClick={() => setCheckoutStep('details')}
          >
            Continue to checkout
          </button>
        </div>
      </aside>
    </>
  );
}
