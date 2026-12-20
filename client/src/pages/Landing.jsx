import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Award,
  Building2,
  CalendarDays,
  ChevronRight,
  GraduationCap,
  MoveRight,
  Pause,
  Play,
  ScanLine,
  ShieldCheck,
  Sparkles,
  TicketCheck,
  Trophy,
  Users,
  Video
} from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import '../landing-mindwaves.css';

/* ---- Reusable MindWaves-inspired Hero Orbital Visual ---- */
function MindWavesOrb({ scrollY }) {
  const parallaxY = Math.min(scrollY * 0.14, 70);
  const rotateOffset = scrollY * 0.06;

  return (
    <div
      className="mw-orb-stage"
      style={{ transform: `translate3d(0, ${parallaxY}px, 0)` }}
      aria-hidden="true"
    >
      <div className="mw-orb-glow" />
      <div className="mw-ring mw-ring-1" style={{ transform: `rotate(${rotateOffset}deg)` }}>
        <span className="mw-orbit-dot dot-top" />
      </div>
      <div className="mw-ring mw-ring-2" style={{ transform: `rotate(${-rotateOffset * 1.4}deg)` }}>
        <span className="mw-orbit-dot dot-right" />
      </div>
      <div className="mw-ring mw-ring-3">
        <span className="mw-orbit-dot dot-bottom" />
      </div>

      <div className="mw-orb-core">
        <span className="mw-orb-core-label">EVENTNEST LIVE</span>
        <strong>Ideas in<br />motion.</strong>
        <small>Campus · Clubs · Departments</small>
      </div>

      <div className="mw-float-pill mw-pill-1">
        <span className="pill-ico"><Sparkles size={16} /></span>
        <div><b>Cultural & Tech Fests</b><small>Design placeholder</small></div>
      </div>
      <div className="mw-float-pill mw-pill-2">
        <span className="pill-ico"><Trophy size={16} /></span>
        <div><b>Credits & Certificates</b><small>Verified recognition</small></div>
      </div>
      <div className="mw-float-pill mw-pill-3">
        <span className="pill-ico"><ScanLine size={16} /></span>
        <div><b>Personal QR Check-In</b><small>Time-limited verification</small></div>
      </div>
    </div>
  );
}

/* ---- Reusable Card with subtle 3D tilt hover ---- */
function EventShowcaseCard({ badge, dateLabel, title, description, icon: Icon, to = '/login', cta = 'Explore in portal', delay = 0 }) {
  const cardRef = useRef(null);

  const handleMove = (e) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.transform = `perspective(900px) rotateY(${x * 7}deg) rotateX(${-y * 7}deg) translateY(-6px)`;
  };

  const handleLeave = () => {
    if (cardRef.current) cardRef.current.style.transform = '';
  };

  return (
    <article
      ref={cardRef}
      className="mw-event-card mw-reveal"
      style={{ '--delay': `${delay}ms` }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      <div className="mw-card-media">
        <span className="mw-card-badge">{badge}</span>
        <div className="mw-card-media-orb" />
        <div className="mw-card-media-icon"><Icon size={26} /></div>
      </div>
      <div className="mw-card-body">
        <span className="mw-card-date"><CalendarDays size={13} /> {dateLabel}</span>
        <h3>{title}</h3>
        <p>{description}</p>
        <div className="mw-card-foot">
          <span style={{ color: 'var(--cc-muted)', fontSize: 11 }}>Design placeholder</span>
          <Link to={to}>{cta} <ChevronRight size={14} /></Link>
        </div>
      </div>
    </article>
  );
}

/* ---- Reusable Configurable Video Showcase ---- */
function MediaShowcase({ videoSrc = '', posterSrc = '', title, subtitle }) {
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  return (
    <div className="mw-video-frame mw-reveal">
      {videoSrc ? (
        <video ref={videoRef} src={videoSrc} poster={posterSrc} muted loop playsInline controls={playing} />
      ) : null}
      <div className="mw-video-backdrop" />
      <div className="mw-video-content">
        <span className="mw-kicker"><span className="mw-kicker-dot" /> CAMPUS MEDIA SHOWCASE</span>
        <h3 style={{ font: '800 clamp(22px, 2.8vw, 34px)/1.1 Manrope, sans-serif', margin: '10px 0 8px' }}>{title}</h3>
        <p style={{ margin: 0, maxWidth: 460, fontSize: 13.5, opacity: 0.85, lineHeight: 1.6 }}>{subtitle}</p>
        <div className="mw-video-controls">
          {videoSrc ? (
            <button type="button" className="mw-play-btn" onClick={togglePlay}>
              {playing ? <Pause size={14} /> : <Play size={14} />}
              {playing ? 'Pause highlight' : 'Play muted preview'}
            </button>
          ) : (
            <span className="mw-play-btn">
              <Video size={14} /> Configurable video slot (set <code>videoSrc</code> prop)
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---- Data arrays (clearly marked placeholders for pre-login) ---- */
const UPCOMING_CARDS = [
  { badge: 'Upcoming', dateLabel: 'Schedule synced after login', title: 'Featured Campus Event', description: 'Discover upcoming fests, workshops, and keynote sessions published by departments and clubs.', icon: Sparkles },
  { badge: 'Department', dateLabel: 'Academic calendar slot', title: 'Technical Symposium & Labs', description: 'Hands-on technical tracks, paper presentations, and hackathons managed by campus departments.', icon: Building2 },
  { badge: 'Club Event', dateLabel: 'Community calendar slot', title: 'Cultural & Club Gatherings', description: 'Interactive club meetups, creative showcases, and student-led competitions all in one feed.', icon: TicketCheck }
];

const CAMPUS_LIFE = {
  department: [
    { badge: 'Department', dateLabel: 'Verified organizer feed', title: 'Department Workshops', description: 'Structured sessions with attendance tracking, slot management, and automated reminders.', icon: Building2, to: '/login?role=department', cta: 'Department login' },
    { badge: 'Department', dateLabel: 'Performance tracker', title: 'Hackathons & Seminars', description: 'Coordinate teams, publish results, and award verified participation credit points.', icon: GraduationCap, to: '/login?role=department', cta: 'Department login' },
    { badge: 'Department', dateLabel: 'Official recognition', title: 'Award Ceremonies', description: 'Celebrate standout performers with digital results linked directly to student profiles.', icon: Trophy, to: '/login?role=department', cta: 'Department login' }
  ],
  club: [
    { badge: 'Club Event', dateLabel: 'Member community', title: 'Creative & Cultural Nights', description: 'Bring students together across music, arts, debate, and photography clubs.', icon: Sparkles, to: '/login?role=club', cta: 'Club login' },
    { badge: 'Club Event', dateLabel: 'Active participation', title: 'Weekly Club Sprints', description: 'Keep club members notified and verify real attendance with time-limited QR codes.', icon: Users, to: '/login?role=club', cta: 'Club login' },
    { badge: 'Club Event', dateLabel: 'Campus highlights', title: 'Sports & Tournaments', description: 'Organize brackets, track participation, and recognize champions across campus.', icon: Award, to: '/login?role=club', cta: 'Club login' }
  ]
};

export default function Landing() {
  const nav = useNavigate();
  const { user } = useAuth();
  const [scrollY, setScrollY] = useState(0);
  const [progress, setProgress] = useState(0);
  const [campusTab, setCampusTab] = useState('department');
  const cursorRef = useRef(null);

  useEffect(() => {
    if (user) {
      nav('/');
      return;
    }

    const onScroll = () => {
      const y = window.scrollY;
      setScrollY(y);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(1, y / max) : 0);
    };

    const onMove = (e) => {
      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });

    // Reversible scroll reveal observer
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
          } else {
            entry.target.classList.remove('is-visible');
          }
        });
      },
      { threshold: 0.14 }
    );

    const nodes = document.querySelectorAll('.mw-reveal');
    nodes.forEach((n) => observer.observe(n));

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onMove);
      observer.disconnect();
    };
  }, [user, nav]);

  if (user) return null;

  return (
    <main className="mw-landing">
      <div className="mw-scroll-bar" style={{ transform: `scaleX(${progress})` }} />
      <div ref={cursorRef} className="mw-cursor-glow" />

      {/* Organic ambient gradient blobs */}
      <div className="mw-ambient-bg" aria-hidden="true">
        <div className="mw-blob mw-blob-1" />
        <div className="mw-blob mw-blob-2" />
        <div className="mw-blob mw-blob-3" />
      </div>

      {/* Navigation */}
      <header className="mw-nav">
        <Link to="/" className="landing-brand">
          <span className="landing-mark"><GraduationCap size={20} /></span>
          EVENT <span>NEST</span>
        </Link>
        <nav className="mw-nav-links" aria-label="Landing sections">
          <a href="#discover">Discover</a>
          <a href="#campus-life">Campus Life</a>
          <a href="#how">How it Works</a>
          <a href="#highlights">Highlights</a>
          <a href="#achievements">Achievements</a>
        </nav>
        <div className="landing-actions">
          <ThemeToggle />
          <Link className="landing-login" to="/login">Login <ArrowUpRight size={15} /></Link>
        </div>
      </header>

      {/* Section 1: Hero */}
      <section className="mw-hero">
        <div className="mw-reveal is-visible">
          <span className="mw-kicker"><span className="mw-kicker-dot" /> YOUR CAMPUS. YOUR MOMENT.</span>
          <h1 className="mw-hero-title">MAKE CAMPUS<br />LIFE <em>COUNT.</em></h1>
          <p className="mw-hero-lede">
            An immersive space for college events, student activities, club communities, and verified achievements — designed to move with your campus.
          </p>
          <div className="mw-hero-cta">
            <a href="#discover" className="mw-btn-primary">Explore Events <MoveRight size={16} /></a>
            <Link to="/login" className="mw-btn-ghost">Get Started <ArrowUpRight size={15} /></Link>
          </div>
          <div className="mw-hero-meta">
            <div className="mw-hero-stat"><b>Students</b><span>Discover & participate</span></div>
            <div className="mw-hero-stat"><b>Departments</b><span>Host & verify</span></div>
            <div className="mw-hero-stat"><b>Clubs</b><span>Engage & celebrate</span></div>
          </div>
        </div>
        <MindWavesOrb scrollY={scrollY} />
      </section>

      {/* Section 2: Discover Events */}
      <section className="mw-section" id="discover">
        <div className="mw-section-head mw-reveal">
          <div>
            <span className="mw-kicker"><span className="mw-kicker-dot" /> UPCOMING EXPERIENCES</span>
            <h2 className="mw-h2">DISCOVER <em>EVENTS.</em></h2>
            <p className="mw-sub">Preview how EventNest showcases upcoming campus, department, and club events once you sign in.</p>
          </div>
          <span className="mw-placeholder-note">Placeholder preview · Live feed requires login</span>
        </div>
        <div className="mw-card-grid">
          {UPCOMING_CARDS.map((card, i) => (
            <EventShowcaseCard key={card.title} {...card} delay={i * 90} />
          ))}
        </div>
      </section>

      {/* Section 3: Explore Campus Life */}
      <section className="mw-section" id="campus-life">
        <div className="mw-section-head mw-reveal">
          <div>
            <span className="mw-kicker"><span className="mw-kicker-dot" /> EXPLORE CAMPUS LIFE</span>
            <h2 className="mw-h2">ONE CAMPUS.<br /><em>EVERY COMMUNITY.</em></h2>
          </div>
          <div className="mw-tabs" role="tablist" aria-label="Campus event categories">
            <button type="button" className={`mw-tab-btn ${campusTab === 'department' ? 'active' : ''}`} onClick={() => setCampusTab('department')}>
              Department Events
            </button>
            <button type="button" className={`mw-tab-btn ${campusTab === 'club' ? 'active' : ''}`} onClick={() => setCampusTab('club')}>
              Club Events
            </button>
          </div>
        </div>
        <div className="mw-card-grid">
          {CAMPUS_LIFE[campusTab].map((card, i) => (
            <EventShowcaseCard key={`${campusTab}-${card.title}`} {...card} delay={i * 80} />
          ))}
        </div>
      </section>

      {/* Section 4: Participate and Earn */}
      <section className="mw-section" id="how">
        <div className="mw-section-head mw-reveal">
          <div>
            <span className="mw-kicker"><span className="mw-kicker-dot" /> THE EVENTNEST LOOP</span>
            <h2 className="mw-h2">PARTICIPATE &amp; <em>EARN.</em></h2>
            <p className="mw-sub">Every step of your campus journey connects seamlessly from discovery to verified recognition.</p>
          </div>
        </div>
        <div className="mw-steps-grid">
          {[
            ['01', 'Discover', 'Browse upcoming club and department events tailored to your interests.'],
            ['02', 'Register', 'Reserve individual or team spots and receive timely deadline reminders.'],
            ['03', 'Verify via QR', 'Scan in with a time-limited personal QR code for authentic attendance.'],
            ['04', 'Get Recognized', 'Earn credit points, published results, and certificates in your profile.']
          ].map(([num, title, text], i) => (
            <div key={num} className="mw-step-card mw-reveal" style={{ '--delay': `${i * 80}ms` }}>
              <div className="mw-step-num">{num}</div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 5: Event Highlights (Video & Media) */}
      <section className="mw-section" id="highlights">
        <div className="mw-section-head mw-reveal">
          <div>
            <span className="mw-kicker"><span className="mw-kicker-dot" /> EVENT HIGHLIGHTS</span>
            <h2 className="mw-h2">CINEMATIC <em>CAMPUS MOMENTS.</em></h2>
            <p className="mw-sub">Reusable, muted-by-default media containers ready for your cultural fest, hackathon, workshop, and sports reels.</p>
          </div>
        </div>
        <div className="mw-media-grid">
          <MediaShowcase
            videoSrc=""
            posterSrc=""
            title="Annual Fest & Campus Reels"
            subtitle="Drop in your licensed MP4/WebM URL via the videoSrc prop on MediaShowcase for muted hover/playback previews."
          />
          <div className="mw-media-stack">
            <div className="mw-media-tile mw-reveal" style={{ '--delay': '100ms' }}>
              <span className="mw-kicker"><Sparkles size={13} /> HACKATHONS</span>
              <div>
                <h3 style={{ margin: '0 0 6px', font: '800 18px Manrope, sans-serif' }}>Build. Ship. Demo.</h3>
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--cc-muted)' }}>Placeholder highlight slot for technical fests and coding sprints.</p>
              </div>
            </div>
            <div className="mw-media-tile mw-reveal" style={{ '--delay': '180ms' }}>
              <span className="mw-kicker"><Trophy size={13} /> CELEBRATIONS</span>
              <div>
                <h3 style={{ margin: '0 0 6px', font: '800 18px Manrope, sans-serif' }}>Award Ceremonies</h3>
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--cc-muted)' }}>Placeholder highlight slot for student recognitions and sports finals.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 6: Achievements */}
      <section className="mw-section" id="achievements">
        <div className="mw-section-head mw-reveal">
          <div>
            <span className="mw-kicker"><span className="mw-kicker-dot" /> RECOGNITION &amp; GROWTH</span>
            <h2 className="mw-h2">STUDENT <em>ACHIEVEMENTS.</em></h2>
          </div>
        </div>
        <div className="mw-achieve-grid">
          {[
            [Trophy, 'Participation & Credit Points', 'Every verified check-in contributes to your official campus activity credits.'],
            [Award, 'Certificates & Recognition', 'Access results, standout honors, and event certificates directly in your profile.'],
            [ShieldCheck, 'Verified Event History', 'Organizers publish authenticated attendance and performance records seamlessly.']
          ].map(([Icon, title, desc], i) => (
            <div key={title} className="mw-achieve-card mw-reveal" style={{ '--delay': `${i * 90}ms` }}>
              <div className="mw-achieve-ico"><Icon size={22} /></div>
              <h3 style={{ margin: '0 0 8px', font: '800 19px Manrope, sans-serif' }}>{title}</h3>
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.65, color: 'var(--cc-muted)' }}>{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 7: Final Call to Action */}
      <section className="mw-section">
        <div className="mw-cta-box mw-reveal">
          <span className="mw-kicker"><span className="mw-kicker-dot" /> READY TO JOIN?</span>
          <h2>YOUR NEXT CHAPTER <em>STARTS HERE.</em></h2>
          <p>Sign in with your existing Student, Department, or Club account to access live campus events, QR check-ins, and your personal achievement dashboard.</p>
          <div className="mw-hero-cta" style={{ justifyContent: 'center' }}>
            <Link to="/login?role=student" className="mw-btn-primary">Student Login <MoveRight size={16} /></Link>
            <Link to="/login?role=department" className="mw-btn-ghost">Department Login <ArrowUpRight size={15} /></Link>
            <Link to="/login?role=club" className="mw-btn-ghost">Club Login <ArrowUpRight size={15} /></Link>
          </div>
        </div>
      </section>

      <footer className="landing-footer" style={{ position: 'relative', zIndex: 2 }}>
        <Link to="/" className="landing-brand">
          <span className="landing-mark"><GraduationCap size={19} /></span>
          EVENT <span>NEST</span>
        </Link>
        <span>ONE COMMUNITY. ENDLESS POSSIBILITIES.</span>
        <ThemeToggle compact />
      </footer>
    </main>
  );
}
