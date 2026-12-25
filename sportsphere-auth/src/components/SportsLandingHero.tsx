import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Trophy,
  Award,
  Users,
  ShieldCheck,
  Mail,
  Phone,
  LifeBuoy,
} from 'lucide-react';
import type { UserRole, AuthMode } from '../types/auth';

interface SportsLandingHeroProps {
  onEnterPortal: (mode: AuthMode, role?: UserRole) => void;
}

const SLIDESHOW_IMAGES = [
  '/heroes/all-sports-hero.jpg',
  '/heroes/sprint-hero.jpg',
  '/heroes/squad-hero.jpg',
  '/heroes/court-hero.jpg',
  '/heroes/cricket-hero.jpg',
  'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1600&q=80',
  'https://images.unsplash.com/photo-1519315901367-f34ff9154487?auto=format&fit=crop&w=1600&q=80',
  'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?auto=format&fit=crop&w=1600&q=80',
];

export const SportsLandingHero: React.FC<SportsLandingHeroProps> = ({ onEnterPortal }) => {
  const [introStage, setIntroStage] = useState<'sport' | 'done'>('sport');
  const [slideIndex, setSlideIndex] = useState(0);
  const [mouseTilt, setMouseTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (introStage === 'sport') {
      const doneTimer = setTimeout(() => {
        setIntroStage('done');
      }, 1500);
      return () => clearTimeout(doneTimer);
    }
  }, [introStage]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % SLIDESHOW_IMAGES.length);
    }, 2500);
    return () => clearInterval(timer);
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const { clientX, clientY, currentTarget } = e;
    const { width, height } = currentTarget.getBoundingClientRect();
    const nx = (clientX / width - 0.5) * 2;
    const ny = (clientY / height - 0.5) * 2;
    setMouseTilt({ x: nx, y: ny });
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        backgroundColor: '#050D1A',
        color: '#FFFFFF',
        overflowX: 'hidden',
      }}
    >
      {/* ── Pre-Landing SPORT Zoom-In to Zoom-Out Intro ── */}
      <AnimatePresence>
        {introStage !== 'done' && (
          <motion.div
            key="intro-sequence"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 100,
              background: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            <motion.div
              key="stage-sport"
              initial={{ opacity: 0, scale: 1.65 }}
              animate={{ opacity: 1, scale: 0.96 }}
              exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.35 } }}
              transition={{ duration: 1.25, ease: [0.16, 1, 0.3, 1] }}
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '24px',
              }}
            >
              <img
                src="/sport-intro.jpg"
                alt="SPORT"
                style={{
                  maxWidth: 'min(860px, 90vw)',
                  width: '100%',
                  height: 'auto',
                  objectFit: 'contain',
                  userSelect: 'none',
                }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── SECTION 1: Full-Screen 3D Animated Slideshow Hero ── */}
      <section
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setMouseTilt({ x: 0, y: 0 })}
        style={{
          position: 'relative',
          height: '100vh',
          minHeight: '640px',
          width: '100%',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        {/* 3D Animated Background Slideshow */}
        <div
          style={{
            position: 'absolute',
            inset: '-28px',
            perspective: '1400px',
            zIndex: 0,
          }}
        >
          <AnimatePresence mode="sync">
            <motion.div
              key={slideIndex}
              initial={{ opacity: 0, scale: 1.1, rotateY: 2.5 }}
              animate={{
                opacity: 1,
                scale: 1.04,
                rotateY: mouseTilt.x * 2.5,
                rotateX: -mouseTilt.y * 2,
                x: mouseTilt.x * -14,
                y: mouseTilt.y * -10,
              }}
              exit={{ opacity: 0, scale: 1.0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                backgroundImage: `url('${SLIDESHOW_IMAGES[slideIndex]}')`,
                backgroundSize: 'cover',
                backgroundPosition: 'center center',
                transformStyle: 'preserve-3d',
              }}
            />
          </AnimatePresence>

          {/* SportSync Deep Navy-Blue Atmospheric Gradient */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(90deg, rgba(5,13,26,0.3) 0%, rgba(5,13,26,0.28) 42%, rgba(5,13,26,0.82) 78%, rgba(5,13,26,0.92) 100%)',
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(180deg, rgba(5,13,26,0.5) 0%, rgba(5,13,26,0) 25%, rgba(5,13,26,0) 75%, rgba(5,13,26,1) 100%)',
              pointerEvents: 'none',
            }}
          />

          <div className="speed-lines-overlay" />
        </div>

        {/* Clean Top Header: Brand Only + Enter */}
        <header
          style={{
            position: 'relative',
            zIndex: 30,
            padding: '22px 32px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.96)',
                borderRadius: '12px',
                padding: '4px 10px',
                display: 'flex',
                alignItems: 'center',
                boxShadow: '0 6px 20px rgba(0, 0, 0, 0.35)',
              }}
            >
              <img
                src="/sportsync-logo.jpg"
                alt="SportSync - Unified Sports Platform"
                style={{ height: '32px', width: 'auto', objectFit: 'contain', display: 'block' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <a
              href="#about-us"
              style={{
                color: 'rgba(255,255,255,0.85)',
                textDecoration: 'none',
                fontSize: '13px',
                fontWeight: 600,
              }}
              className="hidden sm:inline"
            >
              About Us
            </a>
            <a
              href="#contact-support"
              style={{
                color: 'rgba(255,255,255,0.85)',
                textDecoration: 'none',
                fontSize: '13px',
                fontWeight: 600,
              }}
              className="hidden sm:inline"
            >
              Contact & Support
            </a>
            <button
              onClick={() => onEnterPortal('login', 'student')}
              className="hero-glass-enter-btn"
            >
              Sign In
            </button>
          </div>
        </header>

        {/* Center-Right Hero Headline + Single "Enter Arena" Button */}
        <div
          style={{
            position: 'relative',
            zIndex: 20,
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            padding: '0 7% 0 28px',
          }}
        >
          <motion.div
            animate={{
              x: mouseTilt.x * 10,
              y: mouseTilt.y * 8,
              rotateY: mouseTilt.x * 2.5,
            }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            style={{
              maxWidth: '470px',
              width: '100%',
              transformStyle: 'preserve-3d',
            }}
          >
            <h1
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(46px, 6.5vw, 82px)',
                fontWeight: 800,
                lineHeight: 0.94,
                letterSpacing: '-0.03em',
                textTransform: 'uppercase',
                textShadow: '0 16px 42px rgba(0, 0, 0, 0.5), 0 0 36px rgba(56, 189, 248, 0.35)',
                marginBottom: '18px',
              }}
            >
              ELEVATE
              <br />
              <span style={{ color: '#38BDF8' }}>YOUR GAME</span>
            </h1>

            <p
              style={{
                fontSize: '15px',
                lineHeight: 1.6,
                color: 'rgba(255, 255, 255, 0.88)',
                textShadow: '0 2px 12px rgba(0,0,0,0.55)',
                marginBottom: '28px',
                maxWidth: '410px',
              }}
            >
              Compete in sanctioned tournaments, unlock verified sports scholarships, and connect athletes, organizers, and coaches in one unified platform.
            </p>

            {/* Only Enter Arena button -> goes to login page */}
            <button
              onClick={() => onEnterPortal('login', 'student')}
              className="hero-cta-pill"
            >
              Enter Arena
            </button>
          </motion.div>
        </div>

        {/* Minimal Slideshow Dots at Bottom */}
        <div
          style={{
            position: 'relative',
            zIndex: 30,
            padding: '0 32px 28px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
          }}
        >
          {SLIDESHOW_IMAGES.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setSlideIndex(idx)}
              aria-label={`Slide ${idx + 1}`}
              style={{
                width: idx === slideIndex ? '28px' : '8px',
                height: '8px',
                borderRadius: '999px',
                border: 'none',
                background: idx === slideIndex ? '#38BDF8' : 'rgba(255,255,255,0.4)',
                cursor: 'pointer',
                transition: 'all 0.3s ease',
              }}
            />
          ))}
        </div>
      </section>

      {/* ── SECTION 2: About Us & Platform Pillars ── */}
      <section
        id="about-us"
        style={{
          background: 'linear-gradient(180deg, #050D1A 0%, #09172E 100%)',
          padding: '84px 28px',
          borderTop: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div style={{ maxWidth: '1120px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', maxWidth: '680px', margin: '0 auto 52px' }}>
            <span
              style={{
                display: 'inline-block',
                fontSize: '11px',
                fontWeight: 800,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: '#38BDF8',
                marginBottom: '10px',
              }}
            >
              About SportSync
            </span>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(28px, 4vw, 40px)',
                fontWeight: 800,
                letterSpacing: '-0.02em',
                marginBottom: '14px',
              }}
            >
              Built for Every Athlete, Organizer & Coach
            </h2>
            <p style={{ fontSize: '15px', lineHeight: 1.65, color: '#94A3B8' }}>
              SportSync is a unified athletics network connecting university tournaments, open walk-in trials, government & merit scholarships, and real-time scouting across all sports.
            </p>
          </div>

          {/* Feature Boxes */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '20px',
            }}
          >
            {[
              {
                icon: Trophy,
                color: '#38BDF8',
                title: 'Tournaments & Walk-Ins',
                desc: 'Discover sanctioned college meets and open community walk-in trials with instant digital athlete passes and live brackets.',
              },
              {
                icon: Award,
                color: '#34D399',
                title: 'Verified Scholarships',
                desc: 'Apply for official Government schemes like Khelo India & SAI alongside Admin-funded grants with verified document checks.',
              },
              {
                icon: Users,
                color: '#818CF8',
                title: 'Coach Scouting Hub',
                desc: 'Coaches and selectors evaluate verified performance records, match results, and emerging regional talent in real time.',
              },
              {
                icon: ShieldCheck,
                color: '#FBBF24',
                title: 'Trusted Governance',
                desc: 'End-to-end organizer verification, event approvals, and transparent certificate validation managed by platform admins.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  style={{
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '20px',
                    padding: '26px',
                    transition: 'transform 0.2s ease, border-color 0.2s ease',
                  }}
                >
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '12px',
                      background: `${item.color}1A`,
                      border: `1px solid ${item.color}40`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: '16px',
                    }}
                  >
                    <Icon size={21} color={item.color} />
                  </div>
                  <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '17px', fontWeight: 700, marginBottom: '8px' }}>
                    {item.title}
                  </h3>
                  <p style={{ fontSize: '13.5px', lineHeight: 1.6, color: '#94A3B8' }}>
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── SECTION 3: Contact & Support ── */}
      <section
        id="contact-support"
        style={{
          background: '#09172E',
          padding: '76px 28px 84px',
          borderTop: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div
          style={{
            maxWidth: '760px',
            margin: '0 auto',
          }}
        >
          {/* Contact & Support Info Card */}
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '22px',
              padding: '32px',
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
              textAlign: 'center',
              alignItems: 'center',
            }}
          >
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: '#38BDF8', fontSize: '11px', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '10px' }}>
                <LifeBuoy size={14} />
                <span>Contact & Support</span>
              </div>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: 800, marginBottom: '10px' }}>
                Need Assistance?
              </h2>
              <p style={{ fontSize: '14px', lineHeight: 1.6, color: '#94A3B8', maxWidth: '540px' }}>
                Whether you are an athlete submitting scholarship certificates, an organizer hosting a tournament, or a coach verifying credentials, our support desk is ready to help.
              </p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '24px', fontSize: '14px', color: '#CBD5E1' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Mail size={17} color="#38BDF8" />
                <span>support@sportsync.io</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Phone size={17} color="#34D399" />
                <span>+91 800-555-0199 (Athlete & Organizer Helpdesk)</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer
        style={{
          background: '#040A14',
          borderTop: '1px solid rgba(255,255,255,0.08)',
          padding: '22px 28px',
          fontSize: '12px',
          color: '#64748B',
        }}
      >
        <div
          style={{
            maxWidth: '1120px',
            margin: '0 auto',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <span>© 2026 SportSync Athletics Network • All Rights Reserved</span>
          <div style={{ display: 'flex', gap: '18px', fontWeight: 500 }}>
            <a href="#about-us" style={{ color: '#94A3B8', textDecoration: 'none' }}>About Us</a>
            <a href="#contact-support" style={{ color: '#94A3B8', textDecoration: 'none' }}>Contact & Support</a>
            <button
              onClick={() => onEnterPortal('login', 'student')}
              style={{ background: 'none', border: 'none', color: '#38BDF8', fontWeight: 700, cursor: 'pointer', fontSize: '12px' }}
            >
              Enter Arena
            </button>
            <a
              href="http://localhost:3003"
              style={{
                color: '#34D399',
                textDecoration: 'none',
                fontWeight: 700,
                fontSize: '12px',
                padding: '5px 12px',
                borderRadius: '9999px',
                border: '1px solid rgba(52, 211, 153, 0.35)',
                background: 'rgba(16, 185, 129, 0.12)',
              }}
            >
              Admin Sign In
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
