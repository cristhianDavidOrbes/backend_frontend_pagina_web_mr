"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import styles from "@/app/auth-pages.module.css";
import { ProgressBar } from "@/components/ui";
import type { RobotSignal } from "@/components/robot-stage";
import { BrandMark } from "@/components/brand-mark";
import { useAuthRobot } from "@/components/auth-robot-provider";

const RobotStage = dynamic(() => import("@/components/robot-stage").then((m) => m.RobotStage), {
  ssr: false,
  loading: () => <div className="robot-stage robot-stage-checking" />,
});

/**
 * Marco de acceso, registro y bienvenida: una tarjeta de vidrio centrada, la
 * mascota asomándose y, si hay pasos, una barra de progreso arriba.
 */
export function AuthLayout({
  title,
  intro,
  children,
  footer,
  signal,
  steps,
}: {
  title: ReactNode;
  intro?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  signal?: RobotSignal | null;
  steps?: { current: number; total: number };
  /** Se conserva por compatibilidad. */
  aside?: ReactNode;
}) {
  const robot = useAuthRobot();
  const mascot = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const active = robot?.active ?? false;
  const register = robot?.register;
  const react = robot?.react;
  useEffect(() => {
    if (active && register && mascot.current && card.current) return register({ mascot: mascot.current, card: card.current });
  }, [active, register]);
  useEffect(() => {
    if (active && signal && react) react(signal.kind);
  }, [active, signal, react]);
  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <Link aria-label="AlgoLab, inicio" className="brand" href="/">
          <BrandMark />
          <span className="brand-name">AlgoLab</span>
        </Link>
        {steps ? (
          <div className={styles.progress}>
            <ProgressBar label={`Paso ${steps.current} de ${steps.total}`} tone="action" value={(steps.current / steps.total) * 100} />
          </div>
        ) : <span className="flex-1" />}
        <Link aria-label="Volver al inicio" className="btn btn-ghost btn-icon" href="/">
          <X size={22} />
        </Link>
      </header>

      <main className={styles.body} id="contenido">
        <div ref={mascot} className={styles.mascot} aria-hidden="true">
          {active ? null : <RobotStage draggable={false} presence="quiet" signal={signal} />}
        </div>
        <section ref={card} className={`glass ${styles.card}`}>
          <h1 className={styles.title}>{title}</h1>
          {intro ? <p className={styles.intro}>{intro}</p> : null}
          {children}
        </section>
        {footer ? <p className={styles.footer}>{footer}</p> : null}
      </main>
    </div>
  );
}
