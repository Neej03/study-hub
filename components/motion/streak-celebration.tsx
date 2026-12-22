"use client";

import { motion, useReducedMotion } from "motion/react";

const DOTS = [
  { angle: 0, color: "#10b981" },
  { angle: 45, color: "#6366f1" },
  { angle: 90, color: "#f59e0b" },
  { angle: 135, color: "#3b82f6" },
  { angle: 180, color: "#f43f5e" },
  { angle: 225, color: "#a855f7" },
  { angle: 270, color: "#14b8a6" },
  { angle: 315, color: "#10b981" },
];

export function StreakCelebration({
  children,
}: {
  children: React.ReactNode;
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="relative inline-flex items-center justify-center">
      {!shouldReduceMotion &&
        DOTS.map((dot, idx) => {
          const rad = (dot.angle * Math.PI) / 180;
          const x = Math.cos(rad) * 38;
          const y = Math.sin(rad) * 38;
          return (
            <motion.span
              key={idx}
              aria-hidden="true"
              className="pointer-events-none absolute size-1.5 rounded-full"
              style={{ backgroundColor: dot.color }}
              initial={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
              animate={{
                opacity: [0, 1, 0],
                x: [0, x],
                y: [0, y],
                scale: [0.4, 1, 0.2],
              }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            />
          );
        })}

      <motion.div
        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>
    </div>
  );
}
